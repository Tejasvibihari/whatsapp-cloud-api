import { Badge } from '@/components/ui';

/**
 * Renders a status from one of the maps in constants/status.js.
 * <StatusBadge map={TEMPLATE_STATUS} status="pending" />
 */
export function StatusBadge({ map, status, dot = true }) {
  const entry = map[status] ?? { label: status, tone: 'neutral' };
  return (
    <Badge tone={entry.tone} dot={dot}>
      {entry.label}
    </Badge>
  );
}
