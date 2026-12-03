import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export type ButtonVariant =
  | 'default'
  | 'neutral'
  | 'danger'
  | 'success'
  | 'blue'
  | 'noShadow';

export type ButtonSize = 'sm' | 'md' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** 选中态：保持机械按下后的位移与零阴影。 */
  active?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  default: 'bg-main text-main-foreground',
  neutral: 'bg-secondary-background text-foreground',
  danger: 'bg-accent-red text-foreground',
  success: 'bg-accent-green text-foreground',
  blue: 'bg-accent-blue text-foreground',
  noShadow: 'bg-secondary-background text-foreground shadow-none',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-2.5 text-xs',
  md: 'h-10 px-4 text-sm',
  icon: 'h-9 w-9 p-0',
};

/**
 * Neobrutalism 按钮：粗黑边框 + 硬偏移阴影 + 悬停/按压时位移吃掉阴影。
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant = 'default',
    size = 'md',
    active = false,
    type = 'button',
    ...props
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      data-active={active ? 'true' : undefined}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 border-2 border-border rounded-base font-bold transition-all duration-100 select-none',
        'hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#000]',
        'active:translate-x-boxShadowX active:translate-y-boxShadowY active:shadow-none',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        'disabled:pointer-events-none disabled:opacity-50',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        !active && variant !== 'noShadow' && 'shadow-shadow',
        active && 'translate-x-[2px] translate-y-[2px] shadow-none',
        className,
      )}
      {...props}
    />
  );
});
