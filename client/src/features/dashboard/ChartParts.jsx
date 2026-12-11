import { DeliveryTicks } from '@/components/common/DeliveryTicks';
import { formatNumber } from '@/utils/format';

/** Legend: line swatch + delivery tick + label. Identity never depends on color alone. */
export function ChartLegend({ series }) {
  return (
    <ul className="flex flex-wrap items-center gap-4 text-xs text-ink-2">
      {series.map((s) => (
        <li key={s.key} className="flex items-center gap-2">
          <svg width="16" height="8" aria-hidden="true">
            <line x1="1" x2="15" y1="4" y2="4" stroke={s.color} strokeWidth="2" strokeLinecap="round" strokeDasharray={s.key === 'delivered' ? '4 3' : undefined} />
          </svg>
          <DeliveryTicks status={s.status} withLabel />
        </li>
      ))}
    </ul>
  );
}

/** Floating tooltip that flips to stay inside the chart. */
export function ChartTooltip({ x, width, title, children }) {
  const flip = x > width - 180;
  return (
    <div
      role="presentation"
      className="pointer-events-none absolute top-2 z-10 w-44 rounded-control border border-line bg-surface px-3 py-2 text-xs shadow-float"
      style={flip ? { right: width - x + 12 } : { left: x + 12 }}
    >
      <p className="mb-1.5 font-medium text-ink">{title}</p>
      <dl className="flex flex-col gap-1">{children}</dl>
    </div>
  );
}

ChartTooltip.Row = function Row({ color, label, value }) {
  return (
    <div className="flex items-center gap-2">
      {color ? <span aria-hidden="true" className="h-0.5 w-3 rounded-full" style={{ background: color }} /> : <span className="w-3" />}
      <dt className="flex-1 text-ink-2">{label}</dt>
      <dd className="font-mono text-ink tabular">{value}</dd>
    </div>
  );
};

/** Screen-reader table with the same numbers as the chart. */
export function ChartTable({ data, series, dayLabel }) {
  return (
    <table className="sr-only">
      <caption>Daily message volume</caption>
      <thead>
        <tr>
          <th scope="col">Date</th>
          {series.map((s) => (
            <th key={s.key} scope="col">
              {s.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.map((d) => (
          <tr key={d.date}>
            <th scope="row">{dayLabel(d.date)}</th>
            {series.map((s) => (
              <td key={s.key}>{formatNumber(d[s.key])}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
