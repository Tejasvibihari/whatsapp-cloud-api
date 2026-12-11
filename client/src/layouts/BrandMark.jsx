import { PRODUCT_NAME } from '@/config/app';
import { cn } from '@/utils/cn';

/** Product mark: the double tick in a solid tile, plus the wordmark. */
export function BrandMark({ compact = false, className }) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <svg viewBox="0 0 32 32" aria-hidden="true" className="size-7 shrink-0">
        <rect width="32" height="32" rx="8" fill="var(--color-accent)" />
        <path
          d="M8 16.5l4 4 8-9M14 20.5l1.2 1.2 8-9"
          fill="none"
          stroke="#fff"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className={cn('text-base font-semibold text-ink', compact && 'sr-only')}>{PRODUCT_NAME}</span>
    </span>
  );
}
