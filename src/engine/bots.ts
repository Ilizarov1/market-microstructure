import { INITIAL_PRICE_TICK, MAX_PRICE_TICK, MIN_PRICE_TICK } from '../types/simulation';
import type { Side, SimulationParams, Trade } from '../types/simulation';
import type { LimitOrderBook } from './orderbook';
import type { SeededRng } from './prng';

const MM_MAX_INVENTORY = 32;
const MM_INVENTORY_HARD_CAP = 48;
const MM_COOLDOWN_TICKS = 12;
const MM_WITHDRAW_TOXICITY = 0.65;
const MM_RECOVERY_GRACE_TICKS = 8;
const MM_UNWIND_PER_TICK = 3;
const MM_MAX_EMA_VOL = 4;
const MM_MAX_SKEW_TICKS = 60;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function clampPrice(price: number): number {
  return clamp(Math.round(price), MIN_PRICE_TICK, MAX_PRICE_TICK);
}

/**
 * 散户 / 普通玩家。
 *
 * 每 tick 以 0.85 概率到达，按全局 buyBias 决定方向；45% 市价单制造连续成交，
 * 55% 高斯限价单在中间价附近铺深度，超过 45 ticks 的僵尸挂单会被自动清理。
 */
export class NoiseBot {
  private readonly arrivalProb = 0.85;

  step(book: LimitOrderBook, rng: SeededRng, params: SimulationParams, tick: number): Trade[] {
    if (tick % 5 === 0) {
      book.pruneStaleOrders('NOISE', tick, 45);
    }

    if (!rng.chance(this.arrivalProb)) {
      return [];
    }

    const side: Side = rng.chance(params.buyBias) ? 'BUY' : 'SELL';

    if (rng.chance(0.45)) {
      const qty = rng.nextInt(1, 3);
      return book.placeMarketOrder(side, qty, 'NOISE', tick, params.feeRate).trades;
    }

    const midTick = book.getMidTick();
    const priceTick = Math.round(midTick + rng.nextGaussian() * 4);
    const qty = rng.nextInt(1, 4);
    return book.placeLimitOrder(side, priceTick, qty, 'NOISE', tick, params.feeRate).trades;
  }

  reset(): void {
    // 散户本身无跨 tick 状态。
  }
}

export interface MarketMakerStepResult {
  withdrewNow: boolean;
  recoveredNow: boolean;
  trades: Trade[];
}

/**
 * 做市商 / 地精大商。
 *
 * 简化 Avellaneda-Stoikov：按库存偏移保留价，按近期波动与订单流毒性扩张半价差；
 * 每 2 tick 或盘口缺边时重挂 3 档阶梯双边报价。库存越界或毒性过高时熔断撤单，
 * 冷却结束后恢复报价。
 */
export class MarketMakerBot {
  inventory = 0;
  maxInventory = MM_MAX_INVENTORY;
  emaVol = 1.2;
  toxicity = 0;
  cooldownRemaining = 0;
  withdrawn = false;
  lastRefTick = INITIAL_PRICE_TICK;

  private lastTradePrice = INITIAL_PRICE_TICK;
  private recoveryGraceTicks = 0;
  private signedFlowEma = 0;

  onTrades(trades: Trade[]): void {
    let buyAggression = 0;
    let sellAggression = 0;
    let lastPrice = this.lastTradePrice;

    for (const trade of trades) {
      if (trade.buyer === 'MARKET_MAKER') {
        this.inventory += trade.qty;
      } else if (trade.seller === 'MARKET_MAKER') {
        this.inventory -= trade.qty;
      }

      if (trade.aggressorSide === 'BUY') {
        buyAggression += trade.qty;
      } else {
        sellAggression += trade.qty;
      }
      lastPrice = trade.priceTick;
    }

    const totalAggression = buyAggression + sellAggression;
    const signedImbalance =
      totalAggression > 0 ? (buyAggression - sellAggression) / totalAggression : 0;

    // 先对带符号订单流做 EMA 平滑，再取绝对值：
    // 正常小额交替买卖正负抵消；大额持续单边扫货/砸盘（如知情流或套利砸盘）快速推高 toxicity。
    const alpha = totalAggression >= 4 ? 0.28 : 0.12;
    this.signedFlowEma = clamp(
      (1 - alpha) * this.signedFlowEma + alpha * signedImbalance,
      -1,
      1,
    );
    this.toxicity = Math.abs(this.signedFlowEma);

    const priceMove = trades.length > 0 ? Math.abs(lastPrice - this.lastTradePrice) : 0;
    this.lastTradePrice = lastPrice;
    const volSample = Math.max(1, priceMove);
    this.emaVol = clamp(0.75 * this.emaVol + 0.25 * volSample, 1, MM_MAX_EMA_VOL);
    this.inventory = clamp(
      this.inventory,
      -MM_INVENTORY_HARD_CAP,
      MM_INVENTORY_HARD_CAP,
    );
  }

