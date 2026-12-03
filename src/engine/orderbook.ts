import {
  INITIAL_PRICE_TICK,
  MAX_PRICE_TICK,
  MIN_PRICE_TICK,
  PRICE_SCALE,
} from '../types/simulation';
import type { BookLevel, BookSnapshot, BotKind, Order, Side, Trade } from '../types/simulation';

interface OrderLocation {
  side: Side;
  priceTick: number;
}

/**
 * 整数 Tick 限价订单簿（M2a）。
 *
 * - 价格优先、时间优先（同价位档内 FIFO）撮合；
 * - 价格以整数 tick 表示，市价单沿对手盘逐档吃单；
 * - `orderIndex` 提供 O(1) 撤单定位，价位队列清空后立即删除 Map key，
 *   保证 `getBestBid` / `getBestAsk` 永远指向真实存在的最优档。
 *
 * 该模块属于纯计算内核：无浏览器与 UI 框架依赖，可在任意纯 JavaScript 运行时中运行。
 */
export class LimitOrderBook {
  private bids = new Map<number, Order[]>();
  private asks = new Map<number, Order[]>();
  private orderIndex = new Map<number, OrderLocation>();
  private nextOrderId = 1;
  private nextTradeId = 1;
  private lastPriceTick = INITIAL_PRICE_TICK;

  // ---------------------------------------------------------------- 下单

  placeLimitOrder(
    side: Side,
    priceTick: number,
    qty: number,
    owner: BotKind,
    tick: number,
    feeRate: number,
  ): { orderId: number | null; trades: Trade[] } {
    const limitPrice = this.normalizePrice(priceTick);
    const trades: Trade[] = [];
    const requestedQty = Math.max(0, Math.floor(qty));
    let remainingQty = requestedQty;

    if (side === 'BUY') {
      for (const askPrice of this.sortedAskPrices()) {
        if (askPrice > limitPrice || remainingQty === 0) {
          break;
        }
        const level = this.asks.get(askPrice);
        if (!level) {
          continue;
        }
        remainingQty = this.consumeLevel(
          askPrice,
          level,
          'BUY',
          owner,
          tick,
          feeRate,
          remainingQty,
          trades,
        );
        if (level.length === 0) {
          this.asks.delete(askPrice);
        }
      }
    } else {
      for (const bidPrice of this.sortedBidPrices()) {
        if (bidPrice < limitPrice || remainingQty === 0) {
          break;
        }
        const level = this.bids.get(bidPrice);
        if (!level) {
          continue;
        }
        remainingQty = this.consumeLevel(
          bidPrice,
          level,
          'SELL',
          owner,
          tick,
          feeRate,
          remainingQty,
          trades,
        );
        if (level.length === 0) {
          this.bids.delete(bidPrice);
        }
      }
    }

    if (remainingQty === 0) {
      return { orderId: null, trades };
    }

    const order: Order = {
      id: this.nextOrderId++,
      side,
      priceTick: limitPrice,
      qty: requestedQty,
      remainingQty,
      owner,
      createdTick: tick,
    };
    const book = side === 'BUY' ? this.bids : this.asks;
    const level = book.get(limitPrice);
    if (level) {
      level.push(order);
    } else {
      book.set(limitPrice, [order]);
    }
    this.orderIndex.set(order.id, { side, priceTick: limitPrice });

    return { orderId: order.id, trades };
  }

  placeMarketOrder(
    side: Side,
    qty: number,
    owner: BotKind,
    tick: number,
    feeRate: number,
  ): { trades: Trade[]; unfilledQty: number } {
    const trades: Trade[] = [];
    let remainingQty = Math.max(0, Math.floor(qty));

    if (side === 'BUY') {
      for (const askPrice of this.sortedAskPrices()) {
        if (remainingQty === 0) {
          break;
        }
        const level = this.asks.get(askPrice);
        if (!level) {
          continue;
        }
        remainingQty = this.consumeLevel(
          askPrice,
          level,
          'BUY',
          owner,
          tick,
          feeRate,
          remainingQty,
          trades,
        );
        if (level.length === 0) {
          this.asks.delete(askPrice);
        }
      }
    } else {
      for (const bidPrice of this.sortedBidPrices()) {
        if (remainingQty === 0) {
          break;
        }
        const level = this.bids.get(bidPrice);
        if (!level) {
          continue;
        }
        remainingQty = this.consumeLevel(
          bidPrice,
          level,
          'SELL',
          owner,
          tick,
          feeRate,
          remainingQty,
          trades,
        );
        if (level.length === 0) {
          this.bids.delete(bidPrice);
        }
      }
    }

    return { trades, unfilledQty: remainingQty };
  }

  // ---------------------------------------------------------------- 撤单

  cancelOrder(orderId: number): boolean {
    const location = this.orderIndex.get(orderId);
    if (!location) {
      return false;
    }
    const book = location.side === 'BUY' ? this.bids : this.asks;
    const level = book.get(location.priceTick);
    if (!level) {
      this.orderIndex.delete(orderId);
      return false;
    }
    const index = level.findIndex((order) => order.id === orderId);
    if (index < 0) {
      this.orderIndex.delete(orderId);
      return false;
    }
    level.splice(index, 1);
    this.orderIndex.delete(orderId);
    if (level.length === 0) {
      book.delete(location.priceTick);
    }
    return true;
  }

