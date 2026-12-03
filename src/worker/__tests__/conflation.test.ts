import { describe, expect, it } from 'vitest';

import type {
  MarketEvent,
  SimulationMetrics,
  TickResult,
  Trade,
} from '../../types/simulation';
import { ConflationRingBuffer } from '../conflation';

function makeMetrics(overrides: Partial<SimulationMetrics> = {}): SimulationMetrics {
  return {
    tick: 1,
    lastPriceTick: 1000,
    midTick: 1000,
    navTick: 1000,
    premiumPct: 0,
    spreadTicks: 2,
    mmInventory: 0,
    mmMaxInventory: 32,
    mmWithdrawn: false,
    mmToxicity: 0,
    arbQuotaRemaining: 60,
    arbQuotaMax: 60,
    arbInfinite: true,
    arbBandTicks: 3,
    cumulativeVolume: 0,
    cumulativeFeeSink: 0,
    tradeCount: 0,
    arbTradeCount: 0,
    ...overrides,
  };
}

function makeTrade(overrides: Partial<Trade> = {}): Trade {
  return {
    id: 1,
    tick: 1,
    priceTick: 1000,
    qty: 1,
    aggressorSide: 'BUY',
    buyer: 'NOISE',
    seller: 'MARKET_MAKER',
    feeAmount: 0.2,
    ...overrides,
  };
}

function makeResult(
  options: {
    tick?: number;
    lastPriceTick?: number;
    navTick?: number;
    arbBandTicks?: number;
    trades?: Trade[];
    events?: MarketEvent[];
  } = {},
): TickResult {
  const tick = options.tick ?? 1;
  return {
    tick,
    metrics: makeMetrics({
      tick,
      lastPriceTick: options.lastPriceTick ?? 1000,
      navTick: options.navTick ?? 1000,
      arbBandTicks: options.arbBandTicks ?? 3,
    }),
    trades: options.trades ?? [],
    events: options.events ?? [],
    book: {
      bids: [],
      asks: [],
      bestBidTick: null,
      bestAskTick: null,
      midTick: 1000,
      spreadTicks: 0,
    },
  };
}

describe('ConflationRingBuffer', () => {
  it('P2: 保留 20-tick 批次中第 7 个 tick 的闪崩低点 820', () => {
    const buffer = new ConflationRingBuffer();
    const results: TickResult[] = [];

    for (let i = 0; i < 20; i += 1) {
      const tick = i + 1;
      const isCrash = i === 6; // 第 7 个 tick
      results.push(
        makeResult({
          tick,
          lastPriceTick: isCrash ? 820 : 1000,
          trades: [
            makeTrade({
              id: tick,
              tick,
              priceTick: isCrash ? 820 : 1000,
              qty: isCrash ? 3 : 1,
            }),
          ],
        }),
      );
    }

    buffer.pushBatch(results);

    const series = buffer.getSeries();
    expect(series).toHaveLength(1);
    const point = series[0];
    expect(point.lowTick).toBe(820);
    expect(point.highTick).toBe(1000);
    expect(point.openTick).toBe(1000);
    expect(point.closeTick).toBe(1000);
    expect(point.tickStart).toBe(1);
    expect(point.tickEnd).toBe(20);
    expect(point.navTick).toBe(1000);
    expect(point.arbBandTicks).toBe(3);
    expect(point.volume).toBe(22);
  });

  it('成交价极值同样纳入统计（lastPriceTick 未跌但成交闪崩）', () => {
    const buffer = new ConflationRingBuffer();
    buffer.pushBatch([
      makeResult({
        tick: 1,
        lastPriceTick: 1000,
        trades: [
          makeTrade({ id: 1, tick: 1, priceTick: 1203 }),
          makeTrade({ id: 2, tick: 1, priceTick: 799 }),
        ],
      }),
    ]);

    const [point] = buffer.getSeries();
    expect(point.highTick).toBe(1203);
    expect(point.lowTick).toBe(799);
  });

  it('连续推入 300 个批次后保留 240 根柱并 FIFO 淘汰最早点', () => {
    const buffer = new ConflationRingBuffer(240, 24);
    for (let batch = 1; batch <= 300; batch += 1) {
      buffer.pushBatch([makeResult({ tick: batch, lastPriceTick: 1000 + (batch % 5) })]);
    }

    const series = buffer.getSeries();
    expect(series).toHaveLength(240);
    expect(series[0].tickStart).toBe(61);
    expect(series[0].tickEnd).toBe(61);
    expect(series[239].tickStart).toBe(300);
    expect(series[239].tickEnd).toBe(300);
    expect(series.some((point) => point.tickStart < 61)).toBe(false);
  });

  it('事件与成交脉冲正确更新，并按 maxEvents 截断保留最新事件', () => {
    const buffer = new ConflationRingBuffer(240, 5);
    const withdraw: MarketEvent = {
      id: 1,
      tick: 2,
      kind: 'MM_WITHDRAW',
      priceTick: 990,
      navTick: 1000,
    };
    const firstTrade = makeTrade({ id: 1, tick: 1, priceTick: 1001, qty: 2 });
    const lastTrade = makeTrade({
      id: 2,
      tick: 2,
      priceTick: 990,
      qty: 4,
      aggressorSide: 'SELL',
    });

    buffer.pushBatch([
      makeResult({ tick: 1, trades: [firstTrade] }),
      makeResult({ tick: 2, lastPriceTick: 990, trades: [lastTrade], events: [withdraw] }),
    ]);

    expect(buffer.getRecentEvents()).toEqual([withdraw]);
    expect(buffer.getLastTradePulse()).toEqual({
      side: 'SELL',
      priceTick: 990,
      qty: 4,
      tick: 2,
    });

    for (let i = 2; i <= 8; i += 1) {
      buffer.pushBatch([
        makeResult({
          tick: i * 10,
          events: [
            {
              id: i,
              tick: i * 10,
              kind: 'VALUE_SHOCK',
              priceTick: 1000,
              navTick: 900,
              deltaTicks: -10,
            },
          ],
        }),
      ]);
    }

    const recent = buffer.getRecentEvents();
    expect(recent).toHaveLength(5);
    expect(recent.map((event) => event.id)).toEqual([4, 5, 6, 7, 8]);
  });

  it('buildFrame 输出最新指标、盘口、柱序列与运行状态；clear 完全复位', () => {
    const buffer = new ConflationRingBuffer(10, 4);
    const latest = makeResult({ tick: 3, lastPriceTick: 1005, navTick: 1001 });
    buffer.pushBatch([makeResult({ tick: 1 }), latest]);

    const frame = buffer.buildFrame(latest, true, 5);
    expect(frame.metrics).toBe(latest.metrics);
    expect(frame.book).toBe(latest.book);
    expect(frame.series).toHaveLength(1);
    expect(frame.running).toBe(true);
    expect(frame.speedMultiplier).toBe(5);
    expect(frame.lastTradePulse).toBeNull();

    buffer.clear();
    expect(buffer.getSeries()).toHaveLength(0);
    expect(buffer.getRecentEvents()).toHaveLength(0);
    expect(buffer.getLastTradePulse()).toBeNull();
  });
});
