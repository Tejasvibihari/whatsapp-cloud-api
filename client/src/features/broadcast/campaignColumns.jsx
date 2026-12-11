import { StatusBadge } from '@/components/common/StatusBadge';
import { CAMPAIGN_STATUS } from '@/constants/status';
import { formatDateTime, formatNumber, formatPercent } from '@/utils/format';

/** Column definitions shared by the dashboard's recent list and the broadcasts table. */
export const campaignColumns = {
  name: {
    key: 'name',
    header: 'Campaign',
    sortable: true,
    render: (c) => (
      <div className="min-w-48">
        <p className="font-medium text-ink">{c.name}</p>
        <p className="font-mono text-xs text-ink-3">{c.templateName}</p>
        {c.failureReason && <p className="mt-0.5 max-w-sm text-xs text-danger">{c.failureReason}</p>}
      </div>
    ),
  },
  status: { key: 'status', header: 'Status', sortable: true, render: (c) => <StatusBadge map={CAMPAIGN_STATUS} status={c.status} /> },
  recipients: {
    key: 'recipients', header: 'Recipients', sortable: true, align: 'right',
    render: (c) => <span className="font-mono tabular">{formatNumber(c.recipients)}</span>,
  },
  delivered: {
    key: 'delivered', header: 'Delivered', align: 'right', hideBelow: 'md', sortable: true,
    sortValue: (c) => (c.stats ? c.stats.delivered / c.recipients : null),
    render: (c) => <span className="font-mono text-ink-2 tabular">{c.stats ? formatPercent(c.stats.delivered, c.recipients) : '—'}</span>,
  },
  read: {
    key: 'read', header: 'Read', align: 'right', hideBelow: 'md', sortable: true,
    sortValue: (c) => (c.stats?.delivered ? c.stats.read / c.stats.delivered : null),
    render: (c) => <span className="font-mono text-ink-2 tabular">{c.stats ? formatPercent(c.stats.read, c.stats.delivered) : '—'}</span>,
  },
  scheduledAt: {
    key: 'scheduledAt', header: 'Send time', sortable: true, hideBelow: 'sm',
    sortValue: (c) => (c.scheduledAt ? new Date(c.scheduledAt).getTime() : null),
    render: (c) => <span className="font-mono text-xs whitespace-nowrap text-ink-2 tabular">{c.scheduledAt ? formatDateTime(c.scheduledAt) : 'Not scheduled'}</span>,
  },
};
