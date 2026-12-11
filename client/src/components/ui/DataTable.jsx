import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/utils/cn';
import { Skeleton } from './Skeleton';
import { Pagination } from './Pagination';

const HIDE = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell', lg: 'hidden lg:table-cell' };

/**
 * Sortable, paginated table with loading skeleton and empty state.
 *
 * @param {Array<{
 *   key: string, header: ReactNode, render?: (row) => ReactNode,
 *   sortable?: boolean, sortValue?: (row) => any, align?: 'left'|'right',
 *   hideBelow?: 'sm'|'md'|'lg', className?: string
 * }>} columns
 * @param {object[]} data
 * @param {string|((row)=>string)} rowKey
 * @param {boolean} loading
 * @param {ReactNode} emptyState   rendered when not loading and data is empty
 * @param {number} pageSize        0 disables pagination
 * @param {{key:string, dir:'asc'|'desc'}} initialSort
 * @param {(row)=>void} onRowClick makes rows focusable and Enter-activatable
 * @param {string} caption         screen-reader caption
 */
export function DataTable({
  columns,
  data = [],
  rowKey = 'id',
  loading = false,
  emptyState,
  pageSize = 10,
  initialSort = null,
  onRowClick,
  caption,
  className,
}) {
  const [sort, setSort] = useState(initialSort);
  const [page, setPage] = useState(0);

  const sorted = useMemo(() => {
    if (!sort) return data;
    const col = columns.find((c) => c.key === sort.key);
    const get = col?.sortValue ?? ((row) => row[sort.key]);
    const dir = sort.dir === 'asc' ? 1 : -1;
    return [...data].sort((a, b) => {
      const va = get(a);
      const vb = get(b);
      if (va == null) return 1;
      if (vb == null) return -1;
      return (typeof va === 'string' ? va.localeCompare(vb) : va - vb) * dir;
    });
  }, [data, sort, columns]);

  const pageCount = pageSize ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1;
  const safePage = Math.min(page, pageCount - 1);
  const rows = pageSize ? sorted.slice(safePage * pageSize, (safePage + 1) * pageSize) : sorted;
  const keyOf = (row) => (typeof rowKey === 'function' ? rowKey(row) : row[rowKey]);

  const toggleSort = (key) => {
    setPage(0);
    setSort((s) => (s?.key !== key ? { key, dir: 'asc' } : s.dir === 'asc' ? { key, dir: 'desc' } : null));
  };

  const cellClass = (c) => cn('px-4', c.align === 'right' && 'text-right', HIDE[c.hideBelow], c.className);

  return (
    <div className={cn('flex flex-col', className)}>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm" aria-busy={loading || undefined}>
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr className="border-b border-line bg-canvas/60">
              {columns.map((c) => {
                const active = sort?.key === c.key;
                const ariaSort = active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : c.sortable ? 'none' : undefined;
                const SortIcon = active ? (sort.dir === 'asc' ? ArrowUp : ArrowDown) : ChevronsUpDown;
                return (
                  <th key={c.key} scope="col" aria-sort={ariaSort} className={cn(cellClass(c), 'h-9 text-xs font-medium whitespace-nowrap text-ink-3')}>
                    {c.sortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(c.key)}
                        className={cn('-mx-1 inline-flex items-center gap-1 rounded-tag px-1 py-0.5 transition-colors hover:text-ink', active && 'text-ink', c.align === 'right' && 'flex-row-reverse')}
                      >
                        {c.header}
                        <SortIcon aria-hidden="true" strokeWidth={1.75} className={cn('size-3.5', !active && 'opacity-50')} />
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {loading &&
              Array.from({ length: Math.min(pageSize || 6, 6) }, (_, i) => (
                <tr key={`sk${i}`} className="h-12 border-b border-line last:border-0">
                  {columns.map((c) => (
                    <td key={c.key} className={cellClass(c)}>
                      <Skeleton className={cn('h-3.5', c.align === 'right' ? 'ml-auto w-12' : 'w-3/4 max-w-40')} />
                    </td>
                  ))}
                </tr>
              ))}
            {!loading &&
              rows.map((row) => (
                <tr
                  key={keyOf(row)}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={onRowClick ? (e) => e.key === 'Enter' && e.target === e.currentTarget && onRowClick(row) : undefined}
                  className={cn(
                    'h-12 border-b border-line transition-colors duration-150 last:border-0',
                    onRowClick && 'cursor-pointer hover:bg-canvas focus-visible:bg-accent-soft/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent',
                  )}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={cn(cellClass(c), 'py-2 text-ink')}>
                      {c.render ? c.render(row) : row[c.key]}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
        {loading && <span className="sr-only" role="status">Loading rows</span>}
      </div>
      {!loading && data.length === 0 && emptyState}
      {!loading && pageSize > 0 && sorted.length > pageSize && (
        <Pagination page={safePage} pageSize={pageSize} total={sorted.length} onChange={setPage} />
      )}
    </div>
  );
}
