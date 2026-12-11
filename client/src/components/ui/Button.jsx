import { forwardRef } from 'react';
import { cn } from '@/utils/cn';
import { Spinner } from './Spinner';

const VARIANTS = {
  primary: 'bg-accent text-white hover:bg-accent-hover border-transparent',
  secondary: 'bg-surface text-ink border-line-strong hover:bg-raised shadow-hairline',
  ghost: 'bg-transparent text-ink-2 border-transparent hover:bg-raised hover:text-ink',
  danger: 'bg-danger text-white border-transparent hover:bg-danger-ink',
};

const SIZES = {
  sm: 'h-8 px-3 gap-1.5 text-[13px]',
  md: 'h-9 px-4 gap-2 text-sm',
  lg: 'h-11 px-5 gap-2 text-sm',
};

const ICON_SIZES = { sm: 'size-8', md: 'size-9', lg: 'size-11' };

/**
 * @param {'primary'|'secondary'|'ghost'|'danger'} variant
 * @param {'sm'|'md'|'lg'} size
 * @param {boolean} loading   shows a spinner and disables the button
 * @param {Component} icon    lucide icon rendered before the label
 * @param {boolean} iconOnly  square button; pass aria-label
 * @param {ElementType} as    render as another element, e.g. Link
 */
export const Button = forwardRef(function Button(
  {
    variant = 'secondary',
    size = 'md',
    loading = false,
    icon: Icon,
    iconOnly = false,
    as: Comp = 'button',
    className,
    children,
    disabled,
    type,
    ...props
  },
  ref,
) {
  const isButton = Comp === 'button';
  return (
    <Comp
      ref={ref}
      type={isButton ? (type ?? 'button') : undefined}
      disabled={isButton ? disabled || loading : undefined}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center rounded-control border font-medium whitespace-nowrap',
        'transition-[background-color,border-color,color,transform] duration-150 ease-out-soft active:scale-[0.98]',
        'disabled:pointer-events-none disabled:opacity-50',
        VARIANTS[variant],
        iconOnly ? ICON_SIZES[size] : SIZES[size],
        className,
      )}
      {...props}
    >
      {loading ? <Spinner size="sm" label="Working" /> : Icon && <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />}
      {!iconOnly && children}
    </Comp>
  );
});
