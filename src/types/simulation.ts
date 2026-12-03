export const PRICE_SCALE = 10; // 10 ticks = 1.00 price unit (1 tick = 0.10)
export const INITIAL_PRICE_TICK = 1000; // 100.0
export const MIN_PRICE_TICK = 400; // 40.0
export const MAX_PRICE_TICK = 1800; // 180.0

export type Side = 'BUY' | 'SELL';
export type BotKind = 'NOISE' | 'MARKET_MAKER' | 'INFORMED' | 'ARBITRAGE';

export interface Order {
  id: number;
  side: Side;
  priceTick: number;
  qty: number;
  remainingQty: number;
  owner: BotKind;
  createdTick: number;
}

export interface Trade {
  id: number;
  tick: number;
  priceTick: number;
  qty: number;
  aggressorSide: Side;
  buyer: BotKind;
  seller: BotKind;
  feeAmount: number;
}

export interface BookLevel {
  priceTick: number;
  totalQty: number;
  mmQty: number;
  otherQty: number;
}

export interface BookSnapshot {
  bids: BookLevel[]; // 按 priceTick 降序，最多前 15 档
  asks: BookLevel[]; // 按 priceTick 升序，最多前 15 档
  bestBidTick: number | null;
  bestAskTick: number | null;
  midTick: number;
  spreadTicks: number;
}

export type MarketEventKind =
  | 'ARB_QUOTA_DEPLETED'
  | 'ARB_RESUMED'
  | 'ARB_EXECUTED'
  | 'MM_WITHDRAW'
  | 'MM_RECOVER'
  | 'VALUE_SHOCK'
  | 'LIQUIDITY_EXHAUSTED';

export interface MarketEvent {
  id: number;
  tick: number;
  kind: MarketEventKind;
  priceTick: number;
  navTick: number;
  deltaTicks?: number;
}

export interface SimulationParams {
  arbValve: number; // 0..100（有限模式下的初始套利额度）
  arbInfinite: boolean; // true 表示套利额度无限
  feeRate: number; // 0..0.05（0% ~ 5% 交易摩擦/税）
  informedRatio: number; // 0..0.60（知情交易者每 tick 活跃概率）
  buyBias: number; // 0.35..0.75（散户买盘偏置，默认 0.58）
  seed: number; // 整数随机种子
  ticksPerSecond: number; // 基准 1x 速率，默认 30
}

export interface SimulationMetrics {
  tick: number;
  lastPriceTick: number;
  midTick: number;
  navTick: number;
  premiumPct: number; // (lastPriceTick - navTick) / navTick * 100
  spreadTicks: number;
  mmInventory: number;
  mmMaxInventory: number;
  mmWithdrawn: boolean;
  mmToxicity: number; // 0..1
  arbQuotaRemaining: number;
  arbQuotaMax: number;
  arbInfinite: boolean;
  arbBandTicks: number; // 无套利走廊半宽（ticks）
  cumulativeVolume: number;
  cumulativeFeeSink: number;
  tradeCount: number;
  arbTradeCount: number;
}

export interface TickResult {
  tick: number;
  metrics: SimulationMetrics;
  trades: Trade[];
  events: MarketEvent[];
  book: BookSnapshot;
}
