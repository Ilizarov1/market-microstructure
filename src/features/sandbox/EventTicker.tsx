import type {
  Locale,
  MarketEvent,
  MarketEventKind,
  PerspectiveId,
  UiCopy,
} from '@/types';
import { formatMarketEvent } from '@/scenarios';
import { Badge } from '@/components/neobrutalism';
import type { BadgeVariant } from '@/components/neobrutalism';

export interface EventTickerProps {
  events: MarketEvent[];
  perspective: PerspectiveId;
  locale: Locale;
  ui: UiCopy;
}

/** 事件类型 → 徽章色：红 = 熔断/枯竭，绿 = 修复/成交，蓝 = 外生价值冲击。 */
const EVENT_VARIANT: Record<MarketEventKind, BadgeVariant> = {
  ARB_QUOTA_DEPLETED: 'red',
  ARB_RESUMED: 'green',
  ARB_EXECUTED: 'green',
  MM_WITHDRAW: 'red',
  MM_RECOVER: 'green',
  VALUE_SHOCK: 'blue',
  LIQUIDITY_EXHAUSTED: 'red',
};

/**
 * 单行事件播报条：只播最新 1 条关键微观事件。
 * 文案与色徽章都随 perspective 即时切换，不缓存上一视角的措辞。
 */
export function EventTicker({
  events,
  perspective,
  locale,
  ui,
}: EventTickerProps) {
  const latest = events.length > 0 ? events[events.length - 1] : null;

  return (
    <section
      aria-label={ui.eventsSectionAria}
      aria-live="polite"
      className="flex min-h-9 items-center gap-2 overflow-hidden border-2 border-border rounded-base bg-secondary-background px-3 py-1.5 shadow-shadow"
    >
      <span className="shrink-0 border-2 border-border rounded-[3px] bg-main px-1.5 py-0.5 font-mono text-[9px] leading-none font-black text-main-foreground">
        EVENT
      </span>

      {latest !== null ? (
        <>
          <Badge
            variant={EVENT_VARIANT[latest.kind]}
            className="shrink-0 px-1.5 py-0 font-mono text-[10px] tabular-nums"
          >
            T#{latest.tick}
          </Badge>
          <p className="min-w-0 truncate font-mono text-[11px] leading-none font-bold">
            {formatMarketEvent(latest, perspective, locale)}
          </p>
        </>
      ) : (
        <>
          <Badge
            variant="neutral"
            className="shrink-0 px-1.5 py-0 font-mono text-[10px] text-foreground/50"
          >
            {ui.eventPendingBadge}
          </Badge>
          <p className="min-w-0 truncate text-[11px] leading-none font-medium text-foreground/55">
            {ui.eventPendingHint}
          </p>
        </>
      )}
    </section>
  );
}
