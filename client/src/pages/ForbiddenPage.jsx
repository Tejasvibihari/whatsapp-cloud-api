import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button, EmptyState } from '@/components/ui';
import { ROLE_LABELS } from '@/config/navigation';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/hooks/useAuth';

/** 403. `embedded` renders inside the app shell (used by RoleRoute). */
export default function ForbiddenPage({ embedded = false }) {
  const { user } = useAuth();
  const role = ROLE_LABELS[user?.role] ?? 'your role';

  const content = (
    <EmptyState
      icon={ShieldAlert}
      title="You don’t have access to this page"
      description={`This area is limited to super admins. You’re signed in as ${user?.name ?? 'a user'} (${role}). Ask a super admin if you need access.`}
      action={
        <Button as={Link} to={ROUTES.DASHBOARD} variant="secondary">
          Go to dashboard
        </Button>
      }
    />
  );

  return (
    <div className={embedded ? 'py-12' : 'flex min-h-dvh flex-col items-center justify-center bg-canvas'}>
      <p className="mb-2 text-center font-mono text-xs text-ink-3">Error 403</p>
      {content}
    </div>
  );
}
