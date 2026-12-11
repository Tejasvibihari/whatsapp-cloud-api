import { cn } from '@/utils/cn';

const TONES = {
  neutral: { box: 'bg-raised text-ink-2', dot: 'bg-ink-3' },
  accent: { box: 'bg-accent-soft text-accent-ink', dot: 'bg-accent' },
  warning: { box: 'bg-warning-soft text-warning-ink', dot: 'bg-warning' },
  danger: { box: 'bg-danger-soft text-danger-ink', dot: 'bg-danger' },
  info: { box: 'bg-info-soft text-info-ink', dot: 'bg-info' },
  outline: { box: 'bg-surface text-ink-2 ring-1 ring-inset ring-line-strong', dot: 'bg-ink-3' },
};

/**
 * Small status / tag label.
 * @param {'neutral'|'accent'|'warning'|'danger'|'info'|'outline'} tone
 * @param {boolean} dot  leading status dot
 */
export function Badge({ tone = 'neutral', dot = false, className, children }) {
  const t = TONES[tone] ?? TONES.neutral;
  return (
    <span
      className={cn(
        'inline-flex h-5 items-center gap-1.5 rounded-tag px-1.5 text-xs font-medium whitespace-nowrap',
        t.box,
        className,
      )}
    >
      {dot && <span aria-hidden="true" className={cn('size-1.5 rounded-full', t.dot)} />}
      {children}
    </span>
  );
}
