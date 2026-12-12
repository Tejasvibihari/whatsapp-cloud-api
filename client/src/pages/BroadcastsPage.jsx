import { useEffect, useMemo, useState } from 'react';
import { CalendarX, Megaphone, MoreHorizontal, Plus, Send, Trash2 } from 'lucide-react';
import { Button, Card, ConfirmDialog, DataTable, Dropdown, EmptyState, PageHeader, Tabs, useToast } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { SearchInput } from '@/components/common/SearchInput';
import { CAMPAIGN_STATUS } from '@/constants/status';
import { useAccess } from '@/hooks/useAccess';
import { useAsync } from '@/hooks/useAsync';
import { campaignService } from '@/services/campaignService';
import { formatNumber } from '@/utils/format';
import { campaignColumns as col } from '@/features/broadcast/campaignColumns';
import { useAccounts } from '@/hooks/useAccounts';
import { CreateCampaignModal } from '@/features/broadcast/CreateCampaignModal';

const FILTERS = ['all', 'scheduled', 'sending', 'completed', 'draft', 'failed'];

export default function BroadcastsPage() {
  const { activeMeta } = useAccounts();
  const toast = useToast();
  const { can } = useAccess();
  const { data, loading, error, reload, setData } = useAsync(() => campaignService.list(), []);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [cancelling, setCancelling] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  // Delivery numbers change as WhatsApp reports back: refresh quietly while anything is sending.
  const live = (data ?? []).some((c) => c.status === 'sending' || c.status === 'scheduled');
  useEffect(() => {
    if (!live) return undefined;
    const t = setInterval(() => {
      campaignService.list().then(setData).catch(() => {});
    }, 10000);
    return () => clearInterval(t);
  }, [live, setData]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter(
      (c) => (filter === 'all' || c.status === filter) && (!q || c.name.toLowerCase().includes(q) || (c.templateName || '').includes(q)),
    );
  }, [data, filter, query]);

  const tabs = FILTERS.map((id) => ({
    id,
    label: id === 'all' ? 'All' : CAMPAIGN_STATUS[id].label,
    count: data ? (id === 'all' ? data.length : data.filter((c) => c.status === id).length) : undefined,
  }));

  const confirmCancel = async () => {
    setBusy(true);
    try {
      const updated = await campaignService.cancel(cancelling.id);
      setData((list) => list.map((c) => (c.id === updated.id ? updated : c)));
      toast.success('Schedule cancelled', { description: `${updated.name} moved back to drafts` });
      setCancelling(null);
    } catch (err) {
      toast.error('Could not cancel', { description: err.message });
    } finally {
      setBusy(false);
    }
  };

  const sendDraft = async (c) => {
    try {
      const updated = await campaignService.send(c.id);
      setData((list) => list.map((x) => (x.id === updated.id ? updated : x)));
      if (updated.status === 'failed') toast.error('Broadcast didn’t start', { description: updated.failureReason });
      else toast.success('Broadcast is sending', { description: `${updated.name} · ${formatNumber(updated.recipients)} recipients` });
    } catch (err) {
      toast.error('Not sent', { description: err.message });
    }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await campaignService.remove(deleting.id);
      setData((list) => list.filter((c) => c.id !== deleting.id));
      toast.success('Broadcast deleted');
      setDeleting(null);
    } catch (err) {
      toast.error('Not deleted', { description: err.message });
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    col.name,
    {
      key: 'fromAccountId',
      header: 'From',
      hideBelow: 'md',
      render: (c) => {
        const n = activeMeta?.numbers.find((x) => x.id === c.fromAccountId);
        return (
          <span className="flex flex-col leading-tight">
            <span className="font-mono text-[13px] text-ink-2 tabular">{n?.displayNumber || '—'}</span>
            {n?.name && <span className="text-[11px] text-ink-3">{n.name}</span>}
          </span>
        );
      },
    },
    col.status, col.recipients, col.delivered, col.read, col.scheduledAt,
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      render: (c) => (
        <Dropdown
          label={`Actions for ${c.name}`}
          items={[
            { id: 'send', label: 'Send now', icon: Send, disabled: c.status !== 'draft', onSelect: () => sendDraft(c) },
            { id: 'cancel', label: 'Cancel schedule', icon: CalendarX, disabled: c.status !== 'scheduled', onSelect: () => setCancelling(c) },
            { divider: true },
            { id: 'delete', label: 'Delete', icon: Trash2, tone: 'danger', disabled: c.status === 'sending', onSelect: () => setDeleting(c) },
          ]}
          trigger={({ triggerProps }) => <Button {...triggerProps} variant="ghost" size="sm" iconOnly icon={MoreHorizontal} aria-label={`Actions for ${c.name}`} />}
        />
      ),
    },
  ];

  const newButton = can('campaigns.create') && (
    <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>
      New broadcast
    </Button>
  );

  return (
    <>
      <PageHeader
        description={`Broadcasts of ${activeMeta?.name ?? 'this Meta account'}, from any of its numbers. Send an approved template to customers or inbox contacts who opted in.`}
        actions={newButton}
      />
      {error ? (
        <ErrorState error={error} onRetry={reload} what="campaigns" />
      ) : (
        <Card flush>
          <div className="flex flex-col gap-3 px-4 pt-2 sm:flex-row sm:items-end sm:justify-between">
            <Tabs items={tabs} value={filter} onChange={setFilter} label="Filter by status" className="min-w-0" />
            <SearchInput label="Search campaigns" placeholder="Campaign or template" value={query} onChange={(e) => setQuery(e.target.value)} className="pb-2" />
          </div>
          <DataTable
            caption="Broadcast campaigns"
            columns={columns}
            data={rows}
            loading={loading}
            initialSort={{ key: 'scheduledAt', dir: 'desc' }}
            emptyState={
              <EmptyState
                icon={Megaphone}
                title={query || filter !== 'all' ? 'No campaigns match' : 'No broadcasts yet'}
                description={query || filter !== 'all' ? 'Try another status or search term.' : 'Send an approved template to customers from your company database or to people in your inbox.'}
                action={!query && filter === 'all' && newButton}
              />
            }
          />
        </Card>
      )}

      {creating && <CreateCampaignModal onClose={() => setCreating(false)} onCreated={(c) => setData((list) => [c, ...(list ?? [])])} />}
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this broadcast?"
        description={deleting && `${deleting.name} is removed from this list. Messages already sent stay in your customers’ chats.`}
        confirmLabel="Delete broadcast"
        loading={busy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
      <ConfirmDialog
        open={Boolean(cancelling)}
        title="Cancel this scheduled broadcast?"
        description={cancelling && `${cancelling.name} won’t be sent. It moves back to drafts so you can reschedule it later.`}
        confirmLabel="Cancel schedule"
        cancelLabel="Keep scheduled"
        loading={busy}
        onConfirm={confirmCancel}
        onCancel={() => setCancelling(null)}
      />
    </>
  );
}
