import { forwardRef } from 'react';
import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export type BadgeVariant = 'main' | 'neutral' | 'green' | 'red' | 'blue' | 'violet';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  main: 'bg-main text-main-foreground',
  neutral: 'bg-secondary-background text-foreground',
  green: 'bg-accent-green text-foreground',
  red: 'bg-accent-red text-foreground',
  blue: 'bg-accent-blue text-foreground',
  violet: 'bg-accent-violet text-foreground',
};

/**
 * Neobrutalism 徽章：用于 KPI 状态灯与剧本标签。
 */
export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(function Badge(
  { className, variant = 'neutral', ...props },
  ref,
) {
  return (
    <span
      ref={ref}
      className={cn(
        'inline-flex items-center gap-1 border-2 border-border rounded-base px-2 py-0.5 text-[11px] leading-none font-bold whitespace-nowrap shadow-shadow',
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    />
  );
});
