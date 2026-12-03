import { describe, expect, it } from 'vitest';

import { DEFAULT_SIMULATION_PARAMS, Simulation } from '../simulation';

function mean(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

describe('Simulation（M2b 主仿真器）', () => {
  it('M1 确定性：同种子两个实例各跑 500 ticks，所有 metrics 字段完全相等', () => {
    const left = new Simulation({ seed: 2026 });
    const right = new Simulation({ seed: 2026 });

    const leftMetrics: unknown[] = [];
    const rightMetrics: unknown[] = [];

    for (let tick = 0; tick < 500; tick += 1) {
      leftMetrics.push(left.step().metrics);
      rightMetrics.push(right.step().metrics);
    }

    expect(leftMetrics).toEqual(rightMetrics);

    const finalLeft = left.getMetrics();
    const finalRight = right.getMetrics();
    expect(finalLeft.lastPriceTick).toBe(finalRight.lastPriceTick);
    expect(finalLeft.navTick).toBe(finalRight.navTick);
    expect(finalLeft.mmInventory).toBe(finalRight.mmInventory);
    expect(finalLeft.arbQuotaRemaining).toBe(finalRight.arbQuotaRemaining);
    expect(finalLeft.tradeCount).toBe(finalRight.tradeCount);
  });

  it('M2 套利阀门锁死：有限额度归零后，后半段平均溢价显著高于无限额度组', () => {
    function run(arbInfinite: boolean): number[] {
      const simulation = new Simulation({ seed: 777, buyBias: 0.65, arbInfinite });
      const premiums: number[] = [];
      for (let tick = 0; tick < 400; tick += 1) {
        premiums.push(simulation.step().metrics.premiumPct);
      }
      return premiums.slice(200);
    }

    const infinitePremium = mean(run(true));
    const lockedPremium = mean(run(false));
    const diff = lockedPremium - infinitePremium;

    // 记录实测指标，便于验收时审计。
    console.log(
      `[M2] infinite=${infinitePremium.toFixed(3)}% locked=${lockedPremium.toFixed(3)}% diff=${diff.toFixed(3)}%`,
    );

    expect(diff).toBeGreaterThan(1.5);
  });

  it('M3 交易摩擦相变：高摩擦走廊更宽、套利成交更少，且税费 Sink 为正', () => {
    function run(feeRate: number): {
      avgBand: number;
      arbTradeCount: number;
      cumulativeFeeSink: number;
    } {
      const simulation = new Simulation({ seed: 202, feeRate });
      let bandSum = 0;
      for (let tick = 0; tick < 400; tick += 1) {
        bandSum += simulation.step().metrics.arbBandTicks;
      }
      const metrics = simulation.getMetrics();
      return {
        avgBand: bandSum / 400,
        arbTradeCount: metrics.arbTradeCount,
        cumulativeFeeSink: metrics.cumulativeFeeSink,
      };
    }

    const noFee = run(0);
    const highFee = run(0.04);

    console.log(
      `[M3] band0=${noFee.avgBand.toFixed(2)} band4=${highFee.avgBand.toFixed(2)} ` +
        `arb0=${noFee.arbTradeCount} arb4=${highFee.arbTradeCount} feeSink=${highFee.cumulativeFeeSink.toFixed(2)}`,
    );

    expect(highFee.avgBand).toBeGreaterThan(noFee.avgBand);
    expect(highFee.arbTradeCount).toBeLessThan(noFee.arbTradeCount);
    expect(highFee.cumulativeFeeSink).toBeGreaterThan(0);
  });

  it('M4 逆向选择与闪崩：负向冲击后价差扩张 >= 2x 且触发 MM_WITHDRAW', () => {
    const simulation = new Simulation({
      seed: 303,
      informedRatio: 0.45,
      buyBias: 0.52,
      feeRate: 0.002,
    });

    let initialSpread = 0;
    for (let tick = 1; tick <= 30; tick += 1) {
      const result = simulation.step();
      if (tick === 6) {
        initialSpread = result.metrics.spreadTicks;
      }
    }

    simulation.injectShock(-45);

    let maxSpreadTicks = 0;
    let withdrawCount = 0;
    for (let tick = 0; tick < 60; tick += 1) {
      const result = simulation.step();
      maxSpreadTicks = Math.max(maxSpreadTicks, result.metrics.spreadTicks);
      withdrawCount += result.events.filter((event) => event.kind === 'MM_WITHDRAW').length;
    }

    console.log(
      `[M4] initialSpread=${initialSpread} maxSpread=${maxSpreadTicks} withdraws=${withdrawCount}`,
    );

    expect(initialSpread).toBeGreaterThan(0);
    expect(maxSpreadTicks).toBeGreaterThanOrEqual(initialSpread * 2);
    expect(withdrawCount).toBeGreaterThanOrEqual(1);
  });

  it('M5 无 NaN / Infinity 泄露：极端参数连跑 1000 ticks，数值有限且 bestBid < bestAsk', () => {
    const simulation = new Simulation({
      seed: 909,
      feeRate: 0.05,
      informedRatio: 0.6,
      arbValve: 0,
      arbInfinite: false,
    });

    for (let tick = 0; tick < 1000; tick += 1) {
      const result = simulation.step();

      for (const value of Object.values(result.metrics)) {
        if (typeof value === 'number') {
          expect(Number.isFinite(value)).toBe(true);
        }
      }

      for (const trade of result.trades) {
        expect(Number.isFinite(trade.priceTick)).toBe(true);
        expect(Number.isFinite(trade.qty)).toBe(true);
        expect(Number.isFinite(trade.feeAmount)).toBe(true);
      }

      for (const event of result.events) {
        expect(Number.isFinite(event.priceTick)).toBe(true);
        expect(Number.isFinite(event.navTick)).toBe(true);
      }

      const { bestBidTick, bestAskTick } = result.book;
      if (bestBidTick !== null && bestAskTick !== null) {
        expect(bestBidTick).toBeLessThan(bestAskTick);
      }

      for (const level of [...result.book.bids, ...result.book.asks]) {
        expect(Number.isFinite(level.priceTick)).toBe(true);
        expect(Number.isFinite(level.totalQty)).toBe(true);
      }
    }
  });

  it('reset 预热初始做市盘口，且默认参数与契约一致', () => {
    expect(DEFAULT_SIMULATION_PARAMS).toEqual({
      arbValve: 60,
      arbInfinite: true,
      feeRate: 0.002,
      informedRatio: 0.08,
      buyBias: 0.58,
      seed: 42,
      ticksPerSecond: 6,
    });

    const simulation = new Simulation();
    const snapshot = simulation.getBookSnapshot();
    expect(snapshot.bestBidTick).not.toBeNull();
    expect(snapshot.bestAskTick).not.toBeNull();
    expect(snapshot.bids.length).toBeGreaterThanOrEqual(3);
    expect(snapshot.asks.length).toBeGreaterThanOrEqual(3);

    const resetResult = simulation.reset({ seed: 42 });
    expect(resetResult.tick).toBe(0);
    expect(resetResult.trades).toHaveLength(0);
    expect(resetResult.metrics.cumulativeVolume).toBe(0);
    expect(resetResult.book.bestBidTick).not.toBeNull();
    expect(resetResult.book.bestAskTick).not.toBeNull();
  });

  it('套利额度归零后重新调大时，播报 ARB_RESUMED 事件，且正常起步不误触发撤单', () => {
    const sim = new Simulation({
      arbValve: 18,
      arbInfinite: false,
      feeRate: 0.002,
      informedRatio: 0.06,
      buyBias: 0.66,
      seed: 101,
    });

    let earlyWithdraws = 0;
    let depleted = false;
    for (let i = 0; i < 160; i += 1) {
      const res = sim.step();
      if (i < 25 && res.events.some((e) => e.kind === 'MM_WITHDRAW')) {
        earlyWithdraws += 1;
      }
      if (res.events.some((e) => e.kind === 'ARB_QUOTA_DEPLETED')) {
        depleted = true;
        break;
      }
    }

    expect(earlyWithdraws).toBe(0);
    expect(depleted).toBe(true);
    expect(sim.getMetrics().arbQuotaRemaining).toBe(0);

    // 重新调大套利额度后，下一步必须播报 ARB_RESUMED
    sim.updateParams({ arbValve: 60, arbInfinite: false });
    const nextRes = sim.step();
    expect(nextRes.events.some((e) => e.kind === 'ARB_RESUMED')).toBe(true);
  });
});