  cancelOrdersByOwner(owner: BotKind): number {
    return this.removeOrders((order) => order.owner === owner);
  }

  pruneStaleOrders(owner: BotKind, currentTick: number, maxAgeTicks: number): number {
    return this.removeOrders(
      (order) => order.owner === owner && currentTick - order.createdTick >= maxAgeTicks,
    );
  }

  // ---------------------------------------------------------------- 盘口查询

  getBestBid(): number | null {
    let best: number | null = null;
    for (const priceTick of this.bids.keys()) {
      if (best === null || priceTick > best) {
        best = priceTick;
      }
    }
    return best;
  }

  getBestAsk(): number | null {
    let best: number | null = null;
    for (const priceTick of this.asks.keys()) {
      if (best === null || priceTick < best) {
        best = priceTick;
      }
    }
    return best;
  }

  getMidTick(): number {
    const bestBid = this.getBestBid();
    const bestAsk = this.getBestAsk();
    if (bestBid !== null && bestAsk !== null) {
      return (bestBid + bestAsk) / 2;
    }
    return this.lastPriceTick;
  }

  getSpreadTicks(): number {
    const bestBid = this.getBestBid();
    const bestAsk = this.getBestAsk();
    if (bestBid !== null && bestAsk !== null) {
      return bestAsk - bestBid;
    }
    return 0;
  }

  getSnapshot(depth: number = 15): BookSnapshot {
    const maxDepth = Math.max(0, Math.floor(depth));
    const bids = this.sortedBidPrices()
      .slice(0, maxDepth)
      .map((priceTick) => this.buildLevel(priceTick, this.bids.get(priceTick) ?? []));
    const asks = this.sortedAskPrices()
      .slice(0, maxDepth)
      .map((priceTick) => this.buildLevel(priceTick, this.asks.get(priceTick) ?? []));

    return {
      bids,
      asks,
      bestBidTick: this.getBestBid(),
      bestAskTick: this.getBestAsk(),
      midTick: this.getMidTick(),
      spreadTicks: this.getSpreadTicks(),
    };
  }

  getOrderCount(): number {
    return this.orderIndex.size;
  }

  reset(initialPriceTick: number = INITIAL_PRICE_TICK): void {
    this.bids.clear();
    this.asks.clear();
    this.orderIndex.clear();
    this.nextOrderId = 1;
    this.nextTradeId = 1;
    this.lastPriceTick = this.normalizePrice(initialPriceTick);
  }

  // ---------------------------------------------------------------- 内部工具

  private consumeLevel(
    levelPrice: number,
    orders: Order[],
    aggressorSide: Side,
    aggressorOwner: BotKind,
    tick: number,
    feeRate: number,
    remainingQty: number,
    trades: Trade[],
  ): number {
    let remaining = remainingQty;
    while (remaining > 0 && orders.length > 0) {
      const resting = orders[0];
      const fillQty = Math.min(remaining, resting.remainingQty);
      if (fillQty <= 0) {
        break;
      }
      resting.remainingQty -= fillQty;
      remaining -= fillQty;
      this.lastPriceTick = levelPrice;
      trades.push({
        id: this.nextTradeId++,
        tick,
        priceTick: levelPrice,
        qty: fillQty,
        aggressorSide,
        buyer: aggressorSide === 'BUY' ? aggressorOwner : resting.owner,
        seller: aggressorSide === 'BUY' ? resting.owner : aggressorOwner,
        feeAmount: (levelPrice / PRICE_SCALE) * fillQty * feeRate,
      });
      if (resting.remainingQty <= 0) {
        orders.shift();
        this.orderIndex.delete(resting.id);
      }
    }
    return remaining;
  }

  private removeOrders(predicate: (order: Order) => boolean): number {
    let removed = 0;
    for (const book of [this.bids, this.asks]) {
      for (const priceTick of [...book.keys()]) {
        const level = book.get(priceTick);
        if (!level) {
          continue;
        }
        for (let index = level.length - 1; index >= 0; index -= 1) {
          const order = level[index];
          if (predicate(order)) {
            this.orderIndex.delete(order.id);
            level.splice(index, 1);
            removed += 1;
          }
        }
        if (level.length === 0) {
          book.delete(priceTick);
        }
      }
    }
    return removed;
  }

  private buildLevel(priceTick: number, orders: Order[]): BookLevel {
    let totalQty = 0;
    let mmQty = 0;
    for (const order of orders) {
      totalQty += order.remainingQty;
      if (order.owner === 'MARKET_MAKER') {
        mmQty += order.remainingQty;
      }
    }
    return {
      priceTick,
      totalQty,
      mmQty,
      otherQty: totalQty - mmQty,
    };
  }

  private sortedBidPrices(): number[] {
    return [...this.bids.keys()].sort((a, b) => b - a);
  }

  private sortedAskPrices(): number[] {
    return [...this.asks.keys()].sort((a, b) => a - b);
  }

  private normalizePrice(priceTick: number): number {
    return Math.min(MAX_PRICE_TICK, Math.max(MIN_PRICE_TICK, Math.round(priceTick)));
  }
}
