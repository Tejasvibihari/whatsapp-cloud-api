import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Alert, Button, Card, SkeletonText } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { CONNECTION_STATUS } from '@/constants/status';
import { ROUTES } from '@/constants/routes';
import { useAccess } from '@/hooks/useAccess';
import { useAsync } from '@/hooks/useAsync';
import { accountService } from '@/services/accountService';
import { formatRelative } from '@/utils/format';
import { PhoneNumberList } from './PhoneNumberList';

/** Read-only health of the WhatsApp Cloud API connection. Visible to both roles. */
export function ConnectionPanel() {
  const { can } = useAccess();
  const { data, loading, error, reload } = useAsync(() => accountService.getConnection(), []);

  if (error) return <ErrorState error={error} onRetry={reload} what="connection status" />;
  if (loading) return <Card><SkeletonText lines={6} label="Loading connection status" /></Card>;

  const degraded = data.phoneNumbers.filter((n) => n.status !== 'connected');

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      {degraded.length > 0 && (
        <Alert variant="warning" title={`${degraded.map((n) => n.displayNumber).join(', ')} has reduced quality`}>
          Meta lowered the quality rating after recent blocks or reports. If it drops to low, the daily sending limit is reduced.
        </Alert>
      )}

      <Card title="Phone numbers" description={`${data.businessAccount.businessName} · WhatsApp Business Account ${data.businessAccount.wabaId}`}>
        <PhoneNumberList numbers={data.phoneNumbers} />
      </Card>

      <Card
        title="Cloud API"
        actions={
          can('connection.manage') && (
            <Button as={Link} to={ROUTES.API_CREDENTIALS} variant="ghost" size="sm">
              Manage credentials
              <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </Button>
          )
        }
      >
        <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs text-ink-3">Webhook</dt>
            <dd className="mt-1"><StatusBadge map={CONNECTION_STATUS} status={data.webhook.status} /></dd>
          </div>
          <div>
            <dt className="text-xs text-ink-3">Last event received</dt>
            <dd className="mt-1 text-ink">{formatRelative(data.webhook.lastEventAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-3">Graph API version</dt>
            <dd className="mt-1 font-mono text-ink">{data.apiVersion}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-3">Business verification</dt>
            <dd className="mt-1 text-ink capitalize">{data.businessAccount.verification}</dd>
          </div>
        </dl>
        {!can('connection.manage') && <p className="mt-4 text-xs text-ink-3">Only super admins can change tokens, webhooks and numbers.</p>}
      </Card>
    </div>
  );
}
