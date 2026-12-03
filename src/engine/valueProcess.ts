import { MAX_PRICE_TICK, MIN_PRICE_TICK } from '../types/simulation';
import type { SeededRng } from './prng';

const DEFAULT_INITIAL_TICK = 1000;
const DEFAULT_KAPPA = 0.002;
const DEFAULT_SIGMA = 0.65;

/** 外部真实价值允许演化的上下界，留出 50 ticks 缓冲，避免贴死价格区间边界。 */
const LOWER_BOUND = MIN_PRICE_TICK + 50;
const UPPER_BOUND = MAX_PRICE_TICK - 50;

function clampValue(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_INITIAL_TICK;
  }
  return Math.min(UPPER_BOUND, Math.max(LOWER_BOUND, value));
}

/**
 * 隐藏真实价值过程（外部 NAV / 补丁真实估值）。
 *
 * 均值回归随机游走：V_{t+1} = V_t + kappa * (V_0 - V_t) + sigma * N(0, 1)。
 * 内部保留浮点精度用于计算，所有对外展示与撮合比较时再由调用方取整换算。
 * 该模块是纯数学过程，不依赖任何浏览器或 UI 运行时。
 */
export class FundamentalValueProcess {
  private initialTick: number;
  private anchorTick: number;
  private kappa: number;
  private sigma: number;
  private value: number;

  constructor(
    initialTick: number = DEFAULT_INITIAL_TICK,
    kappa: number = DEFAULT_KAPPA,
    sigma: number = DEFAULT_SIGMA,
  ) {
    this.initialTick = initialTick;
    this.anchorTick = initialTick;
    this.kappa = kappa;
    this.sigma = sigma;
    this.value = clampValue(initialTick);
  }

  /** 推进一个 tick，返回最新的浮点 navTick。 */
  step(rng: SeededRng): number {
    const reversion = this.kappa * (this.anchorTick - this.value);
    this.value = clampValue(this.value + reversion + this.sigma * rng.nextGaussian());
    return this.value;
  }

  /** 立即注入外部冲击（外盘跳空 / 补丁泄露），返回跳变后的值。 */
  injectShock(deltaTicks: number): number {
    const delta = Number.isFinite(deltaTicks) ? deltaTicks : 0;
    this.value = clampValue(this.value + delta);
    return this.value;
  }

  getValue(): number {
    return this.value;
  }

  reset(initialTick: number = this.initialTick): void {
    this.initialTick = initialTick;
    this.anchorTick = initialTick;
    this.value = clampValue(initialTick);
  }
}
