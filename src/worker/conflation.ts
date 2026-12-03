import type { MarketEvent, TickResult, Trade } from '../types/simulation';
import type {
  OhlcPoint,
  RenderFrame,
  SpeedMultiplier,
  TradePulse,
} from '../types/worker';

/**
 * 极值保留 Conflation 环形缓冲。
 *
 * 每批 `TickResult` 只聚合为一根 OHLC 柱，但 high/low 会把每一步的
 * `metrics.lastPriceTick` 与**全部成交流水**的 `priceTick` 一起纳入极值统计，
 * 因此哪怕只有 1 个 tick 的闪崩针尖也不会被采样抹平。
 */
export class ConflationRingBuffer {
  private readonly capacity: number;
  private readonly maxEvents: number;

  private readonly points: Array<OhlcPoint | null>;
  private head = 0;
  private size = 0;

  private events: MarketEvent[] = [];
  private pulse: TradePulse | null = null;

  constructor(capacity = 240, maxEvents = 24) {
    this.capacity = Math.max(1, Math.floor(capacity));
    this.maxEvents = Math.max(0, Math.floor(maxEvents));
    this.points = new Array<OhlcPoint | null>(this.capacity).fill(null);
  }

  /** 把整批 tick 结果聚合为一根极值保留 OHLC 柱并写入环形缓冲。 */
  pushBatch(results: TickResult[]): void {
    if (results.length === 0) {
      return;
    }

    const first = results[0];
    const last = results[results.length - 1];

    let highTick = first.metrics.lastPriceTick;
    let lowTick = first.metrics.lastPriceTick;
    let volume = 0;
    const batchEvents: MarketEvent[] = [];
    let batchPulse: TradePulse | null = null;

    for (const result of results) {
      const lastPriceTick = result.metrics.lastPriceTick;
      if (lastPriceTick > highTick) {
        highTick = lastPriceTick;
      }
      if (lastPriceTick < lowTick) {
        lowTick = lastPriceTick;
      }

      for (const trade of result.trades) {
        // 铁律：成交价同样参与极值统计，单 tick 闪崩尖峰 100% 保留。
        if (trade.priceTick > highTick) {
          highTick = trade.priceTick;
        }
        if (trade.priceTick < lowTick) {
          lowTick = trade.priceTick;
        }
        volume += trade.qty;
        batchPulse = toPulse(trade);
      }

      if (result.events.length > 0) {
        batchEvents.push(...result.events);
      }
    }

    const point: OhlcPoint = {
      tickStart: first.tick,
      tickEnd: last.tick,
      openTick: first.metrics.lastPriceTick,
      highTick,
      lowTick,
      closeTick: last.metrics.lastPriceTick,
      navTick: last.metrics.navTick,
      arbBandTicks: last.metrics.arbBandTicks,
      volume,
    };
    this.writePoint(point);

    if (batchEvents.length > 0 && this.maxEvents > 0) {
      this.events = [...this.events, ...batchEvents].slice(-this.maxEvents);
    }

    if (batchPulse !== null) {
      this.pulse = batchPulse;
    }
  }

  /** 用最新 tick 结果组装一帧渲染数据。 */
  buildFrame(
    lastResult: TickResult,
    running: boolean,
    speedMultiplier: SpeedMultiplier,
  ): RenderFrame {
    return {
      metrics: lastResult.metrics,
      book: lastResult.book,
      series: this.getSeries(),
      recentEvents: [...this.events],
      lastTradePulse: this.pulse === null ? null : { ...this.pulse },
      running,
      speedMultiplier,
    };
  }

  /** 清空全部柱、事件与成交脉冲。 */
  clear(): void {
    this.points.fill(null);
    this.head = 0;
    this.size = 0;
    this.events = [];
    this.pulse = null;
  }

  /** 当前柱序列（按时间从旧到新）。 */
  getSeries(): OhlcPoint[] {
    const series: OhlcPoint[] = [];
    for (let i = 0; i < this.size; i += 1) {
      const point = this.points[(this.head + i) % this.capacity];
      if (point !== null) {
        series.push(point);
      }
    }
    return series;
  }

  /** 近期关键事件（按时间从旧到新，最多 maxEvents 条）。 */
  getRecentEvents(): MarketEvent[] {
    return [...this.events];
  }

  /** 最近一笔成交脉冲。 */
  getLastTradePulse(): TradePulse | null {
    return this.pulse === null ? null : { ...this.pulse };
  }

  private writePoint(point: OhlcPoint): void {
    if (this.size < this.capacity) {
      this.points[(this.head + this.size) % this.capacity] = point;
      this.size += 1;
      return;
    }
    // 缓冲区已满：覆盖最旧点并前移队首，实现 FIFO 淘汰。
    this.points[this.head] = point;
    this.head = (this.head + 1) % this.capacity;
  }
}

function toPulse(trade: Trade): TradePulse {
  return {
    side: trade.aggressorSide,
    priceTick: trade.priceTick,
    qty: trade.qty,
    tick: trade.tick,
  };
}
