/**
 * 确定性伪随机数生成器（M2a）。
 *
 * 使用 Mulberry32 算法：状态仅 32-bit，速度快、分布质量足够仿真使用。
 * 相同 seed 的实例必须产生完全一致的序列，这是整个仿真「可复现」的根基。
 */
export class SeededRng {
  private state: number;

  constructor(seed: number) {
    // 归一化为 32-bit 无符号整数，允许传入负数或超范围种子。
    this.state = seed >>> 0;
  }

  /** 返回 [0, 1) 均匀分布浮点数。 */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** 返回闭区间 [min, max] 内的整数。 */
  nextInt(min: number, max: number): number {
    const lo = Math.ceil(min);
    const hi = Math.floor(max);
    if (hi < lo) {
      throw new Error(`SeededRng.nextInt: invalid range [${min}, ${max}]`);
    }
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }

  /** Box-Muller 变换返回标准正态分布随机数（均值 0，方差 1）。 */
  nextGaussian(): number {
    const u1 = Math.max(this.next(), 1e-12);
    const u2 = this.next();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  }

  /** 以 prob 概率返回 true。 */
  chance(prob: number): boolean {
    return this.next() < prob;
  }
}
