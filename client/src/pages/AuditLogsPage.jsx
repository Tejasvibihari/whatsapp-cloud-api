import { useMemo, useState } from 'react';
import { ScrollText } from 'lucide-react';
import { Button, Card, DataTable, EmptyState, PageHeader, Select } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { SearchInput } from '@/components/common/SearchInput';
import { useAsync } from '@/hooks/useAsync';
import { auditService } from '@/services/auditService';
import { formatDateTime } from '@/utils/format';

const ACTION_OPTIONS = Object.entries(auditService.actions).map(([value, label]) => ({ value, label }));

const columns = [
  { key: 'at', header: 'Time', sortable: true, sortValue: (r) => new Date(r.at).getTime(), render: (r) => <time dateTime={r.at} className="font-mono text-xs whitespace-nowrap text-ink-2 tabular">{formatDateTime(r.at)}</time> },
  { key: 'actor', header: 'User', sortable: true, render: (r) => <span className="whitespace-nowrap text-ink">{r.actor}</span> },
  {
    key: 'action', header: 'Action', sortable: true,
    render: (r) => (
      <span className="flex flex-col">
        <span className="text-ink">{auditService.actions[r.action]}</span>
        <span className="font-mono text-[11px] text-ink-3">{r.action}</span>
      </span>
    ),
  },
  { key: 'target', header: 'Target', render: (r) => <span className="text-[13px] text-ink-2">{r.target}</span> },
  { key: 'ip', header: 'IP address', hideBelow: 'md', render: (r) => <span className="font-mono text-xs text-ink-3 tabular">{r.ip}</span> },
];

export default function AuditLogsPage() {
  const { data, loading, error, reload } = useAsync(() => auditService.list(), []);
  const [query, setQuery] = useState('');
  const [actor, setActor] = useState('');
  const [action, setAction] = useState('');

  const actors = useMemo(() => [...new Set((data ?? []).map((r) => r.actor))].sort().map((a) => ({ value: a, label: a })), [data]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter(
      (r) => (!actor || r.actor === actor) && (!action || r.action === action) && (!q || r.target.toLowerCase().includes(q) || r.ip.includes(q)),
    );
  }, [data, query, actor, action]);

  const filtered = Boolean(query || actor || action);

  return (
    <>
      <PageHeader description="Every sign-in and change made in this console. Entries can’t be edited or deleted and are kept for 1 year." />
      {error ? (
        <ErrorState error={error} onRetry={reload} what="the audit log" />
      ) : (
        <Card flush>
          <div className="flex flex-col gap-2 border-b border-line p-4 md:flex-row">
            <SearchInput label="Search audit log" placeholder="Target or IP" value={query} onChange={(e) => setQuery(e.target.value)} />
            <Select label="User" hideLabel placeholder="All users" options={actors} value={actor} onChange={(e) => setActor(e.target.value)} className="md:w-48" />
            <Select label="Action" hideLabel placeholder="All actions" options={ACTION_OPTIONS} value={action} onChange={(e) => setAction(e.target.value)} className="md:w-56" />
            {filtered && <Button variant="ghost" onClick={() => { setQuery(''); setActor(''); setAction(''); }}>Clear filters</Button>}
          </div>
          <DataTable
            caption="Audit log"
            columns={columns}
            data={rows}
            loading={loading}
            pageSize={12}
            initialSort={{ key: 'at', dir: 'desc' }}
            emptyState={<EmptyState icon={ScrollText} title={filtered ? 'No entries match' : 'No activity recorded yet'} description={filtered ? 'Widen the filters to see more entries.' : 'Sign-ins and changes appear here as they happen.'} />}
          />
        </Card>
      )}
    </>
  );
}
