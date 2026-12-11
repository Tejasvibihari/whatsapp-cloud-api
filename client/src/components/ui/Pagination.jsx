import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatNumber } from '@/utils/format';
import { Button } from './Button';

/**
 * "21–30 of 84" with previous / next.
 * @param {number} page  zero-based
 * @param {number} pageSize
 * @param {number} total
 * @param {(page:number)=>void} onChange
 */
export function Pagination({ page, pageSize, total, onChange }) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : page * pageSize + 1;
  const to = Math.min(total, (page + 1) * pageSize);

  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3 border-t border-line px-4 py-2.5">
      <p className="font-mono text-xs text-ink-3 tabular" aria-live="polite">
        {formatNumber(from)}–{formatNumber(to)} of {formatNumber(total)}
      </p>
      <div className="flex items-center gap-1">
        <Button
          size="sm"
          variant="ghost"
          iconOnly
          icon={ChevronLeft}
          aria-label="Previous page"
          disabled={page === 0}
          onClick={() => onChange(page - 1)}
        />
        <span className="px-1 font-mono text-xs text-ink-2 tabular">
          {page + 1} / {pageCount}
        </span>
        <Button
          size="sm"
          variant="ghost"
          iconOnly
          icon={ChevronRight}
          aria-label="Next page"
          disabled={page >= pageCount - 1}
          onClick={() => onChange(page + 1)}
        />
      </div>
    </nav>
  );
}
