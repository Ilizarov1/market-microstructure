import { cn } from '@/lib/cn';

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  leftLabel: string;
  rightLabel: string;
  ariaLabel?: string;
  disabled?: boolean;
}

/**
 * 双态粗黑框拨片开关：左右两个高对比度档位，选中档位填充电光黄。
 */
export function Switch({
  checked,
  onCheckedChange,
  leftLabel,
  rightLabel,
  ariaLabel,
  disabled = false,
}: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'inline-flex items-stretch border-2 border-border rounded-base bg-secondary-background p-0 text-foreground shadow-shadow transition-all duration-100 select-none',
        'hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#000]',
        'active:translate-x-boxShadowX active:translate-y-boxShadowY active:shadow-none',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        'disabled:pointer-events-none disabled:opacity-50',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'px-3 py-1.5 text-xs leading-none font-bold transition-colors',
          !checked ? 'bg-main text-main-foreground' : 'text-foreground/60',
        )}
      >
        {leftLabel}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          'border-l-2 border-border px-3 py-1.5 text-xs leading-none font-bold transition-colors',
          checked ? 'bg-main text-main-foreground' : 'text-foreground/60',
        )}
      >
        {rightLabel}
      </span>
    </button>
  );
}
