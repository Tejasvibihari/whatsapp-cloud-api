import { cn } from '@/utils/cn';

const SIZES = { sm: 'size-3.5 border-[1.5px]', md: 'size-5 border-2', lg: 'size-8 border-2' };

/**
 * @param {'sm'|'md'|'lg'} size
 * @param {'inline'|'fullPage'} variant  fullPage centers in the viewport with a visible label
 * @param {string} label  announced to screen readers (and shown for fullPage)
 */
export function Spinner({ size = 'md', variant = 'inline', label = 'Loading', className }) {
  const ring = (
    <span
      aria-hidden="true"
      className={cn(
        'inline-block shrink-0 animate-spin rounded-full border-current border-r-transparent',
        SIZES[size],
        className,
      )}
    />
  );

  if (variant === 'fullPage') {
    return (
      <div role="status" className="flex min-h-dvh flex-col items-center justify-center gap-3 text-ink-3">
        {ring}
        <span className="text-sm">{label}</span>
      </div>
    );
  }

  return (
    <span role="status" className="inline-flex items-center">
      {ring}
      <span className="sr-only">{label}</span>
    </span>
  );
}
