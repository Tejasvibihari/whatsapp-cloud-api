import { useState } from 'react';
import { Contact, MoreHorizontal, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { Badge, Button, Card, Checkbox, ConfirmDialog, Dropdown, EmptyState, PageHeader, Pagination, Select, SkeletonText, useToast } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { SearchInput } from '@/components/common/SearchInput';
import { useAsync } from '@/hooks/useAsync';
import { useDebounced } from '@/hooks/useDebounced';
import { leadService } from '@/services/leadService';
import { formatDate, formatNumber } from '@/utils/format';
import { ImportLeadsModal } from '@/features/leads/ImportLeadsModal';
import { LeadFormModal } from '@/features/leads/LeadFormModal';

const PAGE_SIZE = 25;
const SOURCE_OPTIONS = [
  { value: 'import', label: 'Imported' },
  { value: 'manual', label: 'Added by hand' },
];

/** Leads saved in this platform for lead generation: imported from Excel / CSV or added by hand. */
export default function LeadsPage() {
  const toast = useToast();
  const [query, setQuery] = useState('');
  const search = useDebounced(query);
  const [filters, setFilters] = useState({ tag: '', city: '', source: '' });
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(() => new Set());
  const [editing, setEditing] = useState(null); // lead | 'new' | null
  const [importing, setImporting] = useState(false);
  const [deleting, setDeleting] = useState(null); // [ids]
  const [busy, setBusy] = useState(false);

  const facets = useAsync(() => leadService.facets(), []);
  const leads = useAsync(() => leadService.list({ search, ...filters, page: page + 1, limit: PAGE_SIZE }), [search, filters, page]);

  const setFilter = (k, v) => {
    setFilters((f) => ({ ...f, [k]: v }));
    setPage(0);
  };
  const refresh = () => {
    leads.reload();
    facets.reload();
  };

  const rows = leads.data?.items ?? [];
  const pageAll = rows.length > 0 && rows.every((l) => selected.has(l.id));
  const toggle = (id) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const togglePage = () =>
    setSelected((s) => {
      const n = new Set(s);
      for (const l of rows) {
        if (pageAll) n.delete(l.id);
        else n.add(l.id);
      }
      return n;
    });

  const confirmDelete = async () => {
    setBusy(true);
    try {
      const { deleted } = await leadService.remove(deleting);
      toast.success(`${formatNumber(deleted)} lead${deleted === 1 ? '' : 's'} deleted`);
      setSelected((s) => new Set([...s].filter((id) => !deleting.includes(id))));
      setDeleting(null);
      refresh();
    } catch (err) {
      toast.error('Not deleted', { description: err.message });
    } finally {
      setBusy(false);
    }
  };

  const filtered = Boolean(search || filters.tag || filters.city || filters.source);
  const actions = (
    <div className="flex gap-2">
      <Button icon={Upload} onClick={() => setImporting(true)}>Import Excel</Button>
      <Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>Add lead</Button>
    </div>
  );

  return (
    <>
      <PageHeader
        description="People you want to reach who aren’t registered in your app yet. Import them from Excel or add them by hand, then send them broadcasts."
        meta={facets.data && <span className="font-mono tabular">{formatNumber(facets.data.total)} leads</span>}
        actions={actions}
      />
      {leads.error ? (
        <ErrorState error={leads.error} onRetry={leads.reload} what="leads" />
      ) : (
        <Card flush>
          <div className="flex flex-col gap-2 border-b border-line p-4 lg:flex-row lg:items-end">
            <SearchInput label="Search leads" placeholder="Name, number, email or city" value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} className="lg:w-72" />
            <Select label="Tag" hideLabel placeholder="All tags" options={(facets.data?.tags ?? []).map((t) => ({ value: t, label: t }))} value={filters.tag} onChange={(e) => setFilter('tag', e.target.value)} className="lg:w-44" />
            <Select label="City" hideLabel placeholder="All cities" options={(facets.data?.cities ?? []).map((c) => ({ value: c, label: c }))} value={filters.city} onChange={(e) => setFilter('city', e.target.value)} className="lg:w-44" />
            <Select label="Source" hideLabel placeholder="Any source" options={SOURCE_OPTIONS} value={filters.source} onChange={(e) => setFilter('source', e.target.value)} className="lg:w-40" />
            {filtered && (
              <Button variant="ghost" onClick={() => { setQuery(''); setFilters({ tag: '', city: '', source: '' }); setPage(0); }}>
                Clear filters
              </Button>
            )}
          </div>

          {selected.size > 0 && (
            <div className="flex items-center justify-between gap-3 border-b border-line bg-accent-soft/40 px-4 py-2 text-[13px]">
              <span className="text-ink">
                <strong className="font-medium">{formatNumber(selected.size)}</strong> selected
              </span>
              <span className="flex gap-2">
                <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear</Button>
                <Button size="sm" variant="danger" icon={Trash2} onClick={() => setDeleting([...selected])}>Delete</Button>
              </span>
            </div>
          )}

          {!leads.data ? (
            <div className="p-4"><SkeletonText lines={8} label="Loading leads" /></div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={Contact}
              title={filtered ? 'No leads match' : 'No leads yet'}
              description={filtered ? 'Try another name, number, tag or city.' : 'Import a list from Excel or CSV, or add a lead by hand.'}
              action={!filtered && actions}
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <caption className="sr-only">Leads</caption>
                  <thead className="border-b border-line bg-raised/50 text-xs text-ink-3">
                    <tr>
                      <th scope="col" className="w-10 py-2 pl-4">
                        <Checkbox label="Select this page" className="[&>span:last-child]:sr-only" checked={pageAll} onChange={togglePage} />
                      </th>
                      <th scope="col" className="py-2 font-medium">Lead</th>
                      <th scope="col" className="py-2 font-medium">WhatsApp</th>
                      <th scope="col" className="hidden py-2 font-medium md:table-cell">Tags</th>
                      <th scope="col" className="hidden py-2 font-medium sm:table-cell">City</th>
                      <th scope="col" className="hidden py-2 font-medium lg:table-cell">Added</th>
                      <th scope="col" className="w-12 py-2 pr-4"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((l) => (
                      <tr key={l.id} className="hover:bg-raised/40">
                        <td className="py-2 pl-4">
                          <Checkbox label={`Select ${l.name || l.waId}`} className="[&>span:last-child]:sr-only" checked={selected.has(l.id)} onChange={() => toggle(l.id)} />
                        </td>
                        <td className="py-2">
                          <p className="flex items-center gap-2 text-ink">
                            {l.name || <span className="text-ink-3">No name</span>}
                            {l.optedOut && <Badge tone="neutral">Opted out</Badge>}
                          </p>
                          {l.email && <p className="text-xs text-ink-3">{l.email}</p>}
                        </td>
                        <td className="py-2 font-mono text-xs whitespace-nowrap text-ink-2 tabular">+{l.waId}</td>
                        <td className="hidden py-2 md:table-cell">
                          {l.tags.length ? (
                            <span className="flex flex-wrap gap-1">{l.tags.map((t) => <Badge key={t} tone="outline">{t}</Badge>)}</span>
                          ) : (
                            <span className="text-ink-3">—</span>
                          )}
                        </td>
                        <td className="hidden py-2 text-ink-2 sm:table-cell">{l.city || '—'}</td>
                        <td className="hidden py-2 text-xs whitespace-nowrap text-ink-3 lg:table-cell">
                          {formatDate(l.createdAt)} · {l.source === 'import' ? 'Imported' : 'By hand'}
                        </td>
                        <td className="py-2 pr-4 text-right">
                          <Dropdown
                            label={`Actions for ${l.name || l.waId}`}
                            items={[
                              { id: 'edit', label: 'Edit', icon: Pencil, onSelect: () => setEditing(l) },
                              { divider: true },
                              { id: 'del', label: 'Delete', icon: Trash2, tone: 'danger', onSelect: () => setDeleting([l.id]) },
                            ]}
                            trigger={({ triggerProps }) => <Button {...triggerProps} variant="ghost" size="sm" iconOnly icon={MoreHorizontal} aria-label={`Actions for ${l.name || l.waId}`} />}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={page} pageSize={PAGE_SIZE} total={leads.data.total} onChange={setPage} />
            </>
          )}
        </Card>
      )}

      {editing && (
        <LeadFormModal
          lead={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            if (editing === 'new') refresh();
            else leads.setData((d) => ({ ...d, items: d.items.map((x) => (x.id === saved.id ? saved : x)) }));
            facets.reload();
          }}
        />
      )}
      {importing && <ImportLeadsModal onClose={() => setImporting(false)} onImported={refresh} />}
      <ConfirmDialog
        open={Boolean(deleting)}
        title={deleting?.length > 1 ? `Delete ${formatNumber(deleting.length)} leads?` : 'Delete this lead?'}
        description="They are removed from your leads and won’t get future broadcasts. Their chat history stays in Messages."
        confirmLabel="Delete"
        loading={busy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}
