import { useState } from 'react';
import { Copy, RefreshCw, Webhook } from 'lucide-react';
import { Alert, Badge, Button, Card, Input, SkeletonText, useToast } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { useAsync } from '@/hooks/useAsync';
import { connectionService } from '@/services/connectionService';
import { whatsappService } from '@/services/whatsappService';
import { formatDateTime, formatRelative } from '@/utils/format';
import { PhoneNumberList } from './PhoneNumberList';

const VERIFICATION = { verified: 'Verified', not_verified: 'Not verified', pending: 'Pending', rejected: 'Rejected', unknown: 'Unknown' };
const REVIEW = { approved: 'Approved', pending: 'In review', rejected: 'Rejected' };

/** Live health of the WhatsApp connection, read from Meta, plus the webhook setup form. */
export function ConnectionPanel() {
  const toast = useToast();
  const { data, error, reload, setData } = useAsync(() => connectionService.get({ fresh: true }), []);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    try {
      setData(await connectionService.get({ fresh: true }));
    } catch (err) {
      toast.error('Couldn’t check the connection', { description: err.message });
    } finally {
      setRefreshing(false);
    }
  };

  if (error) return <ErrorState error={error} onRetry={reload} what="connection status" />;
  if (!data) return <Card><SkeletonText lines={6} label="Checking your WhatsApp connection" /></Card>;

  const numbers = data.phoneNumbers.length ? data.phoneNumbers : data.sender ? [data.sender] : [];
  const degraded = numbers.filter((n) => n.status !== 'connected');
  const account = data.businessAccount;

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      {data.issues.length > 0 && (
        <Alert variant="warning" title="Check your WhatsApp setup">
          <ul className="list-disc pl-4">
            {data.issues.map((i) => <li key={i}>{i}</li>)}
          </ul>
        </Alert>
      )}
      {degraded.length > 0 && (
        <Alert variant="warning" title={`${degraded.map((n) => n.displayNumber).join(', ')} needs attention`}>
          A low or medium quality rating, or an unverified or restricted number, can reduce how many people you can message each day.
        </Alert>
      )}

      <Card
        title="Phone numbers"
        description={account ? `${account.name || 'WhatsApp Business Account'} · Account ID ${account.id}` : data.wabaId ? `Account ID ${data.wabaId}` : 'Add your Business Account ID to see every number on the account'}
        actions={
          <Button variant="ghost" size="sm" icon={RefreshCw} onClick={refresh} loading={refreshing}>
            Check again
          </Button>
        }
      >
        {numbers.length ? (
          <PhoneNumberList numbers={numbers} showIds />
        ) : (
          <p className="text-[13px] text-ink-3">{data.configured ? 'No numbers could be loaded. See the notes above.' : 'Save your WhatsApp credentials above to see your numbers.'}</p>
        )}
        {account && (
          <dl className="mt-5 grid gap-x-8 gap-y-4 border-t border-line pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs text-ink-3">Business verification</dt>
              <dd className="mt-1 text-ink">{VERIFICATION[account.verification] || (account.verification ? account.verification : '—')}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-3">Account review</dt>
              <dd className="mt-1 text-ink">{REVIEW[account.reviewStatus] || account.reviewStatus || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-3">Graph API version</dt>
              <dd className="mt-1 font-mono text-ink">{data.apiVersion}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-3">Checked</dt>
              <dd className="mt-1 text-ink">{formatRelative(data.checkedAt)}</dd>
            </div>
          </dl>
        )}
      </Card>

      <WebhookCard connection={data} onChange={setData} />
    </div>
  );
}

const callbackUrl = () => {
  const base = import.meta.env.VITE_API_BASE_URL || '/api';
  const absolute = /^https?:\/\//i.test(base) ? base : `${window.location.origin}${base.startsWith('/') ? '' : '/'}${base}`;
  return `${absolute.replace(/\/$/, '')}/v1/webhooks/whatsapp`;
};

const randomToken = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
};

