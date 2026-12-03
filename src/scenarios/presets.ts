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
      ticksPerSecond: 6,
    },
    copy: {
      finance: {
        name: '阀门锁死',
        badge: '限量额度',
        summary: '先给 18 点 AP 套利额度（QDII 外汇额度），看它打光后溢价如何瞬间炸开。',
        watchFor: '盯住溢价率：额度归零后，场内价会甩开净值不再回头。',
      },
      game: {
        name: '限购售罄',
        badge: '限量补货',
        summary: '商城每天只限量卖 18 个，看卖光后拍卖行黄牛价如何瞬间起飞。',
        watchFor: '盯住黄牛溢价率：限购额度归零后，拍卖行成交价会甩开官方原价一路飙升。',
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
      ticksPerSecond: 6,
    },
    copy: {
      finance: {
        name: '摩擦相变',
        badge: '高税费',
        summary: '把手续费拉到 3.5%，看无套利走廊变宽、成交变稀。',
        watchFor: '观察走廊宽度与 AP 成交次数：摩擦越高，套利越难吞掉偏离。',
      },
      game: {
        name: '高税相变',
        badge: '重手续费',
        summary: '把拍卖行手续费拉到 3.5%，看倒爷搬砖门槛变高、成交变冷清。',
        watchFor: '观察浅蓝无利区变宽与金币回收量：税越高，倒爷越懒得出手平价。',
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
      ticksPerSecond: 6,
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
        name: '泄密闪崩',
        badge: '版本大削',
        summary: '测试服泄密党占 45%，第 45 tick 削弱消息流出，看倒爷撤单砸穿盘口。',
        watchFor: '盯住差价与倒爷压货量：一旦倒爷撤单跑路，拍卖行挂单会瞬间抽空。',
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
      ticksPerSecond: 6,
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
        summary: '商城无限补货 + 低手续费，自己拖三个滑块做对照实验。',
        watchFor: '试着把滑块 1「限购补货额度」拖到 0，看拍卖行价格怎么飞起来。',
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
