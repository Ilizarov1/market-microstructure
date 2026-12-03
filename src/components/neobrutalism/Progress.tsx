import { cn } from '@/lib/cn';

export interface ProgressProps {
  value: number;
  min?: number;
  max: number;
  /**
   * 告警阈值：单向进度在 `value <= dangerThreshold` 时告警；
   * 双向进度在 `|value| >= |dangerThreshold|` 时告警。
   */
  dangerThreshold?: number;
  /** 双向模式：以中轴为零点，负值向左、正值向右。 */
  bidirectional?: boolean;
  /** 覆盖默认填充色（默认正常薄荷绿 / 告警珊瑚红）。 */
  barColorClass?: string;
}

function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) {
    return min;
  }
  return Math.min(Math.max(value, min), max);
}

/**
 * 粗黑框进度条：支持单向额度条与双向正负库存中轴条。
 * 所有百分比均在内部 clamp，保证填充不越界。
 */
export function Progress({
  value,
  min = 0,
  max,
  dangerThreshold,
  bidirectional = false,
  barColorClass,
}: ProgressProps) {
  const safeMax = max > min ? max : min + 1;
  const clamped = clamp(value, min, safeMax);
  const span = safeMax - min;

  let leftPercent = 0;
  let widthPercent = 0;

  if (bidirectional) {
    const maxAbs = Math.max(Math.abs(min), Math.abs(safeMax), 1);
    const ratio = clamp(Math.abs(clamped) / maxAbs, 0, 1);
    widthPercent = ratio * 50;
    leftPercent = clamped >= 0 ? 50 : 50 - widthPercent;
  } else {
    widthPercent = clamp((clamped - min) / span, 0, 1) * 100;
  }

  const danger =
    dangerThreshold !== undefined &&
    (bidirectional
      ? Math.abs(clamped) >= Math.abs(dangerThreshold)
      : clamped <= dangerThreshold);

  const fillClass = barColorClass ?? (danger ? 'bg-accent-red' : 'bg-accent-green');

  return (
    <div
      role="progressbar"
      aria-valuemin={min}
      aria-valuemax={safeMax}
      aria-valuenow={clamped}
      className="relative h-4 w-full overflow-hidden border-2 border-border rounded-base bg-secondary-background"
    >
      {bidirectional ? (
        <span
          aria-hidden="true"
          className="absolute top-0 left-1/2 h-full w-0.5 -translate-x-1/2 bg-border"
        />
      ) : null}
      <span
        aria-hidden="true"
        className={cn('absolute inset-y-0 border-border', fillClass)}
        style={{ left: `${leftPercent}%`, width: `${widthPercent}%` }}
      />
    </div>
  );
}
