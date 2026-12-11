import { cn } from '@/utils/cn';

/** Loading placeholder block. Size it with className, e.g. "h-4 w-32". */
export function Skeleton({ className }) {
  return <span aria-hidden="true" className={cn('block animate-loading rounded-tag bg-sunken', className)} />;
}

/** A stack of text-line skeletons with a screen-reader label. */
export function SkeletonText({ lines = 3, className, label = 'Loading' }) {
  return (
    <div role="status" className={cn('flex flex-col gap-2', className)}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn('h-3.5', i === lines - 1 ? 'w-2/3' : 'w-full')} />
      ))}
    </div>
  );
}
