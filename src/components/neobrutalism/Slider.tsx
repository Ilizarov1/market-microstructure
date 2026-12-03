import { useId } from 'react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  /** 右侧等宽数字展示（如 `3.5%`、`18 / 60`）。 */
  displayValue: string;
  hint?: string;
  /** 附加给滑块的强调色类，如 `accent-accent-red`。 */
  accentClass?: string;
  disabled?: boolean;
  /** 右侧扩展插槽，用于「无限 ∞」等快捷开关。 */
  rightSlot?: ReactNode;
  onChange: (value: number) => void;
}

/**
 * Neobrutalism 滑块：粗体标签 + 等宽数字徽章 + 可选提示与右侧插槽。
 * 原生 range 的轨道/手柄质感由 `.nb-slider` 统一定义。
 */
export function Slider({
  label,
  value,
  min,
  max,
  step,
  displayValue,
  hint,
  accentClass,
  disabled = false,
  rightSlot,
  onChange,
}: SliderProps) {
  const inputId = useId();

  return (
    <div className="flex flex-col gap-2 border-2 border-border rounded-base bg-secondary-background px-3 py-2 shadow-shadow">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="text-xs leading-none font-black tracking-wide text-foreground"
        >
          {label}
        </label>
        <div className="flex items-center gap-2">
          <span className="border-2 border-border rounded-base bg-main px-1.5 py-0.5 font-mono text-xs leading-none font-bold tabular-nums text-main-foreground shadow-shadow">
            {displayValue}
          </span>
          {rightSlot}
        </div>
      </div>

      <input
        id={inputId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        className={cn('nb-slider border-2 border-border', accentClass)}
      />

      {hint ? (
        <p className="text-[11px] leading-tight font-medium text-foreground/70">{hint}</p>
      ) : null}
    </div>
  );
}
