import { DeliveryTicks } from '@/components/common/DeliveryTicks';
import { Skeleton } from '@/components/ui';
import { cn } from '@/utils/cn';
import { formatChange, formatNumber, formatPercent } from '@/utils/format';

const CARDS = [
  { key: 'sent', label: 'Sent', rate: null },
  { key: 'delivered', label: 'Delivered', rate: (c) => `${formatPercent(c.delivered, c.sent)} of sent` },
  { key: 'read', label: 'Read', rate: (c) => `${formatPercent(c.read, c.delivered)} of delivered` },
  { key: 'failed', label: 'Failed', rate: (c) => `${formatPercent(c.failed, c.sent)} of sent`, lowerIsBetter: true },
];

function StatCard({ card, summary }) {
  const value = summary.current[card.key];
  const change = formatChange(value, summary.previous[card.key]);
  const good = card.lowerIsBetter ? change.sign < 0 : change.sign > 0;
  const tone = change.sign === 0 ? 'text-ink-3' : good ? 'text-accent-ink' : 'text-danger-ink';

  return (
    <div className="flex flex-col rounded-card border border-line bg-surface p-5 shadow-hairline">
      <p className="flex items-center gap-2 text-[13px] text-ink-2">
        <DeliveryTicks status={card.key} withLabel={false} />
        {card.label}
      </p>
      <p className="mt-3 text-[28px] leading-none font-medium text-ink tabular">{formatNumber(value)}</p>
      <p className="mt-3 flex flex-wrap gap-x-2 text-xs">
        <span className={cn('font-mono tabular', tone)}>{change.label}</span>
        <span className="text-ink-3">{summary.compareLabel}</span>
      </p>
      {card.rate && <p className="mt-1 text-xs text-ink-3">{card.rate(summary.current)}</p>}
    </div>
  );
}

export function StatCards({ summary, loading }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {loading
        ? CARDS.map((c) => (
            <div key={c.key} className="rounded-card border border-line bg-surface p-5">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="mt-4 h-7 w-28" />
              <Skeleton className="mt-4 h-3 w-36" />
            </div>
          ))
        : CARDS.map((c) => <StatCard key={c.key} card={c} summary={summary} />)}
    </div>
  );
}
