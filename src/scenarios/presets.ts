import type { ScenarioId, ScenarioPreset } from '../types/scenario';

/**
 * 4 个预校准实验剧本：前 3 个单变量演示 + 1 个自由沙盒。
 * 参数严格对齐 EXECUTION.md Task T4 校准值。
 */
export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'valve_lock',
    params: {
      arbValve: 18,
      arbInfinite: false,
      feeRate: 0.002,
      informedRatio: 0.06,
      buyBias: 0.66,
      seed: 101,
      ticksPerSecond: 30,
    },
    copy: {
      finance: {
        name: '阀门锁死',
        badge: '限量额度',
        summary: '先给 18 点 AP 额度，看它打光后溢价如何瞬间炸开。',
        watchFor: '盯住溢价率：额度归零后，场内价会甩开净值不再回头。',
      },
      game: {
        name: '航道封锁',
        badge: '运力见底',
        summary: '先给 18 点星门运力，看搬砖商断供后前线价格如何脱锚。',
        watchFor: '盯住溢价率：运力耗尽后，前线成交价会甩开补丁估值。',
      },
    },
  },
  {
    id: 'friction_phase',
    params: {
      arbValve: 100,
      arbInfinite: true,
      feeRate: 0.035,
      informedRatio: 0.08,
      buyBias: 0.62,
      seed: 202,
      ticksPerSecond: 30,
    },
    copy: {
      finance: {
        name: '摩擦相变',
        badge: '高税费',
        summary: '把手续费拉到 3.5%，看无套利走廊变宽、成交变稀。',
        watchFor: '观察走廊宽度与 AP 成交次数：摩擦越高，套利越难吞掉偏离。',
      },
      game: {
        name: '交易行税相变',
        badge: '重税',
        summary: '把交易行税拉到 3.5%，像流放之路一样用摩擦压住通胀。',
        watchFor: '观察搬砖走廊与搬砖成交次数：税越高，套利越难抹平价差。',
      },
    },
  },
  {
    id: 'toxic_crash',
    params: {
      arbValve: 40,
      arbInfinite: false,
      feeRate: 0.002,
      informedRatio: 0.45,
      buyBias: 0.52,
      seed: 303,
      ticksPerSecond: 30,
    },
    scheduledShock: { atTick: 45, deltaTicks: -45 },
    copy: {
      finance: {
        name: '毒性闪崩',
        badge: '内幕冲击',
        summary: '知情盘占 45%，第 45 tick 外盘跳空 -4.5%，看做市商撤单闪崩。',
        watchFor: '盯住价差与做市商状态：一旦撤单，盘口会被瞬间抽空。',
      },
      game: {
        name: '内幕闪崩',
        badge: '补丁大削',
        summary: '内幕党占 45%，第 45 tick 补丁大削弱，看囤货大商撤单闪崩。',
        watchFor: '盯住收售差价与大商状态：一旦撤单，交易行挂单会被瞬间抽空。',
      },
    },
  },
  {
    id: 'free_sandbox',
    params: {
      arbValve: 60,
      arbInfinite: true,
      feeRate: 0.002,
      informedRatio: 0.1,
      buyBias: 0.58,
      seed: 42,
      ticksPerSecond: 30,
    },
    copy: {
      finance: {
        name: '自由沙盒',
        badge: '默认参数',
        summary: '无限额度 + 低摩擦，自己拖三个滑块做单变量对照。',
        watchFor: '先记一条残影，再只改一个参数重跑，对比两条轨迹。',
      },
      game: {
        name: '自由沙盒',
        badge: '默认参数',
        summary: '航道畅通 + 低税，自己拖三个滑块做单变量对照。',
        watchFor: '先记一条残影，再只改一个参数重跑，对比两条轨迹。',
      },
    },
  },
];

/** 按 id 取剧本；id 不在预设内时抛出明确错误。 */
export function getScenarioPreset(id: ScenarioId): ScenarioPreset {
  const preset = SCENARIO_PRESETS.find((item) => item.id === id);
  if (!preset) {
    throw new Error(`Unknown scenario preset: ${id}`);
  }
  return preset;
}
