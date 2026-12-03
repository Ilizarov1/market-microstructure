import { INITIAL_PRICE_TICK, PRICE_SCALE } from '../types';
import type { GhostSeries, OhlcPoint } from '../types';

/**
 * Neobrutalism canvas palette shared by every renderer (DESIGN.md §5.1).
 */
export const CANVAS_THEME = {
  bg: '#FFFFFF',
  grid: '#E5E0D5',
  border: '#000000',
  priceLine: '#000000',
  navLine: '#2563EB',
  corridorFill: 'rgba(96, 165, 250, 0.16)',
  corridorStroke: 'rgba(37, 99, 235, 0.45)',
  premiumFill: 'rgba(255, 107, 107, 0.28)',
  discountFill: 'rgba(74, 222, 128, 0.28)',
  ghostLine: 'rgba(147, 51, 234, 0.65)',
  bidMm: '#22C55E',
  bidOther: '#86EFAC',
  askMm: '#EF4444',
  askOther: '#FCA5A5',
  highlightYellow: '#FFDC58',
  fontMono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
} as const;

/** Smallest price window (in ticks) so the chart never jitters around a flat line. */
const MIN_DOMAIN_SPAN = 24;
/** Visual breathing room above and below the whole envelope. */
const DOMAIN_PADDING_RATIO = 0.12;

function extendBounds(value: number, bounds: { min: number; max: number }): void {
  if (!Number.isFinite(value)) return;
  if (value < bounds.min) bounds.min = value;
  if (value > bounds.max) bounds.max = value;
}

/**
 * Envelope every drawn feature (OHLC extremes, the NAV ± arbBand corridor and
 * the optional ghost curve), then expand to a minimum span and add 12% margin.
 */
export function computePriceDomain(
  series: OhlcPoint[],
  ghost: GhostSeries | null,
): { minTick: number; maxTick: number } {
  const bounds = { min: Number.POSITIVE_INFINITY, max: Number.NEGATIVE_INFINITY };

  for (const point of series) {
    extendBounds(point.lowTick, bounds);
    extendBounds(point.highTick, bounds);
    extendBounds(point.navTick - point.arbBandTicks, bounds);
    extendBounds(point.navTick + point.arbBandTicks, bounds);
  }

  if (ghost) {
    for (const point of ghost.points) {
      extendBounds(point.closeTick, bounds);
    }
  }

  if (!Number.isFinite(bounds.min) || !Number.isFinite(bounds.max)) {
    bounds.min = INITIAL_PRICE_TICK - MIN_DOMAIN_SPAN / 2;
    bounds.max = INITIAL_PRICE_TICK + MIN_DOMAIN_SPAN / 2;
  }

  let span = bounds.max - bounds.min;
  if (span < MIN_DOMAIN_SPAN) {
    const mid = (bounds.min + bounds.max) / 2;
    bounds.min = mid - MIN_DOMAIN_SPAN / 2;
    bounds.max = mid + MIN_DOMAIN_SPAN / 2;
    span = MIN_DOMAIN_SPAN;
  }

  const padding = span * DOMAIN_PADDING_RATIO;
  return {
    minTick: Math.floor(bounds.min - padding),
    maxTick: Math.ceil(bounds.max + padding),
  };
}

/** Tick (0.1 price units) → one-decimal price string, e.g. 1005 → "100.5". */
export function formatTickPrice(tick: number): string {
  return (tick / PRICE_SCALE).toFixed(1);
}
