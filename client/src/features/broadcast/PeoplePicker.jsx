import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { Checkbox, EmptyState, Pagination, Select, SkeletonText } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { SearchInput } from '@/components/common/SearchInput';
import { useAsync } from '@/hooks/useAsync';
import { useDebounced } from '@/hooks/useDebounced';
import { formatNumber } from '@/utils/format';

const PAGE_SIZE = 20;

/**
 * Paged, searchable list of people with checkboxes, for choosing broadcast recipients.
 * Used for company customers and for leads.
 *
 * value: { mode: 'pick' | 'all', search, filters: {}, selected: {id: {name}}, excluded: [id], total }
 *   pick → only `selected`;  all → everyone matching search + filters, minus `excluded`
 *
 * @param fetchPage    ({ search, ...filters, page, limit }) => Promise<{ items, total }>
 * @param filters      [{ key, label, placeholder, options: [{value,label}] }]
 * @param columns      [{ header, render(row), className }] shown after the name
 * @param unavailable  (row) => reason string when the row can't be messaged
 */
export function PeoplePicker({ value, onChange, fetchPage, filters = [], columns = [], unavailable = () => null, noun = 'people', searchPlaceholder }) {
  const [query, setQuery] = useState(value.search || '');
  const search = useDebounced(query);
  const [page, setPage] = useState(0);
  const filterKey = JSON.stringify(value.filters || {});

  const list = useAsync(() => fetchPage({ search, ...(value.filters || {}), page: page + 1, limit: PAGE_SIZE }), [search, filterKey, page]);

  // Keep the search and the matching total in the selection, so "all" stays accurate.
  useEffect(() => {
    if (search !== value.search) {
      onChange({ ...value, search, excluded: [] });
      setPage(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);
  useEffect(() => {
    if (list.data && list.data.total !== value.total) onChange({ ...value, total: list.data.total });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list.data]);

  const rows = list.data?.items ?? [];
  const selectedIds = Object.keys(value.selected || {});
  const canPick = (r) => !unavailable(r);
  const isChecked = (r) => canPick(r) && (value.mode === 'all' ? !value.excluded.includes(r.id) : Boolean(value.selected?.[r.id]));
  const count = value.mode === 'all' ? Math.max(0, (value.total || 0) - value.excluded.length) : selectedIds.length;

  const toggle = (r) => {
    if (value.mode === 'all') {
      const excluded = value.excluded.includes(r.id) ? value.excluded.filter((x) => x !== r.id) : [...value.excluded, r.id];
      onChange({ ...value, excluded });
    } else {
      const selected = { ...value.selected };
      if (selected[r.id]) delete selected[r.id];
      else selected[r.id] = { name: r.name || `+${r.waId}` };
      onChange({ ...value, selected });
    }
  };

  const pickable = rows.filter(canPick);
  const pageAllChecked = pickable.length > 0 && pickable.every(isChecked);
  const togglePage = () => {
    const ids = pickable.map((r) => r.id);
    if (value.mode === 'all') {
      onChange({ ...value, excluded: pageAllChecked ? [...new Set([...value.excluded, ...ids])] : value.excluded.filter((x) => !ids.includes(x)) });
    } else {
      const selected = { ...value.selected };
      for (const r of pickable) {
        if (pageAllChecked) delete selected[r.id];
        else selected[r.id] = { name: r.name || `+${r.waId}` };
      }
      onChange({ ...value, selected });
    }
  };

  const setFilter = (key, v) => {
    onChange({ ...value, filters: { ...(value.filters || {}), [key]: v }, excluded: [] });
    setPage(0);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <SearchInput label={`Search ${noun}`} placeholder={searchPlaceholder || 'Name, phone or email'} value={query} onChange={(e) => setQuery(e.target.value)} className="sm:w-72" />
        {filters.map((f) => (
          <Select
            key={f.key}
            label={f.label}
            hideLabel
            placeholder={f.placeholder}
            options={f.options}
            value={value.filters?.[f.key] || ''}
            onChange={(e) => setFilter(f.key, e.target.value)}
            className="sm:w-44"
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-raised/60 px-3 py-2 text-[13px]">
        {value.mode === 'all' ? (
          <span className="text-ink-2">
            <strong className="font-medium text-ink">All {formatNumber(value.total || 0)}</strong> matching {noun}
            {value.excluded.length > 0 && ` except ${formatNumber(value.excluded.length)}`}
          </span>
        ) : (
          <span className="text-ink-2">
            <strong className="font-medium text-ink">{formatNumber(selectedIds.length)}</strong> picked
          </span>
        )}
        <span className="flex gap-3">
          {value.mode === 'pick' && selectedIds.length > 0 && (
            <button type="button" className="text-[13px] font-medium text-ink-2 hover:underline" onClick={() => onChange({ ...value, selected: {} })}>
              Clear
            </button>
          )}
          <button
            type="button"
            className="text-[13px] font-medium text-accent-ink hover:underline"
            onClick={() => onChange({ ...value, mode: value.mode === 'all' ? 'pick' : 'all', excluded: [], selected: {} })}
          >
            {value.mode === 'all' ? 'Pick one by one instead' : `Select all ${formatNumber(list.data?.total ?? 0)} matching`}
          </button>
        </span>
      </div>

      <div className="overflow-hidden rounded-card border border-line">
        {list.error ? (
          <ErrorState error={list.error} onRetry={list.reload} what={noun} />
        ) : !list.data ? (
          <div className="p-4">
            <SkeletonText lines={6} label={`Loading ${noun}`} />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon={Users} title={`No ${noun} match`} description="Try another name, number or filter." />
        ) : (
          <>
            <table className="w-full text-left text-[13px]">
              <caption className="sr-only">{noun}</caption>
              <thead className="border-b border-line bg-raised/50 text-xs text-ink-3">
                <tr>
                  <th scope="col" className="w-10 py-2 pl-3">
                    <Checkbox label="Select this page" className="[&>span:last-child]:sr-only" checked={pageAllChecked} onChange={togglePage} />
                  </th>
                  <th scope="col" className="py-2 font-medium">Name</th>
                  <th scope="col" className="py-2 font-medium">WhatsApp</th>
                  {columns.map((c) => (
                    <th key={c.header} scope="col" className={`py-2 font-medium ${c.className || ''}`}>{c.header}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => {
                  const reason = unavailable(r);
                  return (
                    <tr key={r.id} className={reason ? 'opacity-60' : 'hover:bg-raised/40'}>
                      <td className="py-2 pl-3">
                        <Checkbox label={`Select ${r.name || r.waId}`} className="[&>span:last-child]:sr-only" checked={isChecked(r)} disabled={Boolean(reason)} onChange={() => toggle(r)} />
                      </td>
                      <td className="py-2">
                        <p className="text-ink">{r.name || <span className="text-ink-3">No name</span>}</p>
                        {r.email && <p className="text-xs text-ink-3">{r.email}</p>}
                      </td>
                      <td className="py-2 font-mono text-xs text-ink-2 tabular">{reason || `+${r.waId}`}</td>
                      {columns.map((c) => (
                        <td key={c.header} className={`py-2 text-ink-2 ${c.className || ''}`}>{c.render(r)}</td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pagination page={page} pageSize={PAGE_SIZE} total={list.data.total} onChange={setPage} />
          </>
        )}
      </div>
      <p className="text-right text-[13px] text-ink-2" aria-live="polite">
        <span className="font-mono text-ink tabular">{formatNumber(count)}</span> {noun} selected
      </p>
    </div>
  );
}