  step(book: LimitOrderBook, params: SimulationParams, tick: number): MarketMakerStepResult {
    const trades: Trade[] = [];
    let withdrewNow = false;
    let recoveredNow = false;

    if (this.withdrawn) {
      this.cooldownRemaining -= 1;
      if (this.cooldownRemaining > 0) {
        // 冷却期在盘口之外逐步对冲/减仓，避免库存单向棘轮锁死后续报价。
        const unwind = Math.min(Math.abs(this.inventory), MM_UNWIND_PER_TICK);
        this.inventory -= Math.sign(this.inventory) * unwind;
        book.cancelOrdersByOwner('MARKET_MAKER');
        return { withdrewNow, recoveredNow, trades };
      }
      this.withdrawn = false;
      this.recoveryGraceTicks = MM_RECOVERY_GRACE_TICKS;
      recoveredNow = true;
    }

    const shouldWithdraw =
      this.recoveryGraceTicks <= 0 &&
      (Math.abs(this.inventory) >= this.maxInventory || this.toxicity >= MM_WITHDRAW_TOXICITY);

    if (shouldWithdraw) {
      book.cancelOrdersByOwner('MARKET_MAKER');
      this.withdrawn = true;
      this.cooldownRemaining = MM_COOLDOWN_TICKS;
      this.lastRefTick = tick;
      return { withdrewNow: true, recoveredNow, trades };
    }

    if (this.recoveryGraceTicks > 0) {
      this.recoveryGraceTicks -= 1;
    }

    const bestBid = book.getBestBid();
    const bestAsk = book.getBestAsk();
    const needsRefresh = tick % 2 === 0 || bestBid === null || bestAsk === null;

    if (needsRefresh) {
      trades.push(...this.refreshQuotes(book, params, tick));
    }

    return { withdrewNow, recoveredNow, trades };
  }

  getState(): {
    inventory: number;
    maxInventory: number;
    withdrawn: boolean;
    toxicity: number;
  } {
    return {
      inventory: this.inventory,
      maxInventory: this.maxInventory,
      withdrawn: this.withdrawn,
      toxicity: this.toxicity,
    };
  }

  reset(): void {
    this.inventory = 0;
    this.maxInventory = MM_MAX_INVENTORY;
    this.emaVol = 1.2;
    this.toxicity = 0;
    this.cooldownRemaining = 0;
    this.withdrawn = false;
    this.lastRefTick = INITIAL_PRICE_TICK;
    this.lastTradePrice = INITIAL_PRICE_TICK;
    this.recoveryGraceTicks = 0;
    this.signedFlowEma = 0;
  }

  private refreshQuotes(book: LimitOrderBook, params: SimulationParams, tick: number): Trade[] {
    const midTick = book.getMidTick();
    book.cancelOrdersByOwner('MARKET_MAKER');

    const inventorySkew = clamp(
      this.inventory * 0.12 * Math.max(this.emaVol * this.emaVol, 1.0),
      -MM_MAX_SKEW_TICKS,
      MM_MAX_SKEW_TICKS,
    );
    const reserve = clamp(midTick - inventorySkew, MIN_PRICE_TICK + 30, MAX_PRICE_TICK - 30);
    const delta = clamp(
      Math.round(2 + 1.4 * this.emaVol + 14 * this.toxicity + midTick * params.feeRate * 0.5),
      1,
      28,
    );

    const levels = [
      { offset: delta, qty: 5 },
      { offset: delta + 2, qty: 5 },
      { offset: delta + 4, qty: 4 },
    ];

    const trades: Trade[] = [];

    // 先挂卖盘再挂买盘，且买价始终严格低于卖价，避免做市商自成交。
    const askPrices: number[] = [];
    for (const level of levels) {
      const askPrice = clampPrice(reserve + level.offset);
      askPrices.push(askPrice);
      const result = book.placeLimitOrder('SELL', askPrice, level.qty, 'MARKET_MAKER', tick, params.feeRate);
      trades.push(...result.trades);
    }

    for (let index = 0; index < levels.length; index += 1) {
      const level = levels[index];
      const askPrice = askPrices[index];
      const rawBid = clampPrice(reserve - level.offset);
      const bidPrice = Math.min(rawBid, askPrice - 1);
      if (bidPrice < MIN_PRICE_TICK) {
        continue;
      }
      const result = book.placeLimitOrder('BUY', bidPrice, level.qty, 'MARKET_MAKER', tick, params.feeRate);
      trades.push(...result.trades);
    }

    this.lastRefTick = tick;
    return trades;
  }
}

/**
 * 知情交易者 / 内部消息党。
 *
 * 以 informedRatio 概率活跃，读取真实 navTick；当外部价值显著高于卖一或低于买一
 * （扣除手续费与 1 tick 安全垫）时，用 3~6 手市价单直接扫货或砸盘。
 */
