import { Database, RefreshCw } from 'lucide-react';
import { Alert, Badge, Button, Card, SkeletonText } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { useAsync } from '@/hooks/useAsync';
import { externalDbService } from '@/services/externalDbService';

const STATUS_BADGE = {
  connected: { label: 'Connected', tone: 'accent' },
  disconnected: { label: 'Disconnected', tone: 'danger' },
  not_configured: { label: 'Not configured', tone: 'warning' },
};

export function ExternalDbPanel() {
  const { data, loading, error, reload } = useAsync(
    () => externalDbService.getStatus(),
    []
  );

  if (error) {
    return (
      <ErrorState
        error={error}
        onRetry={reload}
        what="external database status"
      />
    );
  }

  if (loading) {
    return (
      <Card>
        <SkeletonText lines={3} label="Checking external database connection" />
      </Card>
    );
  }

  const badge = STATUS_BADGE[data.status] || STATUS_BADGE.disconnected;

  return (
    <Card
      title="External website database"
      description="Read-only connection configured in server/.env (EXTERNAL_DB_URI) for sharing data with Repairo Moto."
      actions={
        <Button variant="ghost" size="sm" icon={RefreshCw} onClick={reload}>
          Refresh
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface-2/40 px-4 py-3">
          <div className="flex items-center gap-3">
            <Database aria-hidden="true" className="size-4 text-ink-2" strokeWidth={1.75} />
            <div>
              <p className="text-sm font-medium text-ink">
                {data.dbName || 'Repairo Moto DB'}
              </p>
              <p className="text-xs text-ink-3">
                {data.configured
                  ? data.host
                    ? `Host: ${data.host}`
                    : 'Configured via server environment'
                  : 'Set EXTERNAL_DB_URI in server/.env and restart the server'}
              </p>
            </div>
          </div>
          <Badge tone={badge.tone} dot>
            {badge.label}
          </Badge>
        </div>

        {data.status === 'disconnected' && data.error && (
          <Alert variant="error" title="Database disconnected">
            {data.error}
          </Alert>
        )}
      </div>
    </Card>
  );
}
