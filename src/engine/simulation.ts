import { INITIAL_PRICE_TICK } from '../types/simulation';
import type {
  BookSnapshot,
  MarketEvent,
  MarketEventKind,
  SimulationMetrics,
  SimulationParams,
  TickResult,
  Trade,
} from '../types/simulation';
import { ArbitrageBot, InformedBot, MarketMakerBot, NoiseBot } from './bots';
import { LimitOrderBook } from './orderbook';
import { SeededRng } from './prng';
import { FundamentalValueProcess } from './valueProcess';

export const DEFAULT_SIMULATION_PARAMS: SimulationParams = {
  arbValve: 60,
  arbInfinite: true,
  feeRate: 0.002,
  informedRatio: 0.08,
  buyBias: 0.58,
  seed: 42,
  ticksPerSecond: 6,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * 主仿真器：把价值过程、四类确定性 Bot 与订单簿按固定步进顺序组合成单 tick 推进。
 *
 * 固定步进顺序是整个系统「同种子 100% 复现」的前提：
 * 价值过程 → 做市商维护盘口 → 散户 → 知情者 → 套利商 → 汇总成交并回馈做市商 → 产出指标。
 * 该模块是纯计算内核，不依赖任何浏览器、UI 框架或线程调度设施。
 */
export class Simulation {
  private params: SimulationParams;
  private rng: SeededRng;
  private book: LimitOrderBook;
  private valueProcess: FundamentalValueProcess;
  private noiseBot: NoiseBot;
  private mmBot: MarketMakerBot;
  private informedBot: InformedBot;
  private arbBot: ArbitrageBot;

  private tick = 0;
  private lastPriceTick = INITIAL_PRICE_TICK;
  private cumulativeVolume = 0;
  private cumulativeFeeSink = 0;
  private tradeCount = 0;
  private arbTradeCount = 0;
  private nextEventId = 1;
  private pendingEvents: MarketEvent[] = [];
  private hadTwoSidedBook = true;
  private metrics!: SimulationMetrics;

  constructor(initialParams: Partial<SimulationParams> = {}) {
    this.params = { ...DEFAULT_SIMULATION_PARAMS };
    this.applyParams(initialParams);
    this.rng = new SeededRng(this.params.seed);
    this.book = new LimitOrderBook();
    this.valueProcess = new FundamentalValueProcess(INITIAL_PRICE_TICK);
    this.noiseBot = new NoiseBot();
    this.mmBot = new MarketMakerBot();
    this.informedBot = new InformedBot();
    this.arbBot = new ArbitrageBot();
    this.metrics = this.buildMetrics(this.book.getSnapshot());
    this.reset();
  }

  /** 推进一个 tick，严格按固定顺序执行并返回完整 tick 结果。 */
  step(): TickResult {
    this.tick += 1;
    const tick = this.tick;
    const events: MarketEvent[] = this.pendingEvents.splice(0);

    const navTick = this.valueProcess.step(this.rng);
    const allTrades: Trade[] = [];

    // 1) 做市商维护盘口或熔断撤单。
    const mmResult = this.mmBot.step(this.book, this.params, tick);
    allTrades.push(...mmResult.trades);
    if (mmResult.withdrewNow) {
      events.push(
        this.createEvent('MM_WITHDRAW', tick, Math.round(this.book.getMidTick()), navTick),
      );
    }
    if (mmResult.recoveredNow) {
      events.push(
        this.createEvent('MM_RECOVER', tick, Math.round(this.book.getMidTick()), navTick),
      );
    }

    // 2) 散户到达。
    allTrades.push(...this.noiseBot.step(this.book, this.rng, this.params, tick));

    // 3) 知情者套利真实价值。
    allTrades.push(...this.informedBot.step(this.book, this.rng, this.params, navTick, tick));

    // 4) 套利商平抑跨市场偏离。
    const arbResult = this.arbBot.step(this.book, this.params, navTick, tick);
    allTrades.push(...arbResult.trades);
    if (arbResult.depletedNow) {
      events.push(this.createEvent('ARB_QUOTA_DEPLETED', tick, this.lastPriceTick, navTick));
    }

    // 5) 汇总成交回馈做市商，并累计货币回收指标。
    this.mmBot.onTrades(allTrades);
    for (const trade of allTrades) {
      this.cumulativeVolume += trade.qty;
      this.cumulativeFeeSink += trade.feeAmount;
    }
    this.tradeCount += allTrades.length;
    this.arbTradeCount += arbResult.trades.length;
    if (allTrades.length > 0) {
      this.lastPriceTick = allTrades[allTrades.length - 1].priceTick;
    }

    // 6) 盘口单边缺失时播报流动性枯竭（仅在状态切换时触发一次）。
    const bestBid = this.book.getBestBid();
    const bestAsk = this.book.getBestAsk();
    const twoSided = bestBid !== null && bestAsk !== null;
    if (!twoSided && this.hadTwoSidedBook) {
      events.push(this.createEvent('LIQUIDITY_EXHAUSTED', tick, this.lastPriceTick, navTick));
    }
    this.hadTwoSidedBook = twoSided;

    const snapshot = this.book.getSnapshot();
    this.metrics = this.buildMetrics(snapshot);

    return {
      tick,
      metrics: this.metrics,
      trades: allTrades,
      events,
      book: snapshot,
    };
  }

  /** 热更新参数；套利阀门从锁死重新打开时，播报 ARB_RESUMED 事件。 */
  updateParams(partial: Partial<SimulationParams>): void {
    const wasLocked =
      !this.params.arbInfinite && this.arbBot.getState().quotaRemaining <= 0;
    this.applyParams(partial);
    this.arbBot.syncValve(this.params.arbValve, this.params.arbInfinite);
    const isNowOpen =
      this.params.arbInfinite || this.arbBot.getState().quotaRemaining > 0;

    if (this.tick > 0 && wasLocked && isNowOpen) {
      this.pendingEvents.push(
        this.createEvent(
          'ARB_RESUMED',
          this.tick,
          this.lastPriceTick,
          this.valueProcess.getValue(),
        ),
      );
    }
    this.metrics = this.buildMetrics(this.book.getSnapshot());
  }

  /** 立即跳变外部真实价值，并返回 VALUE_SHOCK 事件（下个 tick 会一并出现在结果中）。 */
  injectShock(deltaTicks: number): MarketEvent {
    const navTick = this.valueProcess.injectShock(deltaTicks);
    const delta = Number.isFinite(deltaTicks) ? deltaTicks : 0;
    const event = this.createEvent('VALUE_SHOCK', this.tick, this.lastPriceTick, navTick, delta);
    this.pendingEvents.push(event);
    this.metrics = this.buildMetrics(this.book.getSnapshot());
    return event;
  }

  /** 以相同或新参数重置全部状态，并预热一步初始做市挂单。 */
  reset(nextParams: Partial<SimulationParams> = {}): TickResult {
    this.applyParams(nextParams);

    this.rng = new SeededRng(this.params.seed);
    this.tick = 0;
    this.lastPriceTick = INITIAL_PRICE_TICK;
    this.cumulativeVolume = 0;
    this.cumulativeFeeSink = 0;
    this.tradeCount = 0;
    this.arbTradeCount = 0;
    this.nextEventId = 1;
    this.pendingEvents = [];
    this.hadTwoSidedBook = true;

    this.book.reset(INITIAL_PRICE_TICK);
    this.valueProcess.reset(INITIAL_PRICE_TICK);
    this.noiseBot.reset();
    this.mmBot.reset();
    this.informedBot.reset();
    this.arbBot.reset(this.params.arbValve, this.params.arbInfinite);

    // 预热：tick 0 先挂出一整套做市阶梯，保证初始画面即有完整盘口深度。
    this.mmBot.step(this.book, this.params, 0);

    const snapshot = this.book.getSnapshot();
    this.metrics = this.buildMetrics(snapshot);

    return {
      tick: 0,
      metrics: this.metrics,
      trades: [],
      events: [],
      book: snapshot,
    };
  }

  getMetrics(): SimulationMetrics {
    return this.metrics;
  }

  getBookSnapshot(): BookSnapshot {
    return this.book.getSnapshot();
  }

  getParams(): SimulationParams {
    return { ...this.params };
  }

  private applyParams(partial: Partial<SimulationParams>): void {
    const next: SimulationParams = { ...this.params, ...partial };
    next.arbValve = clamp(Math.round(next.arbValve), 0, 100);
    next.feeRate = clamp(next.feeRate, 0, 0.05);
    next.informedRatio = clamp(next.informedRatio, 0, 0.6);
    next.buyBias = clamp(next.buyBias, 0.35, 0.75);
    next.seed = Number.isFinite(next.seed) ? Math.round(next.seed) : DEFAULT_SIMULATION_PARAMS.seed;
    next.ticksPerSecond = Math.max(1, Math.round(next.ticksPerSecond));
    next.arbInfinite = Boolean(next.arbInfinite);
    this.params = next;
  }

  private buildMetrics(snapshot: BookSnapshot): SimulationMetrics {
    const navTick = this.valueProcess.getValue();
    const premiumPct = navTick === 0 ? 0 : ((this.lastPriceTick - navTick) / navTick) * 100;
    const mmState = this.mmBot.getState();
    const arbState = this.arbBot.getState();

    return {
      tick: this.tick,
      lastPriceTick: this.lastPriceTick,
      midTick: snapshot.midTick,
      navTick,
      premiumPct,
      spreadTicks: snapshot.spreadTicks,
      mmInventory: mmState.inventory,
      mmMaxInventory: mmState.maxInventory,
      mmWithdrawn: mmState.withdrawn,
      mmToxicity: mmState.toxicity,
      arbQuotaRemaining: arbState.quotaRemaining,
      arbQuotaMax: arbState.quotaMax,
      arbInfinite: this.params.arbInfinite,
      arbBandTicks: this.arbBot.computeBandTicks(navTick, this.params.feeRate),
      cumulativeVolume: this.cumulativeVolume,
      cumulativeFeeSink: this.cumulativeFeeSink,
      tradeCount: this.tradeCount,
      arbTradeCount: this.arbTradeCount,
    };
  }

  private createEvent(
    kind: MarketEventKind,
    tick: number,
    priceTick: number,
    navTick: number,
    deltaTicks?: number,
  ): MarketEvent {
    const event: MarketEvent = {
      id: this.nextEventId++,
      tick,
      kind,
      priceTick,
      navTick,
    };
    if (deltaTicks !== undefined) {
      event.deltaTicks = deltaTicks;
    }
    return event;
  }
}
