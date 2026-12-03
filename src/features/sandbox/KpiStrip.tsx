import type { PerspectiveCopy, SimulationMetrics } from '@/types';
import { PRICE_SCALE } from '@/types';
import { Badge, Card, Progress } from '@/components/neobrutalism';

export interface KpiStripProps {
  metrics: SimulationMetrics | null;
  copy: PerspectiveCopy;
}

function formatSignedPercent(value: number): string {
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  return `${sign}${Math.abs(value).toFixed(2)}%`;
}

function PlaceholderBar() {
  return (
    <div
      aria-hidden="true"
      className="h-4 w-full border-2 border-border rounded-base bg-secondary-background"
    />
  );
}

/**
 * 4 个并排紧凑 KPI 卡片：溢价告警、价差 + 税 Sink、做市商库存、套利阀门。
 * 单卡固定 70px 高，保证 1280×800 以上单屏完整可见。
 */
export function KpiStrip({ metrics, copy }: KpiStripProps) {
  const premiumPct = metrics?.premiumPct ?? 0;
  const premiumAlert = metrics !== null && Math.abs(premiumPct) > 1.5;

  const spread = (metrics?.spreadTicks ?? 0) / PRICE_SCALE;
  const mmMaxInventory = metrics?.mmMaxInventory ?? 0;
  const mmInventory = metrics?.mmInventory ?? 0;
  const arbInfinite = metrics?.arbInfinite ?? false;
  const arbQuotaRemaining = metrics?.arbQuotaRemaining ?? 0;
  const arbQuotaMax = metrics?.arbQuotaMax ?? 0;
  const arbLocked =
    metrics !== null && !arbInfinite && arbQuotaRemaining <= 0;

  return (
    <section
      aria-label="关键指标"
      className="grid grid-cols-2 gap-2 lg:grid-cols-4"
    >
      {/* 1. 实时溢价率 */}
      <Card className="flex h-[70px] min-w-0 flex-col justify-between gap-1 px-2 py-1.5">
        <div className="flex items-center justify-between gap-1">
          <span className="truncate text-[10px] leading-none font-bold text-foreground/60">
            {copy.kpi.premium}
          </span>
          {metrics !== null ? (
            <Badge
              variant={premiumAlert ? 'red' : 'green'}
              className="px-1.5 py-0 text-[9px]"
            >
              {premiumAlert ? '告警' : '平稳'}
            </Badge>
          ) : null}
        </div>
        <span
          className={
            premiumAlert
              ? 'font-mono text-xl leading-none font-black tabular-nums text-accent-red'
              : 'font-mono text-xl leading-none font-black tabular-nums'
          }
        >
          {metrics !== null ? formatSignedPercent(premiumPct) : '—'}
        </span>
      </Card>

      {/* 2. 买卖价差 + 交易税累计 Sink */}
      <Card className="flex h-[70px] min-w-0 flex-col justify-between gap-1 px-2 py-1.5">
        <span className="truncate text-[10px] leading-none font-bold text-foreground/60">
          {copy.kpi.spread}
        </span>
        <div className="flex min-w-0 items-baseline justify-between gap-1.5">
          <span className="font-mono text-xl leading-none font-black tabular-nums">
            {metrics !== null ? spread.toFixed(1) : '—'}
          </span>
          <span className="truncate text-right font-mono text-[10px] leading-tight font-bold text-foreground/55">
            {copy.kpi.feeSink}
            <br />
            {metrics !== null ? metrics.cumulativeFeeSink.toFixed(2) : '—'}
          </span>
        </div>
      </Card>

      {/* 3. 做市商库存 */}
      <Card className="flex h-[70px] min-w-0 flex-col justify-between gap-1 px-2 py-1.5">
        <div className="flex items-center justify-between gap-1">
          <span className="truncate text-[10px] leading-none font-bold text-foreground/60">
            {copy.kpi.inventory}
          </span>
          {metrics?.mmWithdrawn ? (
            <Badge variant="red" className="px-1.5 py-0 text-[9px]">
              已撤单
            </Badge>
          ) : null}
        </div>
        <div className="flex min-w-0 items-baseline justify-between gap-1.5">
          <span className="font-mono text-xl leading-none font-black tabular-nums">
            {metrics !== null ? Math.round(mmInventory) : '—'}
          </span>
          <span className="font-mono text-[10px] leading-none font-bold text-foreground/45">
            ±{Math.round(mmMaxInventory)}
          </span>
        </div>
        {metrics !== null ? (
          <Progress
            value={mmInventory}
            min={-mmMaxInventory}
            max={mmMaxInventory}
            dangerThreshold={mmMaxInventory * 0.8}
            bidirectional
          />
        ) : (
          <PlaceholderBar />
        )}
      </Card>

      {/* 4. 套利阀门状态 */}
      <Card className="flex h-[70px] min-w-0 flex-col justify-between gap-1 px-2 py-1.5">
        <div className="flex items-center justify-between gap-1">
          <span className="truncate text-[10px] leading-none font-bold text-foreground/60">
            {copy.kpi.arbValve}
          </span>
          {arbInfinite ? (
            <Badge variant="green" className="px-1.5 py-0 text-[9px]">
              ∞
            </Badge>
          ) : arbLocked ? (
            <Badge variant="red" className="px-1.5 py-0 text-[9px]">
              {copy.sliders.arbValve.lockedText}
            </Badge>
          ) : null}
        </div>
        <div className="flex min-w-0 items-baseline justify-between gap-1.5">
          {arbInfinite ? (
            <span className="truncate text-xs leading-none font-black">
              {copy.sliders.arbValve.infiniteText}
            </span>
          ) : (
            <>
              <span className="font-mono text-xl leading-none font-black tabular-nums">
                {metrics !== null ? Math.ceil(arbQuotaRemaining) : '—'}
              </span>
              <span className="font-mono text-[10px] leading-none font-bold text-foreground/45">
                / {metrics !== null ? Math.ceil(arbQuotaMax) : '—'}
              </span>
            </>
          )}
        </div>
        {metrics === null ? (
          <PlaceholderBar />
        ) : arbInfinite ? (
          <div
            aria-hidden="true"
            title={copy.sliders.arbValve.infiniteText}
            className="h-4 w-full border-2 border-border rounded-base bg-accent-green"
          />
        ) : (
          <Progress
            value={arbQuotaRemaining}
            min={0}
            max={Math.max(arbQuotaMax, 1)}
            dangerThreshold={0}
          />
        )}
      </Card>
    </section>
  );
}
