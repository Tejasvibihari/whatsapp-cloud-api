import { formatNumber, formatPercent } from '@/utils/format';

/** Ranked list with thin bars: which Cloud API error codes caused failures. */
export function FailureReasons({ reasons }) {
  const total = reasons.reduce((s, r) => s + r.count, 0);
  const max = Math.max(...reasons.map((r) => r.count));
  return (
    <ol className="flex flex-col gap-4">
      {reasons.map((r) => (
        <li key={r.code}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate text-ink">{r.label}</span>
            <span className="shrink-0 font-mono text-xs text-ink-2 tabular">{formatNumber(r.count)}</span>
          </div>
          <div className="mt-1.5 flex items-center gap-3">
            <div className="h-1 flex-1 rounded-full bg-raised" aria-hidden="true">
              <div className="h-1 rounded-full bg-ink-3" style={{ width: `${(r.count / max) * 100}%` }} />
            </div>
            <span className="w-12 shrink-0 text-right font-mono text-[11px] text-ink-3 tabular">{formatPercent(r.count, total, 0)}</span>
          </div>
          <span className="font-mono text-[11px] text-ink-3">#{r.code}</span>
        </li>
      ))}
    </ol>
  );
}
