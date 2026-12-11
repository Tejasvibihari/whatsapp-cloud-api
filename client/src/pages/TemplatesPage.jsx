import { useMemo, useState } from 'react';
import { FileText, RefreshCw } from 'lucide-react';
import { Button, Card, DataTable, EmptyState, PageHeader, Select, Tabs, useToast } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { SearchInput } from '@/components/common/SearchInput';
import { StatusBadge } from '@/components/common/StatusBadge';
import { TEMPLATE_CATEGORIES, TEMPLATE_STATUS } from '@/constants/status';
import { useAsync } from '@/hooks/useAsync';
import { templateService } from '@/services/templateService';
import { formatRelative } from '@/utils/format';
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
  { key: 'updatedAt', header: 'Updated', sortable: true, hideBelow: 'md', sortValue: (t) => new Date(t.updatedAt).getTime(), render: (t) => <span className="text-[13px] text-ink-2">{formatRelative(t.updatedAt)}</span> },
];

export default function TemplatesPage() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => templateService.list(), []);
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(null);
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
      toast.success('Templates synced', { description: 'Approval statuses match Meta' });
    } catch (err) {
      toast.error('Sync failed', { description: err.message });
    } finally {
      setSyncing(false);
    }
  };

  const filtered = query || category || status !== 'all';

  return (
    <>
      <PageHeader
        description="Message templates registered on your WhatsApp Business Account. Create and edit them in Meta WhatsApp Manager, then sync here."
        actions={<Button icon={RefreshCw} onClick={sync} loading={syncing}>Sync with Meta</Button>}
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
            initialSort={{ key: 'updatedAt', dir: 'desc' }}
            onRowClick={setOpen}
            emptyState={
              <EmptyState
                icon={FileText}
                title={filtered ? 'No templates match' : 'No templates on this account'}
                description={filtered ? 'Clear the filters or try another search.' : 'Create a template in Meta WhatsApp Manager, then sync.'}
              />
            }
          />
        </Card>
      )}
      <TemplateDetailModal template={open} onClose={() => setOpen(null)} />
    </>
  );
}
