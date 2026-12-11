import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { cn } from '@/utils/cn';

const VARIANTS = {
  info: { box: 'bg-info-soft border-info/20 text-info-ink', icon: Info },
  success: { box: 'bg-accent-soft border-accent/20 text-accent-ink', icon: CircleCheck },
  warning: { box: 'bg-warning-soft border-warning/25 text-warning-ink', icon: TriangleAlert },
  error: { box: 'bg-danger-soft border-danger/20 text-danger-ink', icon: CircleAlert },
};

/**
 * Inline banner.
 * @param {'info'|'success'|'warning'|'error'} variant
 * @param {ReactNode} title
 * @param {ReactNode} action     optional button on the right
 * @param {() => void} onDismiss shows a close button when given
 */
export function Alert({ variant = 'info', title, action, onDismiss, className, children }) {
  const v = VARIANTS[variant];
  const Icon = v.icon;
  return (
    <div
      role={variant === 'error' || variant === 'warning' ? 'alert' : 'status'}
      className={cn('flex items-start gap-3 rounded-control border px-3.5 py-3 text-[13px]', v.box, className)}
    >
      <Icon aria-hidden="true" strokeWidth={1.75} className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1 leading-5">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className={cn(title && 'mt-0.5', 'opacity-90')}>{children}</div>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="-m-1 rounded-tag p-1 opacity-70 transition-opacity hover:opacity-100"
        >
          <X aria-hidden="true" className="size-4" strokeWidth={1.75} />
        </button>
      )}
    </div>
  );
}
