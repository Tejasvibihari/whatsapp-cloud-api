import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Building2,
  Check,
  Copy,
  KeyRound,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  Webhook,
} from 'lucide-react';
import { Alert, Badge, Button, Card, Checkbox, ConfirmDialog, Dropdown, EmptyState, Input, Modal, Select, SkeletonText, useToast } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { useAccounts } from '@/hooks/useAccounts';
import { useAsync } from '@/hooks/useAsync';
import { PURPOSES, metaAccountService, numberLabel, webhookUrl } from '@/services/accountService';
import { cn } from '@/utils/cn';
import { formatRelative } from '@/utils/format';

const ID_PATTERN = /^\d{5,25}$/;
const VERSIONS = ['v22.0', 'v21.0', 'v20.0', 'v19.0'];
const PURPOSE_OPTIONS = Object.entries(PURPOSES).map(([value, p]) => ({ value, label: p.label }));
const QUALITY = { GREEN: ['High', 'accent'], YELLOW: ['Medium', 'warning'], RED: ['Low', 'danger'] };
const STATUS = { CONNECTED: 'Connected', PENDING: 'Pending', DISCONNECTED: 'Disconnected', FLAGGED: 'Flagged', RESTRICTED: 'Restricted', BANNED: 'Banned', MIGRATED: 'Migrated', UNVERIFIED: 'Unverified' };

const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join('');