export class InformedBot {
  step(
    book: LimitOrderBook,
    rng: SeededRng,
    params: SimulationParams,
    navTick: number,
    tick: number,
  ): Trade[] {
    if (!rng.chance(params.informedRatio)) {
      return [];
    }

    const feeTicks = Math.round(navTick * params.feeRate);
    const bestAsk = book.getBestAsk();
    const bestBid = book.getBestBid();

    if (bestAsk !== null && navTick > bestAsk + feeTicks + 1) {
      const qty = rng.nextInt(3, 6);
      return book.placeMarketOrder('BUY', qty, 'INFORMED', tick, params.feeRate).trades;
    }

    if (bestBid !== null && navTick < bestBid - feeTicks - 1) {
      const qty = rng.nextInt(3, 6);
      return book.placeMarketOrder('SELL', qty, 'INFORMED', tick, params.feeRate).trades;
    }

    return [];
  }

  reset(): void {
    // 知情者本身无跨 tick 状态。
  }
}

export interface ArbitrageStepResult {
  trades: Trade[];
  depletedNow: boolean;
  executedNow: boolean;
}

/**
 * 套利商 / ETF 授权参与人 / 跨区搬砖商人。
 *
 * 维护有限套利额度；当场内价格突破「NAV ± 无套利走廊」时反向市价吃单平抑偏离，
 * 并扣减额度。额度从正数降为 0 的瞬间只播报一次额度耗尽事件。
 */
export class ArbitrageBot {
  quotaRemaining = 0;
  quotaMax = 0;
  arbTradeCount = 0;
  depletedNotified = false;

  computeBandTicks(navTick: number, feeRate: number): number {
    return Math.round(navTick * feeRate) + 2;
  }

  syncValve(arbValve: number, arbInfinite: boolean): void {
    const nextMax = clamp(Math.round(arbValve), 0, 100);
    const previousMax = this.quotaMax;
    this.quotaMax = nextMax;

    if (arbInfinite) {
      this.quotaRemaining = nextMax;
    } else if (nextMax <= 0) {
      this.quotaRemaining = 0;
    } else if (nextMax > previousMax) {
      this.quotaRemaining = Math.min(
        nextMax,
        Math.max(0, this.quotaRemaining) + (nextMax - previousMax),
      );
    } else {
      this.quotaRemaining = clamp(this.quotaRemaining, 0, nextMax);
    }

    if (this.quotaRemaining > 0) {
      this.depletedNotified = false;
    }
  }

  step(
    book: LimitOrderBook,
    params: SimulationParams,
    navTick: number,
    tick: number,
  ): ArbitrageStepResult {
    if (!params.arbInfinite && this.quotaRemaining <= 0) {
      return { trades: [], depletedNow: false, executedNow: false };
    }

    const band = this.computeBandTicks(navTick, params.feeRate);
    const bestBid = book.getBestBid();
    const bestAsk = book.getBestAsk();

    let side: Side | null = null;
    if (bestBid !== null && bestBid > navTick + band) {
      side = 'SELL';
    } else if (bestAsk !== null && bestAsk < navTick - band) {
      side = 'BUY';
    }

    if (side === null) {
      return { trades: [], depletedNow: false, executedNow: false };
    }

    const qty = params.arbInfinite ? 8 : Math.min(8, this.quotaRemaining);
    if (qty <= 0) {
      return { trades: [], depletedNow: false, executedNow: false };
    }

    const result = book.placeMarketOrder(side, qty, 'ARBITRAGE', tick, params.feeRate);
    const filledQty = result.trades.reduce((sum, trade) => sum + trade.qty, 0);

    if (!params.arbInfinite && filledQty > 0) {
      this.quotaRemaining = Math.max(0, this.quotaRemaining - filledQty);
    }

    this.arbTradeCount += result.trades.length;

    const depletedNow =
      !params.arbInfinite &&
      filledQty > 0 &&
      this.quotaRemaining <= 0 &&
      !this.depletedNotified;

    if (depletedNow) {
      this.depletedNotified = true;
    }

    return { trades: result.trades, depletedNow, executedNow: result.trades.length > 0 };
  }

  getState(): {
    quotaRemaining: number;
    quotaMax: number;
    arbTradeCount: number;
    depletedNotified: boolean;
  } {
    return {
      quotaRemaining: this.quotaRemaining,
      quotaMax: this.quotaMax,
      arbTradeCount: this.arbTradeCount,
      depletedNotified: this.depletedNotified,
    };
  }

  reset(arbValve: number, arbInfinite: boolean): void {
    this.quotaMax = clamp(Math.round(arbValve), 0, 100);
    this.quotaRemaining = this.quotaMax;
    this.arbTradeCount = 0;
    this.depletedNotified = false;
    if (arbInfinite) {
      this.quotaRemaining = this.quotaMax;
    }
  }
}
