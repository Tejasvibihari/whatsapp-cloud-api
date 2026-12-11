import { cn } from '@/utils/cn';

/**
 * Shown when a list or view has nothing to display.
 * @param {Component} icon  lucide icon
 * @param {string} title
 * @param {ReactNode} description
 * @param {ReactNode} action  usually a Button
 */
export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-12 text-center', className)}>
      {Icon && (
        <span className="mb-4 flex size-10 items-center justify-center rounded-control border border-line bg-raised text-ink-3">
          <Icon aria-hidden="true" className="size-5" strokeWidth={1.5} />
        </span>
      )}
      <p className="text-sm font-medium text-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13px] text-ink-3">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
