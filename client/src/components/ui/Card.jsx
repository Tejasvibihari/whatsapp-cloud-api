import { cn } from '@/utils/cn';

/**
 * Surface container.
 * @param {ReactNode} title        optional header title
 * @param {ReactNode} description  optional header subtitle
 * @param {ReactNode} actions      optional header right side
 * @param {boolean} flush          no body padding (for tables and lists)
 * @param {ElementType} as
 */
export function Card({ title, description, actions, flush = false, as: Comp = 'section', className, bodyClassName, children, ...props }) {
  const hasHeader = title || actions;
  return (
    <Comp className={cn('rounded-card border border-line bg-surface shadow-hairline', className)} {...props}>
      {hasHeader && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-medium text-ink">{title}</h2>}
            {description && <p className="mt-0.5 text-[13px] text-ink-3">{description}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn(!flush && 'p-5', bodyClassName)}>{children}</div>
    </Comp>
  );
}
