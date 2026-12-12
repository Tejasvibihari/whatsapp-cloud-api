import { useMemo, useState } from 'react';
import { FileText, Plus, RefreshCw } from 'lucide-react';
import { Button, Card, DataTable, EmptyState, PageHeader, Select, Tabs, useToast } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { SearchInput } from '@/components/common/SearchInput';
import { StatusBadge } from '@/components/common/StatusBadge';
import { TEMPLATE_CATEGORIES, TEMPLATE_STATUS } from '@/constants/status';
import { useAsync } from '@/hooks/useAsync';
import { templateService } from '@/services/templateService';
import { CreateTemplateModal } from '@/features/templates/CreateTemplateModal';
import { TemplateDetailModal } from '@/features/templates/TemplateDetailModal';

const CATEGORY_OPTIONS = Object.entries(TEMPLATE_CATEGORIES).map(([value, label]) => ({ value, label }));

const columns = [
  {
    key: 'name', header: 'Template', sortable: true,
    render: (t) => (
      <div className="min-w-56 max-w-md">
        <p className="font-mono text-[13px] text-ink">{t.name}</p>
        <p className="truncate text-xs text-ink-3" lang={t.language}>{t.body}</p>
      </div>
    ),
  },
  { key: 'category', header: 'Category', sortable: true, hideBelow: 'sm', render: (t) => <span className="text-ink-2">{TEMPLATE_CATEGORIES[t.category]}</span> },
  { key: 'language', header: 'Language', hideBelow: 'md', render: (t) => <span className="font-mono text-xs text-ink-2 uppercase">{t.language}</span> },
  { key: 'status', header: 'Status', sortable: true, render: (t) => <StatusBadge map={TEMPLATE_STATUS} status={t.status} /> },
  {
    key: 'sendable', header: 'Broadcasts', hideBelow: 'md',
    render: (t) => <span className="text-[13px] text-ink-2">{t.sendable ? 'Can send' : t.chatSendable ? 'Inbox only' : t.status === 'approved' ? 'Not supported yet' : '—'}</span>,
  },
];

export default function TemplatesPage() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => templateService.list(), []);
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(null);
  const [creating, setCreating] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter(
      (t) => (status === 'all' || t.status === status) && (!category || t.category === category) && (!q || t.name.includes(q) || t.body.toLowerCase().includes(q)),
    );
  }, [data, status, category, query]);

  const tabs = ['all', 'approved', 'pending', 'rejected'].map((id) => ({
    id,
    label: id === 'all' ? 'All' : TEMPLATE_STATUS[id].label,
    count: data ? (id === 'all' ? data.length : data.filter((t) => t.status === id).length) : undefined,
  }));

  const sync = async () => {
    setSyncing(true);
    try {
      await templateService.sync();
      await reload();
      toast.success('Templates synced', { description: 'Showing the latest from your WhatsApp account' });
    } catch (err) {
      toast.error('Sync failed', { description: err.message });
    } finally {
      setSyncing(false);
    }
  };

  const filtered = query || category || status !== 'all';

  const createButton = (
    <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>
      Create template
    </Button>
  );

  return (
    <>
      <PageHeader
        description="Message templates registered on your WhatsApp Business Account. Create new templates or sync the latest status from Meta."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button icon={RefreshCw} onClick={sync} loading={syncing}>
              Sync with Meta
            </Button>
            {createButton}
          </div>
        }
      />
      {error ? (
        <ErrorState error={error} onRetry={reload} what="templates" />
      ) : (
        <Card flush>
          <div className="flex flex-col gap-3 px-4 pt-2 lg:flex-row lg:items-end lg:justify-between">
            <Tabs items={tabs} value={status} onChange={setStatus} label="Filter by approval status" />
            <div className="flex flex-col gap-2 pb-2 sm:flex-row">
              <Select label="Category" hideLabel placeholder="All categories" options={CATEGORY_OPTIONS} value={category} onChange={(e) => setCategory(e.target.value)} className="sm:w-44" />
              <SearchInput label="Search templates" placeholder="Name or text" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
          </div>
          <DataTable
            caption="Message templates"
            columns={columns}
            data={rows}
            loading={loading}
            initialSort={{ key: 'name', dir: 'asc' }}
            onRowClick={setOpen}
            emptyState={
              <EmptyState
                icon={FileText}
                title={filtered ? 'No templates match' : 'No templates on this account'}
                description={filtered ? 'Clear the filters or try another search.' : 'Create a template to submit it to Meta, or sync existing ones.'}
                action={!filtered ? createButton : undefined}
              />
            }
          />
        </Card>
      )}
      <CreateTemplateModal
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={reload}
      />
      <TemplateDetailModal template={open} onClose={() => setOpen(null)} />
    </>
  );
}
