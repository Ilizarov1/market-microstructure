import { describe, expect, it } from 'vitest';

import { LimitOrderBook } from '../orderbook';
import { SeededRng } from '../prng';
import { INITIAL_PRICE_TICK, PRICE_SCALE } from '../../types/simulation';
import type { BotKind, Side } from '../../types/simulation';

describe('SeededRng（确定性 PRNG）', () => {
  it('相同种子的两个实例连续生成 1000 个 next() 与 nextGaussian() 逐项全等', () => {
    const a = new SeededRng(42);
    const b = new SeededRng(42);

    const nextA: number[] = [];
    const nextB: number[] = [];
    const gaussA: number[] = [];
    const gaussB: number[] = [];

    for (let i = 0; i < 1000; i += 1) {
      nextA.push(a.next());
      nextB.push(b.next());
      gaussA.push(a.nextGaussian());
      gaussB.push(b.nextGaussian());
    }

    expect(nextA).toEqual(nextB);
    expect(gaussA).toEqual(gaussB);
    for (const value of nextA) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
    for (const value of gaussA) {
      expect(Number.isFinite(value)).toBe(true);
    }
  });

  it('nextInt 始终落在闭区间内，chance 边界行为正确', () => {
    const rng = new SeededRng(7);
    for (let i = 0; i < 2000; i += 1) {
      const value = rng.nextInt(-3, 4);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(-3);
      expect(value).toBeLessThanOrEqual(4);
    }
    expect(rng.chance(0)).toBe(false);
    expect(rng.chance(1)).toBe(true);
  });

  it('不同种子产生不同序列（种子确实生效）', () => {
    const a = new SeededRng(1);
    const b = new SeededRng(2);
    const seqA = Array.from({ length: 16 }, () => a.next());
    const seqB = Array.from({ length: 16 }, () => b.next());
    expect(seqA).not.toEqual(seqB);
  });
});

