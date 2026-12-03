import type { MarketEventKind, SimulationParams } from './simulation';

export type PerspectiveId = 'finance' | 'game';
export type ScenarioId =
  | 'valve_lock'
  | 'friction_phase'
  | 'toxic_crash'
  | 'free_sandbox';

export interface PerspectiveCopy {
  id: PerspectiveId;
  switchLabel: string;
  appTitle: string;
  appSubtitle: string;
  priceSeriesLabel: string;
  navSeriesLabel: string;
  corridorLabel: string;
  ghostLabel: string;
  orderBookTitle: string;
  bidLabel: string;
  askLabel: string;
  mmLegend: string;
  otherLegend: string;
  kpi: {
    premium: string;
    spread: string;
    inventory: string;
    arbValve: string;
    feeSink: string;
  };
  sliders: {
    arbValve: {
      label: string;
      hint: string;
      infiniteText: string;
      lockedText: string;
    };
    feeRate: { label: string; hint: string };
    informedRatio: { label: string; hint: string };
  };
  actions: {
    shockUp: string;
    shockDown: string;
  };
  events: Record<MarketEventKind, string>;
  /** 主图事件竖向标牌短文案（4~6 字，绝不截断）。 */
  eventBadges?: Partial<Record<MarketEventKind, string>>;
  /** 主图与盘口卡片标题旁的一句话读图指引。 */
  chartHints?: {
    price: string;
    orderBook: string;
  };
  /** 4 个 KPI 卡片的通俗含义解读（供 ? 说明气泡使用）。 */
  kpiHelp?: {
    premium: string;
    spread: string;
    inventory: string;
    arbValve: string;
  };
}

export interface ScenarioPreset {
  id: ScenarioId;
  params: SimulationParams;
  scheduledShock?: { atTick: number; deltaTicks: number };
  copy: Record<
    PerspectiveId,
    {
      name: string;
      badge: string;
      summary: string;
      watchFor: string;
    }
  >;
}