/** Where Meta sends incoming messages and delivery receipts. */
function WebhookCard({ connection, onChange }) {
  const toast = useToast();
  const settings = useAsync(() => whatsappService.getCredentials(), []);
  const [token, setToken] = useState(null); // null = not edited
  const [saving, setSaving] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const [error, setError] = useState(null);

  const saved = settings.data?.webhookVerifyToken || '';
  const value = token ?? saved;
  const url = callbackUrl();
  const isLocal = /localhost|127\.0\.0\.1/.test(url);

  const copy = async (text, what) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${what} copied`);
    } catch {
      toast.error('Couldn’t copy', { description: 'Select the text and copy it yourself.' });
    }
  };

  const save = async () => {
    if (value && !/^[A-Za-z0-9_-]{8,100}$/.test(value)) {
      setError('Use 8–100 letters, numbers, “-” or “_”.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const updated = await whatsappService.saveWebhookToken(value);
      settings.setData(updated);
      setToken(null);
      toast.success('Verify token saved', { description: 'Paste the same token in Meta when you set the callback URL.' });
    } catch (err) {
      toast.error('Not saved', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const subscribe = async () => {
    setSubscribing(true);
    try {
      onChange(await connectionService.subscribeWebhooks());
      toast.success('Webhooks subscribed', { description: 'Meta will now send messages and delivery updates for this account.' });
    } catch (err) {
      toast.error('Not subscribed', { description: err.message });
    } finally {
      setSubscribing(false);
    }
  };

  const sub = connection.webhook.subscribed;

  return (
    <Card title="Webhook" description="Meta sends incoming messages, delivery ticks and read receipts here. Without it the inbox, chatbot flows and broadcast stats stay empty.">
      <div className="flex flex-col gap-5">
        <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-ink-3">Account subscribed</dt>
            <dd className="mt-1">
              {sub === true ? <Badge tone="accent" dot>Subscribed</Badge> : sub === false ? <Badge tone="danger" dot>Not subscribed</Badge> : <span className="text-ink-3">Unknown</span>}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-3">Last event received</dt>
            <dd className="mt-1 text-ink" title={connection.lastWebhookAt ? formatDateTime(connection.lastWebhookAt) : undefined}>
              {connection.lastWebhookAt ? formatRelative(connection.lastWebhookAt) : 'Never'}
            </dd>
          </div>
          {connection.webhook.apps.length > 0 && (
            <div>
              <dt className="text-xs text-ink-3">Subscribed apps</dt>
              <dd className="mt-1 text-ink">{connection.webhook.apps.join(', ')}</dd>
            </div>
          )}
        </dl>
        {sub === false && (
          <Alert
            variant="warning"
            title="This WhatsApp account isn’t sending webhooks to any app"
            action={<Button size="sm" icon={Webhook} onClick={subscribe} loading={subscribing}>Subscribe now</Button>}
          >
            Subscribing connects the app that owns your access token to this account.
          </Alert>
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-ink">Callback URL</span>
            <div className="flex gap-2">
              <code className="min-w-0 flex-1 truncate rounded-control border border-line bg-raised/60 px-3 py-2 font-mono text-xs text-ink">{url}</code>
              <Button variant="ghost" size="sm" iconOnly icon={Copy} aria-label="Copy callback URL" onClick={() => copy(url, 'Callback URL')} />
            </div>
            <span className="text-xs text-ink-3">
              {isLocal
                ? 'Meta can’t reach localhost. Use your public HTTPS address (your domain, or a tunnel such as ngrok) with the same path.'
                : 'Paste this in Meta → your app → WhatsApp → Configuration → Webhook.'}
            </span>
          </div>
          <div className="flex flex-col gap-2">
            <Input
              label="Verify token"
              value={value}
              onChange={(e) => setToken(e.target.value.trim())}
              error={error}
              inputClassName="font-mono"
              hint="Any secret text. Paste the same value in Meta’s “Verify token” field."
              disabled={settings.loading && !settings.data}
            />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="primary" onClick={save} loading={saving} disabled={value === saved}>Save token</Button>
              <Button size="sm" variant="ghost" onClick={() => setToken(randomToken())}>Generate</Button>
              {value && <Button size="sm" variant="ghost" icon={Copy} onClick={() => copy(value, 'Verify token')}>Copy</Button>}
            </div>
          </div>
        </div>
        <p className="text-xs text-ink-3">In Meta, also subscribe the webhook to the <span className="font-mono">messages</span> field.</p>
      </div>
    </Card>
  );
}
