import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { Alert, Checkbox, EmptyState, Pagination, Select, SkeletonText } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { SearchInput } from '@/components/common/SearchInput';
import { useAsync } from '@/hooks/useAsync';
import { companyService } from '@/services/companyService';
import { formatDate, formatNumber } from '@/utils/format';

const PAGE_SIZE = 20;

/** Waits until typing pauses before searching. */
function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/**
 * Customers from the company (website / app) database as a broadcast audience.
 *
 * value: { mode: 'all' | 'pick', search, city, selected: {id: {name, phone}}, excluded: [id], total }
 *   all  → everyone matching search + city, minus `excluded`
 *   pick → only `selected`
 */
export function CompanyAudience({ value, onChange }) {
  const [query, setQuery] = useState(value.search || '');
  const search = useDebounced(query);
  const [page, setPage] = useState(0);

  const status = useAsync(() => companyService.status(), []);
  const cities = useAsync(() => companyService.cities().catch(() => []), []);
  const users = useAsync(() => companyService.users({ search, city: value.city, page: page + 1, limit: PAGE_SIZE }), [search, value.city, page]);

  // Keep the filter and the matching total in the selection, so "all" stays accurate.
  useEffect(() => {
    if (search !== value.search) {
      onChange({ ...value, search, excluded: [] });
      setPage(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);
  useEffect(() => {
    if (users.data && users.data.total !== value.total) onChange({ ...value, total: users.data.total });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users.data]);

  if (status.data && !status.data.connected) {
    return (
      <Alert variant="warning" title="Company database not connected">
        Set EXTERNAL_DB_URI on the server to send broadcasts to your app’s customers. {status.data.error}
      </Alert>
    );
  }

  const rows = users.data?.items ?? [];
  const selectedIds = Object.keys(value.selected || {});
  const isChecked = (u) => (value.mode === 'all' ? !value.excluded.includes(u.id) : Boolean(value.selected?.[u.id]));
  const count = value.mode === 'all' ? Math.max(0, (value.total || 0) - value.excluded.length) : selectedIds.length;

  const toggle = (u) => {
    if (value.mode === 'all') {
      const excluded = value.excluded.includes(u.id) ? value.excluded.filter((x) => x !== u.id) : [...value.excluded, u.id];
      onChange({ ...value, excluded });
    } else {
      const selected = { ...value.selected };
      if (selected[u.id]) delete selected[u.id];
      else selected[u.id] = { name: u.name, phone: u.phone };
      onChange({ ...value, selected });
    }
  };

  const pageAllChecked = rows.length > 0 && rows.every(isChecked);
  const togglePage = () => {
    if (value.mode === 'all') {
      const ids = rows.map((u) => u.id);
      onChange({ ...value, excluded: pageAllChecked ? [...new Set([...value.excluded, ...ids])] : value.excluded.filter((x) => !ids.includes(x)) });
    } else {
      const selected = { ...value.selected };
      for (const u of rows) {
        if (pageAllChecked) delete selected[u.id];
        else selected[u.id] = { name: u.name, phone: u.phone };
      }
      onChange({ ...value, selected });
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <SearchInput label="Search customers" placeholder="Name, phone or email" value={query} onChange={(e) => setQuery(e.target.value)} className="sm:w-72" />
        <Select
          label="City"
          hideLabel
          placeholder="All cities"
          options={(cities.data ?? []).map((c) => ({ value: c, label: c }))}
          value={value.city || ''}
          onChange={(e) => {
            onChange({ ...value, city: e.target.value, excluded: [] });
            setPage(0);
          }}
          className="sm:w-48"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-raised/60 px-3 py-2 text-[13px]">
        {value.mode === 'all' ? (
          <span className="text-ink-2">
            Sending to <strong className="font-medium text-ink">all {formatNumber(value.total || 0)}</strong> matching customers
            {value.excluded.length > 0 && ` except ${formatNumber(value.excluded.length)}`}.
          </span>
        ) : (
          <span className="text-ink-2">
            <strong className="font-medium text-ink">{formatNumber(selectedIds.length)}</strong> customer{selectedIds.length === 1 ? '' : 's'} picked
          </span>
        )}
        <button
          type="button"
          className="text-[13px] font-medium text-accent-ink hover:underline"
          onClick={() => onChange({ ...value, mode: value.mode === 'all' ? 'pick' : 'all', excluded: [], selected: {} })}
        >
          {value.mode === 'all' ? 'Pick customers instead' : `Select all ${formatNumber(users.data?.total ?? 0)} matching`}
        </button>
      </div>

      <div className="overflow-hidden rounded-card border border-line">
        {users.error ? (
          <ErrorState error={users.error} onRetry={users.reload} what="customers" />
        ) : !users.data ? (
          <div className="p-4">
            <SkeletonText lines={6} label="Loading customers" />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon={Users} title="No customers match" description="Try another name, number or city." />
        ) : (
          <>
            <table className="w-full text-left text-[13px]">
              <caption className="sr-only">Company customers</caption>
              <thead className="border-b border-line bg-raised/50 text-xs text-ink-3">
                <tr>
                  <th scope="col" className="w-10 py-2 pl-3">
                    <Checkbox label="Select this page" className="[&>span:last-child]:sr-only" checked={pageAllChecked} onChange={togglePage} />
                  </th>
                  <th scope="col" className="py-2 font-medium">Customer</th>
                  <th scope="col" className="py-2 font-medium">WhatsApp</th>
                  <th scope="col" className="hidden py-2 font-medium sm:table-cell">City</th>
                  <th scope="col" className="hidden py-2 pr-3 font-medium md:table-cell">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((u) => (
                  <tr key={u.id} className={u.waId ? 'hover:bg-raised/40' : 'opacity-60'}>
                    <td className="py-2 pl-3">
                      <Checkbox label={`Select ${u.name}`} className="[&>span:last-child]:sr-only" checked={Boolean(u.waId) && isChecked(u)} disabled={!u.waId} onChange={() => toggle(u)} />
                    </td>
                    <td className="py-2">
                      <p className="text-ink">{u.name}</p>
                      {u.email && <p className="text-xs text-ink-3">{u.email}</p>}
                    </td>
                    <td className="py-2 font-mono text-xs text-ink-2 tabular">{u.waId ? `+${u.waId}` : 'No valid number'}</td>
                    <td className="hidden py-2 text-ink-2 sm:table-cell">{u.city || '—'}</td>
                    <td className="hidden py-2 pr-3 text-xs text-ink-3 md:table-cell">{formatDate(u.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination page={page} pageSize={PAGE_SIZE} total={users.data.total} onChange={setPage} />
          </>
        )}
      </div>

      <p className="flex items-baseline justify-between border-t border-line pt-3 text-[13px] text-ink-2" aria-live="polite">
        Recipients
        <span className="font-mono text-base text-ink tabular">{formatNumber(count)}</span>
      </p>
      <p className="text-xs text-ink-3">
        Numbers saved without a country code get +91. Only message customers who agreed to hear from you on WhatsApp.
      </p>
    </div>
  );
}
