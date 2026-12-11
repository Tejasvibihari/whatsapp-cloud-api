import { Link } from 'react-router-dom';
import { MapPinOff } from 'lucide-react';
import { Button, EmptyState } from '@/components/ui';
import { ROUTES } from '@/constants/routes';

export default function NotFoundPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-canvas">
      <p className="mb-2 font-mono text-xs text-ink-3">Error 404</p>
      <EmptyState
        icon={MapPinOff}
        title="This page doesn’t exist"
        description="The link may be old, or the page was moved. Check the address or start from the dashboard."
        action={
          <Button as={Link} to={ROUTES.DASHBOARD} variant="secondary">
            Go to dashboard
          </Button>
        }
      />
    </main>
  );
}
