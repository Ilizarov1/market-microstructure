import type {
  BookSnapshot,
  MarketEvent,
  Side,
  SimulationMetrics,
  SimulationParams,
} from './simulation';

export type SpeedMultiplier = 0.5 | 1 | 2 | 5;

export interface OhlcPoint {
  tickStart: number;
  tickEnd: number;
  openTick: number;
  highTick: number;
  lowTick: number;
  closeTick: number;
  navTick: number;
  arbBandTicks: number;
  volume: number;
}

export interface TradePulse {
  side: Side;
  priceTick: number;
  qty: number;
  tick: number;
}

export interface RenderFrame {
  metrics: SimulationMetrics;
  book: BookSnapshot;
  series: OhlcPoint[];
  recentEvents: MarketEvent[];
  lastTradePulse: TradePulse | null;
  running: boolean;
  speedMultiplier: SpeedMultiplier;
}

export interface GhostSeries {
  seed: number;
  label: string;
  points: Array<{ tick: number; closeTick: number }>;
}

export type WorkerCommand =
  | { type: 'INIT'; params: SimulationParams; maxHistory?: number }
  | { type: 'START' }
  | { type: 'PAUSE' }
  | { type: 'RESET'; params?: Partial<SimulationParams> }
  | { type: 'UPDATE_PARAMS'; params: Partial<SimulationParams> }
  | { type: 'SET_SPEED'; speedMultiplier: SpeedMultiplier }
  | { type: 'INJECT_SHOCK'; deltaTicks: number }
  | { type: 'STEP_ONCE' };

export type WorkerResponse =
  | { type: 'FRAME'; frame: RenderFrame }
  | { type: 'ERROR'; message: string };
