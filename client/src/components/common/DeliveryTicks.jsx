import { Check, CheckCheck, CircleAlert, Clock3 } from 'lucide-react';
import { cn } from '@/utils/cn';

/**
 * WhatsApp delivery receipts: the product's one recurring status glyph.
 * Used for message bubbles, stat labels and the chart legend, nowhere else.
 */
export const MESSAGE_STATES = {
  queued: { icon: Clock3, label: 'Queued', color: 'text-ink-3' },
  sent: { icon: Check, label: 'Sent', color: 'text-ink-3' },
  delivered: { icon: CheckCheck, label: 'Delivered', color: 'text-ink-3' },
  read: { icon: CheckCheck, label: 'Read', color: 'text-accent' },
  failed: { icon: CircleAlert, label: 'Failed', color: 'text-danger' },
};

export function DeliveryTicks({ status, size = 'sm', withLabel = false, className }) {
  const s = MESSAGE_STATES[status] ?? MESSAGE_STATES.sent;
  const Icon = s.icon;
  return (
    <span className={cn('inline-flex items-center gap-1.5', className)}>
      <Icon
        aria-hidden={withLabel || undefined}
        aria-label={withLabel ? undefined : s.label}
        role={withLabel ? undefined : 'img'}
        strokeWidth={2}
        className={cn(size === 'sm' ? 'size-3.5' : 'size-4', s.color)}
      />
      {withLabel && <span>{s.label}</span>}
    </span>
  );
}
