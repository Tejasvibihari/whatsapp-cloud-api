import { Badge } from '@/components/ui';
import { ROLE_LABELS, ROLES } from '@/config/navigation';

export function RoleBadge({ role }) {
  return <Badge tone={role === ROLES.SUPER_ADMIN ? 'accent' : 'neutral'}>{ROLE_LABELS[role] ?? role}</Badge>;
}
