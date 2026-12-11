import { useMemo, useState } from 'react';
import { Megaphone, MoreHorizontal, Plus, CalendarX } from 'lucide-react';
import { Button, Card, ConfirmDialog, DataTable, Dropdown, EmptyState, PageHeader, Tabs, useToast } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { SearchInput } from '@/components/common/SearchInput';
import { CAMPAIGN_STATUS } from '@/constants/status';
import { useAccess } from '@/hooks/useAccess';
import { useAsync } from '@/hooks/useAsync';
import { campaignService } from '@/services/campaignService';
import { campaignColumns as col } from '@/features/broadcast/campaignColumns';
import { CreateCampaignModal } from '@/features/broadcast/CreateCampaignModal';

const FILTERS = ['all', 'scheduled', 'sending', 'completed', 'draft', 'failed'];

export default function BroadcastsPage() {
  const toast = useToast();
  const { can } = useAccess();
  const { data, loading, error, reload, setData } = useAsync(() => campaignService.list(), []);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [cancelling, setCancelling] = useState(null);
  const [busy, setBusy] = useState(false);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter(
      (c) => (filter === 'all' || c.status === filter) && (!q || c.name.toLowerCase().includes(q) || c.templateName.includes(q)),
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

  const columns = [
    col.name, col.status, col.recipients, col.delivered, col.read, col.scheduledAt,
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      render: (c) => (
        <Dropdown
          label={`Actions for ${c.name}`}
          items={[{ id: 'cancel', label: 'Cancel schedule', icon: CalendarX, tone: 'danger', disabled: c.status !== 'scheduled', onSelect: () => setCancelling(c) }]}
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
      <PageHeader description="Send an approved template to many contacts at once. Recipients must have opted in." actions={newButton} />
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
                description={query || filter !== 'all' ? 'Try another status or search term.' : 'Create a campaign to message a tagged audience with an approved template.'}
                action={!query && filter === 'all' && newButton}
              />
            }
          />
        </Card>
      )}

      <CreateCampaignModal open={creating} onClose={() => setCreating(false)} onCreated={(c) => setData((list) => [c, ...list])} />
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
