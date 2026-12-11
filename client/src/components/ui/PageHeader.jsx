import { cn } from '@/utils/cn';

/**
 * Top of a page's content. The app header already shows the route title as the h1,
 * so `title` here is optional (use it for sub-views like a single flow).
 * @param {ReactNode} title        rendered as h2
 * @param {ReactNode} description
 * @param {ReactNode} meta         small line under the description (badges, timestamps)
 * @param {ReactNode} actions      right-aligned buttons
 */
export function PageHeader({ title, description, meta, actions, className }) {
  return (
    <div className={cn('mb-6 flex flex-wrap items-end justify-between gap-4', className)}>
      <div className="min-w-0">
        {title && <h2 className="text-xl leading-7 font-medium text-ink">{title}</h2>}
        {description && <p className={cn('max-w-2xl text-sm text-ink-2', title && 'mt-1')}>{description}</p>}
        {meta && <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-3">{meta}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
