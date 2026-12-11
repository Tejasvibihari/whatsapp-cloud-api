import { Badge } from '@/components/ui';
import { StatusBadge } from '@/components/common/StatusBadge';
import { CONNECTION_STATUS } from '@/constants/status';

const QUALITY = {
  high: { label: 'High', tone: 'accent' },
  medium: { label: 'Medium', tone: 'warning' },
  low: { label: 'Low', tone: 'danger' },
  unknown: { label: 'Not rated yet', tone: 'neutral' },
};
const TIERS = { TIER_50: '50', TIER_250: '250', TIER_1K: '1,000', TIER_2K: '2,000', TIER_10K: '10,000', TIER_100K: '1,00,000', TIER_UNLIMITED: 'Unlimited' };

function Stat({ label, children }) {
  return (
    <div className="flex flex-col gap-1 sm:items-end">
      <dt className="text-xs text-ink-3">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Registered WhatsApp numbers with health. Shared by Settings and API credentials. */
export function PhoneNumberList({ numbers, showIds = false }) {
  return (
    <ul className="divide-y divide-line">
      {numbers.map((n) => (
        <li key={n.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm text-ink tabular">{n.displayNumber}</span>
              {n.isDefault && <Badge tone="outline">Sends from this dashboard</Badge>}
            </p>
            <p className="mt-0.5 text-[13px] text-ink-2">{n.displayName}</p>
            {showIds && <p className="mt-1 font-mono text-xs text-ink-3">Phone number ID {n.phoneNumberId}</p>}
          </div>
          <dl className="grid grid-cols-3 gap-6">
            <Stat label="Status"><StatusBadge map={CONNECTION_STATUS} status={n.status} /></Stat>
            <Stat label="Quality"><Badge tone={(QUALITY[n.qualityRating] || QUALITY.unknown).tone}>{(QUALITY[n.qualityRating] || QUALITY.unknown).label}</Badge></Stat>
            <Stat label="Daily limit"><span className="font-mono text-[13px] text-ink tabular">{TIERS[n.messagingTier] || (n.messagingTier ? n.messagingTier.replace('TIER_', '') : '—')}</span></Stat>
          </dl>
        </li>
      ))}
    </ul>
  );
}