function useCopy() {
  const toast = useToast();
  return async (text, what) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${what} copied`);
    } catch {
      toast.error('Couldn’t copy', { description: 'Select the text and copy it yourself.' });
    }
  };
}

/* ------------------------------------------------------------ connect form */

/** Connect (or edit) a Meta account: App ID, Messaging Account ID, one access token. */
function MetaAccountModal({ meta, onClose, onSaved }) {
  const toast = useToast();
  const editing = Boolean(meta);
  const [form, setForm] = useState({
    appId: meta?.appId ?? '',
    wabaId: meta?.wabaId ?? '',
    accessToken: '',
    name: meta?.name ?? '',
    graphApiVersion: meta?.graphApiVersion ?? 'v21.0',
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!ID_PATTERN.test(form.appId.trim())) found.appId = 'Enter the numeric App ID (Meta for Developers → your app → App settings)';
    if (!ID_PATTERN.test(form.wabaId.trim())) found.wabaId = 'Enter the numeric Messaging Account ID';
    if (!editing && !form.accessToken.trim()) found.accessToken = 'Paste the access token';
    if (/\s/.test(form.accessToken.trim())) found.accessToken = 'The token cannot contain spaces';
    setErrors(found);
    if (Object.keys(found).length) return;

    const body = {
      appId: form.appId.trim(),
      wabaId: form.wabaId.trim(),
      name: form.name.trim(),
      graphApiVersion: form.graphApiVersion,
      ...(form.accessToken.trim() && { accessToken: form.accessToken.trim() }),
    };
    setSaving(true);
    try {
      const saved = editing ? await metaAccountService.update(meta.id, body) : await metaAccountService.connect({ ...body, webhookVerifyToken: randomToken() });
      toast.success(editing ? 'Meta account saved' : `${saved.name} connected`, {
        description: editing ? undefined : `${saved.numbers.length} phone number${saved.numbers.length === 1 ? '' : 's'} found. Set up its webhook next.`,
      });
      onSaved(saved, { created: !editing });
    } catch (err) {
      toast.error(editing ? 'Not saved' : 'Couldn’t connect', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const step = (n) => (
    <span className="mr-2 inline-flex size-5 items-center justify-center rounded-full bg-accent-soft font-mono text-[11px] text-accent-ink">{n}</span>
  );

  return (
    <Modal open onClose={onClose} size="lg" dismissible={!saving}>
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-col">
        <Modal.Header
          title={editing ? `Edit ${meta.name}` : 'Connect a Meta account'}
          description="One Meta app and Messaging Account, with one access token for all its phone numbers. The numbers are read from Meta automatically."
        />
        <Modal.Body className="flex flex-col gap-4">
          <Input
            label={<>{step(1)}Meta App ID</>}
            value={form.appId}
            onChange={set('appId')}
            error={errors.appId}
            hint="Meta for Developers → your app → App settings → Basic"
            inputMode="numeric"
            autoComplete="off"
            data-autofocus
          />
          <Input
            label={<>{step(2)}Messaging Account ID</>}
            value={form.wabaId}
            onChange={set('wabaId')}
            error={errors.wabaId}
            hint="WhatsApp Manager → Account tools → Phone numbers (shown at the top), also called WhatsApp Business Account ID"
            inputMode="numeric"
            autoComplete="off"
            disabled={editing && meta.numbers.length > 0}
          />
          <Input
            label={<>{step(3)}Access token</>}
            type="password"
            value={form.accessToken}
            onChange={set('accessToken')}
            error={errors.accessToken}
            placeholder={meta?.hasAccessToken ? `Saved (ends in ${meta.accessTokenLast4}). Paste a new one to replace it.` : 'Permanent system-user token'}
            hint="Works for every number of this Messaging Account. Stored encrypted, never shown again."
            autoComplete="off"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Name (optional)" placeholder="Taken from Meta, e.g. Repairo Moto" value={form.name} onChange={set('name')} maxLength={80} />
            <Select label="Graph API version" options={VERSIONS.map((v) => ({ value: v, label: v }))} value={form.graphApiVersion} onChange={set('graphApiVersion')} />
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={saving}>
            {editing ? 'Save' : 'Connect and read numbers'}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}

/* ---------------------------------------------------------------- numbers */

function NumberRow({ number, viewing, onSwitch, onSaved }) {
  const toast = useToast();
  const [label, setLabel] = useState(number.name || '');
  const [saving, setSaving] = useState(false);
  const quality = QUALITY[number.qualityRating];
  const status = STATUS[number.metaStatus] || (number.metaStatus ? number.metaStatus.toLowerCase() : null);

  const save = async (patch) => {
    setSaving(true);
    try {
      await metaAccountService.updateNumber(number.id, patch);
      onSaved();
    } catch (err) {
      toast.error('Not saved', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const makeDefault = async () => {
    try {
      await metaAccountService.setDefaultNumber(number.id);
      onSaved();
    } catch (err) {
      toast.error('Not changed', { description: err.message });
    }
  };

  return (
    <li className={cn('grid gap-3 px-5 py-3.5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)_auto] lg:items-center', viewing && 'bg-accent-soft/40')}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-medium text-ink tabular">{number.displayNumber || 'Number'}</span>
          {status && <Badge tone={number.metaStatus === 'CONNECTED' ? 'accent' : 'warning'}>{status}</Badge>}
          {quality && <Badge tone={quality[1]} dot>{`Quality ${quality[0].toLowerCase()}`}</Badge>}
          {number.isDefault && <Badge tone="outline">Default</Badge>}
          {viewing && <Badge tone="info" dot>Selected</Badge>}
          {number.onMeta === false && <Badge tone="danger">Not on Meta anymore</Badge>}
        </div>
        <p className="mt-1 font-mono text-[11px] text-ink-3 tabular">
          Phone Number ID: {number.phoneNumberId}
          {number.verifiedName && <span className="font-sans"> · {number.verifiedName}</span>}
          {number.lastWebhookAt && <span className="font-sans"> · last message {formatRelative(number.lastWebhookAt)}</span>}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Input
          label={`Label for ${number.displayNumber}`}
          hideLabel
          placeholder="Label, e.g. Customer care"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          onBlur={() => label.trim() !== (number.name || '') && save({ name: label.trim() })}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          maxLength={60}
          className="min-w-0 flex-1"
          disabled={saving}
        />
        <Select
          label={`Use of ${number.displayNumber}`}
          hideLabel
          options={PURPOSE_OPTIONS}
          value={number.purpose || 'general'}
          onChange={(e) => save({ purpose: e.target.value })}
          className="w-40"
          disabled={saving}
        />
      </div>
      <div className="flex items-center justify-end gap-1.5">
        {!viewing && (
          <Button size="sm" variant="secondary" onClick={onSwitch}>
            Use
          </Button>
        )}
        {!number.isDefault && (
          <Button size="sm" variant="ghost" iconOnly icon={Star} aria-label={`Make ${number.displayNumber} the default number`} title="Make default" onClick={makeDefault} />
        )}
      </div>
    </li>
  );
}

/* ---------------------------------------------------------------- webhook */

/** This Meta account's own webhook: callback URL, verify token, app secret, subscription. */
function WebhookSection({ meta, onSaved }) {
  const toast = useToast();
  const copy = useCopy();
  const health = useAsync(() => metaAccountService.health(meta.id), [meta.id]);
  const [token, setToken] = useState(meta.webhookVerifyToken || '');
  const [secret, setSecret] = useState('');
  const [saving, setSaving] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const url = webhookUrl(meta.id);
  const isLocal = /localhost|127\.0\.0\.1/.test(url);
  const dirty = token !== (meta.webhookVerifyToken || '') || secret.trim() !== '';
  const sub = health.data?.webhook?.subscribed;

  const save = async () => {
    if (token && !/^[A-Za-z0-9_-]{8,100}$/.test(token)) {
      toast.error('Verify token not saved', { description: 'Use 8–100 letters, numbers, “-” or “_”.' });
      return;
    }
    setSaving(true);
    try {
      await metaAccountService.update(meta.id, { webhookVerifyToken: token, ...(secret.trim() && { appSecret: secret.trim() }) });
      setSecret('');
      toast.success('Webhook settings saved', { description: 'Use the same verify token in this Meta app’s webhook settings.' });
      onSaved();
    } catch (err) {
      toast.error('Not saved', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const subscribe = async () => {
    setSubscribing(true);
    try {
      health.setData(await metaAccountService.subscribe(meta.id));
      toast.success('Webhooks subscribed', { description: 'Meta now sends this account’s messages and delivery updates here.' });
    } catch (err) {
      toast.error('Not subscribed', { description: err.message });
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 border-t border-line bg-canvas/60 px-5 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <Webhook aria-hidden="true" className="size-4 text-ink-3" />
        <h4 className="text-sm font-medium text-ink">Webhook for {meta.name}</h4>
        {health.loading ? (
          <Badge tone="neutral">Checking…</Badge>
        ) : sub === true ? (
          <Badge tone="accent" dot>Subscribed{health.data.webhook.apps.length ? ` · ${health.data.webhook.apps.join(', ')}` : ''}</Badge>
        ) : sub === false ? (
          <Badge tone="warning" dot>Not subscribed</Badge>
        ) : (
          <Badge tone="neutral">Unknown</Badge>
        )}
        <span className="text-xs text-ink-3">{meta.lastWebhookAt ? `Last event ${formatRelative(meta.lastWebhookAt)}` : 'No events received yet'}</span>
        <Button size="sm" variant={sub === false ? 'primary' : 'ghost'} loading={subscribing} onClick={subscribe} className="ml-auto">
          Subscribe webhooks
        </Button>
      </div>
      {health.data?.issues?.length > 0 && <Alert variant="warning">{health.data.issues[0]}</Alert>}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">Callback URL</span>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-control border border-line bg-surface px-3 py-2 font-mono text-xs text-ink">{url}</code>
            <Button size="sm" variant="secondary" icon={Copy} onClick={() => copy(url, 'Callback URL')}>
              Copy
            </Button>
          </div>
          <p className="text-xs text-ink-3">
            {isLocal ? 'Meta can’t reach localhost: use your public HTTPS address (or a tunnel) in Meta.' : 'Paste in this Meta app → WhatsApp → Configuration → Webhook. Subscribe to the “messages” field.'}
          </p>
        </div>
        <div className="flex items-end gap-2">
          <Input label="Verify token" value={token} onChange={(e) => setToken(e.target.value)} hint="Paste the same value in Meta’s “Verify token”." className="min-w-0 flex-1" autoComplete="off" />
          <Button size="sm" variant="ghost" iconOnly icon={RefreshCw} aria-label="Generate a new verify token" title="Generate" onClick={() => setToken(randomToken())} className="mb-5" />
          <Button size="sm" variant="ghost" iconOnly icon={Copy} aria-label="Copy verify token" onClick={() => copy(token, 'Verify token')} disabled={!token} className="mb-5" />
        </div>
        <Input
          label="App secret (recommended)"
          type="password"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          placeholder={meta.hasAppSecret ? 'Saved. Paste a new one to replace it.' : 'Meta app → App settings → Basic → App secret'}
          hint="Lets the server check that webhook calls really come from this Meta app."
          autoComplete="off"
        />
        <div className="flex items-end">
          <Button variant="primary" size="sm" icon={Check} loading={saving} disabled={!dirty} onClick={save} className="mb-5">
            Save webhook settings
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ Meta account */

function MetaAccountCard({ meta, activeNumberId, onSwitchNumber, onEdit, onDelete, reload }) {
  const toast = useToast();
  const copy = useCopy();
  const [syncing, setSyncing] = useState(false);

  const sync = async () => {
    setSyncing(true);
    try {
      const res = await metaAccountService.sync(meta.id);
      toast.success('Numbers synced', {
        description: `${res.numbers.length} number${res.numbers.length === 1 ? '' : 's'} on ${res.name}.${res.conflicts?.length ? ` Skipped ${res.conflicts.join(', ')} (connected in another dashboard account).` : ''}`,
      });
      reload();
    } catch (err) {
      toast.error('Couldn’t sync numbers', { description: err.message });
    } finally {
      setSyncing(false);
    }
  };

  const makeDefault = async () => {
    try {
      await metaAccountService.setDefault(meta.id);
      toast.success(`${meta.name} is now the default Meta account`);
      reload();
    } catch (err) {
      toast.error('Not changed', { description: err.message });
    }
  };

  return (
    <Card flush>
      <header className="flex flex-wrap items-start gap-3 px-5 py-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-card bg-raised text-ink-2">
          <Building2 aria-hidden="true" className="size-5" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-medium text-ink">{meta.name}</h3>
            {meta.isDefault && <Badge tone="outline">Default</Badge>}
            {!meta.hasAccessToken && <Badge tone="warning">No access token</Badge>}
          </div>
          <dl className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-3">
            <div className="flex items-center gap-1">
              <dt>Messaging Account ID:</dt>
              <dd>
                <button type="button" onClick={() => copy(meta.wabaId, 'Messaging Account ID')} className="font-mono text-ink-2 tabular hover:text-ink">
                  {meta.wabaId}
                </button>
              </dd>
            </div>
            <div className="flex items-center gap-1">
              <dt>App ID:</dt>
              <dd className="font-mono text-ink-2 tabular">{meta.appId || '—'}</dd>
            </div>
            <div className="flex items-center gap-1">
              <dt>
                <KeyRound aria-hidden="true" className="inline size-3" /> Token:
              </dt>
              <dd className="font-mono text-ink-2">{meta.hasAccessToken ? `…${meta.accessTokenLast4}` : 'missing'}</dd>
            </div>
            <div className="flex items-center gap-1">
              <dt>API:</dt>
              <dd className="font-mono text-ink-2">{meta.graphApiVersion}</dd>
            </div>
          </dl>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" icon={RefreshCw} loading={syncing} onClick={sync}>
            Sync numbers
          </Button>
          <Dropdown
            label={`Actions for ${meta.name}`}
            items={[
              { id: 'edit', label: 'Edit App ID / token', icon: Pencil, onSelect: onEdit },
              { id: 'default', label: 'Make default', icon: Star, onSelect: makeDefault, disabled: meta.isDefault },
              { divider: true },
              { id: 'delete', label: 'Remove Meta account', icon: Trash2, tone: 'danger', onSelect: onDelete },
            ]}
            trigger={({ triggerProps }) => <Button {...triggerProps} size="sm" variant="ghost" iconOnly icon={MoreHorizontal} aria-label={`Actions for ${meta.name}`} />}
          />
        </div>
      </header>

      <div className="border-t border-line">
        <p className="px-5 pt-3 pb-1 text-xs font-medium text-ink-2">
          Phone numbers <span className="font-normal text-ink-3">· give each a label so you can tell them apart in the top bar</span>
        </p>
        {meta.numbers.length === 0 ? (
          <p className="px-5 pb-4 text-[13px] text-ink-3">No numbers yet. Click “Sync numbers”.</p>
        ) : (
          <ul className="divide-y divide-line">
            {meta.numbers.map((n) => (
              <NumberRow key={`${n.id}:${n.name}:${n.purpose}`} number={n} viewing={n.id === activeNumberId} onSwitch={() => onSwitchNumber(n.id)} onSaved={reload} />
            ))}
          </ul>
        )}
      </div>

      <WebhookSection key={`${meta.id}:${meta.webhookVerifyToken}:${meta.hasAppSecret}`} meta={meta} onSaved={reload} />
    </Card>
  );
}

/* ------------------------------------------------------------------ page */

/**
 * Settings → WhatsApp accounts: every Meta account (App ID + Messaging
 * Account + token), its phone numbers, and its own webhook.
 */
export function AccountsManager() {
  const toast = useToast();
  const { metas, activeNumberId, switchNumber, switchMeta, reload, loaded, error } = useAccounts();
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState(null); // meta | 'new' | null
  const [deleting, setDeleting] = useState(null);
  const [purge, setPurge] = useState(false);
  const [busy, setBusy] = useState(false);

  // The top bar's "Connect Meta account" links here with ?add=1.
  useEffect(() => {
    if (params.get('add') === '1') {
      setEditing('new');
      const next = new URLSearchParams(params);
      next.delete('add');
      setParams(next, { replace: true });
    }
  }, [params, setParams]);

  const onSaved = async (saved, { created }) => {
    setEditing(null);
    await reload();
    if (created) switchMeta(saved.id);
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await metaAccountService.remove(deleting.id, { purge });
      toast.success(`${deleting.name} removed`, {
        description: purge ? 'Its chats, flows and broadcasts were deleted.' : 'Its flows were paused. History is kept in case you connect it again.',
      });
      setDeleting(null);
      setPurge(false);
      await reload();
    } catch (err) {
      toast.error('Not removed', { description: err.message });
    } finally {
      setBusy(false);
    }
  };

  const addButton = (
    <Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>
      Connect Meta account
    </Button>
  );

  if (error) return <ErrorState error={error} onRetry={reload} what="Meta accounts" />;
  if (!loaded) return <Card><SkeletonText lines={5} label="Loading Meta accounts" /></Card>;

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="text-sm font-medium text-ink">Meta accounts & phone numbers</h2>
          <p className="mt-0.5 text-[13px] text-ink-3">
            Connect each Meta account once (App ID, Messaging Account ID, access token). Its numbers are read from Meta, and each account has its own webhook. Switch account and number any time from the top bar.
          </p>
        </div>
        {metas.length > 0 && addButton}
      </div>

      {metas.length === 0 ? (
        <Card>
          <EmptyState
            icon={Building2}
            title="No Meta account connected"
            description="You need the Meta App ID, the Messaging Account ID and a permanent access token from Meta for Developers."
            action={addButton}
            className="py-10"
          />
        </Card>
      ) : (
        metas.map((m) => (
          <MetaAccountCard
            key={m.id}
            meta={m}
            activeNumberId={activeNumberId}
            onSwitchNumber={switchNumber}
            onEdit={() => setEditing(m)}
            onDelete={() => setDeleting(m)}
            reload={reload}
          />
        ))
      )}

      {editing && <MetaAccountModal meta={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={onSaved} />}
      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Remove ${deleting?.name ?? 'this Meta account'}?`}
        description={deleting && `Its ${deleting.numbers.length} number${deleting.numbers.length === 1 ? '' : 's'} (${deleting.numbers.map(numberLabel).join(', ')}) stop sending and receiving here. Its flows are paused.`}
        confirmLabel="Remove Meta account"
        loading={busy}
        onConfirm={confirmDelete}
        onCancel={() => {
          setDeleting(null);
          setPurge(false);
        }}
      >
        <Checkbox
          label="Also delete its chats, flows and broadcasts"
          description="Can’t be undone. Leave unticked to keep the history in case you connect it again."
          checked={purge}
          onChange={(e) => setPurge(e.target.checked)}
        />
      </ConfirmDialog>
    </div>
  );
}