describe('LimitOrderBook（整数 Tick 撮合）', () => {
  it('价格优先、时间优先：同价位先挂先成交，高价买单优先于低价买单', () => {
    // ---- 时间优先：同价位两笔买单，按挂单先后依次成交 ----
    const fifo = new LimitOrderBook();
    const first = fifo.placeLimitOrder('BUY', 1000, 3, 'NOISE', 1, 0);
    const second = fifo.placeLimitOrder('BUY', 1000, 4, 'NOISE', 2, 0);
    expect(first.orderId).not.toBeNull();
    expect(second.orderId).not.toBeNull();
    expect(fifo.getOrderCount()).toBe(2);

    const hitFirst = fifo.placeLimitOrder('SELL', 1000, 3, 'INFORMED', 3, 0);
    expect(hitFirst.trades).toHaveLength(1);
    expect(hitFirst.trades[0]).toMatchObject({
      priceTick: 1000,
      qty: 3,
      aggressorSide: 'SELL',
      buyer: 'NOISE',
      seller: 'INFORMED',
    });
    // 第一笔买单被完全吃掉，第二笔（后挂）保持 4 手未被触碰
    expect(fifo.getOrderCount()).toBe(1);
    expect(fifo.getSnapshot().bids[0].totalQty).toBe(4);

    const hitSecond = fifo.placeLimitOrder('SELL', 1000, 2, 'INFORMED', 4, 0);
    expect(hitSecond.trades).toHaveLength(1);
    expect(hitSecond.trades[0].qty).toBe(2);
    expect(fifo.getSnapshot().bids[0].totalQty).toBe(2);

    // ---- 价格优先：高价买单先于低价买单成交 ----
    const pricePriority = new LimitOrderBook();
    pricePriority.placeLimitOrder('BUY', 1000, 5, 'NOISE', 1, 0);
    pricePriority.placeLimitOrder('BUY', 1002, 5, 'NOISE', 2, 0);

    const sweep = pricePriority.placeMarketOrder('SELL', 3, 'INFORMED', 3, 0);
    expect(sweep.unfilledQty).toBe(0);
    expect(sweep.trades).toHaveLength(1);
    expect(sweep.trades[0].priceTick).toBe(1002);
    expect(sweep.trades[0].qty).toBe(3);
    expect(pricePriority.getBestBid()).toBe(1002);
    expect(pricePriority.getSnapshot().bids[0].totalQty).toBe(2);
    expect(pricePriority.getSnapshot().bids[1].totalQty).toBe(5);
  });

  it('无交叉盘不变量：随机下 200 笔限价/市价单后 bestBid 始终小于 bestAsk', () => {
    const rng = new SeededRng(20260603);
    const book = new LimitOrderBook();
    const liveOrderIds: number[] = [];

    const assertNoCross = () => {
      const bestBid = book.getBestBid();
      const bestAsk = book.getBestAsk();
      if (bestBid !== null && bestAsk !== null) {
        expect(bestBid).toBeLessThan(bestAsk);
      }
      // 快照与聚合接口必须自洽
      const snapshot = book.getSnapshot();
      expect(snapshot.bestBidTick).toBe(bestBid);
      expect(snapshot.bestAskTick).toBe(bestAsk);
      expect(book.getOrderCount()).toBeGreaterThanOrEqual(0);
    };

    for (let i = 0; i < 200; i += 1) {
      const tick = i + 1;
      const side: Side = rng.chance(0.5) ? 'BUY' : 'SELL';
      const owner: BotKind = rng.chance(0.5) ? 'NOISE' : 'MARKET_MAKER';

      if (rng.chance(0.3)) {
        book.placeMarketOrder(side, rng.nextInt(1, 4), owner, tick, 0.001);
      } else {
        const mid = Math.round(book.getMidTick());
        const price = mid + rng.nextInt(-6, 6);
        const result = book.placeLimitOrder(side, price, rng.nextInt(1, 5), owner, tick, 0.001);
        if (result.orderId !== null) {
          liveOrderIds.push(result.orderId);
        }
      }

      if (i % 10 === 0 && liveOrderIds.length > 0) {
        const cancelIndex = rng.nextInt(0, liveOrderIds.length - 1);
        const orderId = liveOrderIds[cancelIndex];
        book.cancelOrder(orderId);
        liveOrderIds.splice(cancelIndex, 1);
      }

      assertNoCross();
    }

    // 收尾：撤掉剩余全部挂单后盘口应为空
    for (const orderId of liveOrderIds) {
      book.cancelOrder(orderId);
    }
    expect(book.getOrderCount()).toBe(0);
    expect(book.getBestBid()).toBeNull();
    expect(book.getBestAsk()).toBeNull();
  });

  it('O(1) 撤单与空档清除：撤掉最优档唯一挂单后立即回退次优档，订单数严格减 1', () => {
    const book = new LimitOrderBook();
    book.placeLimitOrder('BUY', 999, 2, 'NOISE', 1, 0);
    const bestBidOrder = book.placeLimitOrder('BUY', 1000, 3, 'NOISE', 2, 0);
    book.placeLimitOrder('SELL', 1001, 2, 'NOISE', 3, 0);
    const bestAskOrder = book.placeLimitOrder('SELL', 1002, 3, 'NOISE', 4, 0);

    expect(bestBidOrder.orderId).not.toBeNull();
    expect(bestAskOrder.orderId).not.toBeNull();
    expect(book.getBestBid()).toBe(1000);
    expect(book.getBestAsk()).toBe(1001);
    expect(book.getOrderCount()).toBe(4);

    const countBefore = book.getOrderCount();
    expect(book.cancelOrder(bestBidOrder.orderId as number)).toBe(true);
    expect(book.getOrderCount()).toBe(countBefore - 1);
    expect(book.getBestBid()).toBe(999);
    // 1000 档已空，必须从 Map 中移除，快照不能再出现该档
    expect(book.getSnapshot().bids.map((level) => level.priceTick)).toEqual([999]);

    const countBeforeAsk = book.getOrderCount();
    expect(book.cancelOrder(bestAskOrder.orderId as number)).toBe(true);
    expect(book.getOrderCount()).toBe(countBeforeAsk - 1);
    expect(book.getBestAsk()).toBe(1001);
    expect(book.getSnapshot().asks.map((level) => level.priceTick)).toEqual([1001]);

    // 重复撤销与未知订单均返回 false
    expect(book.cancelOrder(bestBidOrder.orderId as number)).toBe(false);
    expect(book.cancelOrder(999999)).toBe(false);
  });

  it('对手盘耗尽：市价买单超过卖盘总量时返回 unfilledQty > 0 且卖盘清空', () => {
    const book = new LimitOrderBook();
    book.placeLimitOrder('SELL', 1001, 2, 'NOISE', 1, 0);
    book.placeLimitOrder('SELL', 1003, 3, 'MARKET_MAKER', 2, 0);
    expect(book.getOrderCount()).toBe(2);

    const result = book.placeMarketOrder('BUY', 20, 'INFORMED', 3, 0);

    expect(result.trades).toHaveLength(2);
    expect(result.trades.map((trade) => trade.qty)).toEqual([2, 3]);
    expect(result.trades.map((trade) => trade.priceTick)).toEqual([1001, 1003]);
    expect(result.trades.map((trade) => trade.aggressorSide)).toEqual(['BUY', 'BUY']);
    expect(result.trades.every((trade) => trade.buyer === 'INFORMED')).toBe(true);
    expect(result.unfilledQty).toBe(15);
    expect(book.getBestAsk()).toBeNull();
    expect(book.getSnapshot().asks).toHaveLength(0);
    expect(book.getOrderCount()).toBe(0);
  });

  it('按 owner 批量撤单不影响其他 Bot，老化清理只移除超时僵尸单', () => {
    const book = new LimitOrderBook();
    book.placeLimitOrder('BUY', 990, 2, 'MARKET_MAKER', 1, 0);
    book.placeLimitOrder('BUY', 980, 2, 'NOISE', 1, 0);
    book.placeLimitOrder('SELL', 1010, 3, 'MARKET_MAKER', 2, 0);
    book.placeLimitOrder('SELL', 1020, 3, 'NOISE', 2, 0);
    expect(book.getOrderCount()).toBe(4);

    expect(book.cancelOrdersByOwner('MARKET_MAKER')).toBe(2);
    expect(book.getOrderCount()).toBe(2);
    expect(book.getBestBid()).toBe(980);
    expect(book.getBestAsk()).toBe(1020);
    expect(book.getSnapshot().bids.every((level) => level.mmQty === 0)).toBe(true);
    expect(book.getSnapshot().asks.every((level) => level.mmQty === 0)).toBe(true);

    // 老化清理：50 tick 前挂的 NOISE 单超过 45 tick 寿命；后挂的保留
    const aging = new LimitOrderBook();
    aging.placeLimitOrder('BUY', 995, 1, 'NOISE', 10, 0);
    aging.placeLimitOrder('BUY', 994, 1, 'NOISE', 20, 0);
    aging.placeLimitOrder('BUY', 993, 1, 'MARKET_MAKER', 10, 0);
    expect(aging.pruneStaleOrders('NOISE', 60, 45)).toBe(1);
    expect(aging.getOrderCount()).toBe(2);
    expect(aging.getSnapshot().bids.map((level) => level.totalQty)).toEqual([1, 1]);
    expect(aging.getBestBid()).toBe(994);
    // 非 NOISE 的旧单不会被 pruneStaleOrders('NOISE') 清理
    expect(aging.pruneStaleOrders('MARKET_MAKER', 60, 45)).toBe(1);
    expect(aging.getOrderCount()).toBe(1);
  });

  it('快照精确拆分 mmQty / otherQty 并遵守 depth 上限，mid 与 spread 计算正确', () => {
    const book = new LimitOrderBook();
    expect(book.getMidTick()).toBe(INITIAL_PRICE_TICK);
    expect(book.getSpreadTicks()).toBe(0);

    book.placeLimitOrder('BUY', 1000, 4, 'MARKET_MAKER', 1, 0);
    book.placeLimitOrder('BUY', 1000, 2, 'NOISE', 2, 0);
    book.placeLimitOrder('BUY', 998, 3, 'NOISE', 3, 0);
    book.placeLimitOrder('SELL', 1006, 5, 'MARKET_MAKER', 4, 0);
    book.placeLimitOrder('SELL', 1006, 1, 'ARBITRAGE', 5, 0);

    expect(book.getBestBid()).toBe(1000);
    expect(book.getBestAsk()).toBe(1006);
    expect(book.getMidTick()).toBe(1003);
    expect(book.getSpreadTicks()).toBe(6);

    const snapshot = book.getSnapshot(1);
    expect(snapshot.bids).toHaveLength(1);
    expect(snapshot.asks).toHaveLength(1);
    expect(snapshot.bids[0]).toEqual({
      priceTick: 1000,
      totalQty: 6,
      mmQty: 4,
      otherQty: 2,
    });
    expect(snapshot.asks[0]).toEqual({
      priceTick: 1006,
      totalQty: 6,
      mmQty: 5,
      otherQty: 1,
    });

    const fullSnapshot = book.getSnapshot();
    expect(fullSnapshot.bids.map((level) => level.priceTick)).toEqual([1000, 998]);
    expect(fullSnapshot.asks.map((level) => level.priceTick)).toEqual([1006]);
  });

  it('穿越限价单以对手价成交，剩余量挂入自身价位；手续费按成交额计算', () => {
    const book = new LimitOrderBook();
    book.placeLimitOrder('SELL', 1002, 2, 'MARKET_MAKER', 1, 0);

    const result = book.placeLimitOrder('BUY', 1008, 5, 'NOISE', 2, 0.01);
    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].priceTick).toBe(1002);
    expect(result.trades[0].qty).toBe(2);
    expect(result.trades[0].feeAmount).toBeCloseTo((1002 / PRICE_SCALE) * 2 * 0.01, 10);
    expect(result.orderId).not.toBeNull();

    expect(book.getBestAsk()).toBeNull();
    expect(book.getBestBid()).toBe(1008);
    expect(book.getSnapshot().bids[0].totalQty).toBe(3);
    expect(book.getOrderCount()).toBe(1);
  });

  it('reset 清空全部状态并恢复指定初始价格', () => {
    const book = new LimitOrderBook();
    book.placeLimitOrder('BUY', 990, 2, 'NOISE', 1, 0);
    book.placeLimitOrder('SELL', 1010, 2, 'NOISE', 2, 0);
    expect(book.getOrderCount()).toBe(2);

    book.reset(1200);
    expect(book.getOrderCount()).toBe(0);
    expect(book.getBestBid()).toBeNull();
    expect(book.getBestAsk()).toBeNull();
    expect(book.getMidTick()).toBe(1200);
    expect(book.getSpreadTicks()).toBe(0);

    // reset 后 id 从 1 重新开始
    const replayed = book.placeLimitOrder('BUY', 1199, 1, 'NOISE', 1, 0);
    expect(replayed.orderId).toBe(1);
  });
});
