import type { MarketEventKind, SimulationParams } from './simulation';

export type PerspectiveId = 'finance' | 'game';
export type Locale = 'zh' | 'en';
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
  /** 主图溢价阴影区图例。 */
  premiumLegend?: string;
  /** 主图折价阴影区图例。 */
  discountLegend?: string;
  /** 盘口三列表头（价格 / 深度方向 / 挂单量）。 */
  orderBookColumns?: { price: string; depth: string; qty: string };
  /** 盘口 Spread 说明气泡标题与正文。 */
  spreadTooltip?: { title: string; body: string };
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

/** 4 步聚光灯新手导览的单步文案。 */
export interface TourStepCopy {
  target: 'chart' | 'orderbook' | 'kpi' | 'controls';
  badge: string;
  title: string;
  bullets: Array<{ colorClass: string; text: string }>;
  takeaway: string;
}

/** 全部非视角专属的通用 UI 字符串。 */
export interface UiCopy {
  docTitle: string;
  howToRead: string;
  howToReadTitle: string;
  dualViewLabel: string;
  perspectiveSwitchAria: string;
  languageSwitchAria: string;
  watchHereBadge: string;
  kpiSectionAria: string;
  scenariosSectionAria: string;
  controlsSectionAria: string;
  eventsSectionAria: string;
  statusAlert: string;
  statusCalm: string;
  mmWithdrawnBadge: string;
  waitingFrame: string;
  waitingOrderBook: string;
  eventPendingBadge: string;
  eventPendingHint: string;
  limitedMode: string;
  play: string;
  pause: string;
  playTitle: string;
  pauseTitle: string;
  stepOnce: string;
  stepOnceTitle: string;
  reset: string;
  resetTitle: string;
  speedAria: string;
  advancedTools: string;
  advancedToolsTitle: string;
  seedDecAria: string;
  seedIncAria: string;
  randomSeed: string;
  randomSeedTitle: string;
  captureGhost: string;
  captureGhostTitle: string;
  clearGhost: string;
  clearGhostTitle: string;
  spreadHelpAria: string;
  kpiHelpSuffix: string;
  tourDialogAria: string;
  tourCloseAria: string;
  tourSkip: string;
  tourPrev: string;
  tourNext: string;
  tourStartExp1: string;
}
