import { useState } from 'react';
import { useElementWidth } from '@/hooks/useElementWidth';
import { formatNumber, formatPercent } from '@/utils/format';
import { compact, niceTicks, smoothPath } from './chartScale';
import { ChartLegend, ChartTable, ChartTooltip } from './ChartParts';

const H = 280;
const PAD = { top: 16, right: 12, bottom: 28, left: 40 };
const dayLabel = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export const SERIES = [
  { key: 'delivered', label: 'Delivered', color: 'var(--color-series-muted)', status: 'delivered' },
  { key: 'read', label: 'Read', color: 'var(--color-accent)', status: 'read' },
];

/** Daily delivered vs read, 14 days. Read is the series that matters, so it carries the accent. */
export function DeliveryChart({ data }) {
  const [ref, width] = useElementWidth(640);
  const [hover, setHover] = useState(null);

  const innerW = Math.max(width - PAD.left - PAD.right, 10);
  const innerH = H - PAD.top - PAD.bottom;
  const { ceiling, ticks } = niceTicks(Math.max(...data.map((d) => d.delivered)));
  const x = (i) => PAD.left + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
  const y = (v) => PAD.top + innerH - (v / ceiling) * innerH;

  const peak = data.reduce((best, d, i) => (d.delivered > data[best].delivered ? i : best), 0);
  const labelEvery = width < 520 ? 4 : 2;

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rel = e.clientX - rect.left - PAD.left;
    const i = Math.round((rel / innerW) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };

  const h = hover != null ? data[hover] : null;

  return (
    <div>
      <ChartLegend series={SERIES} />
      <div ref={ref} className="relative mt-3">
        <svg
          width={width}
          height={H}
          role="img"
          aria-label={`Delivered and read messages per day, last ${data.length} days. Peak ${formatNumber(data[peak].delivered)} delivered on ${dayLabel(data[peak].date)}.`}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          className="block touch-pan-y"
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--color-line)" />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-ink-3 font-mono text-[11px]">
                {compact(t)}
              </text>
            </g>
          ))}
          {data.map((d, i) =>
            i % labelEvery === (data.length - 1) % labelEvery ? (
              <text key={d.date} x={x(i)} y={H - 8} textAnchor="middle" className="fill-ink-3 font-mono text-[11px]">
                {dayLabel(d.date)}
              </text>
            ) : null,
          )}

          {SERIES.map((s) => (
            <path
              key={s.key}
              d={smoothPath(data.map((d, i) => [x(i), y(d[s.key])]))}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeLinecap="round"
              strokeDasharray={s.key === 'delivered' ? '4 3' : undefined}
            />
          ))}

          {hover == null && (
            <text x={x(peak)} y={y(data[peak].delivered) - 8} textAnchor={peak > data.length - 3 ? 'end' : 'middle'} className="fill-ink-2 text-[11px]">
              Broadcast day
            </text>
          )}

          {h && (
            <g aria-hidden="true">
              <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + innerH} stroke="var(--color-line-strong)" />
              {SERIES.map((s) => (
                <circle key={s.key} cx={x(hover)} cy={y(h[s.key])} r={4} fill={s.color} stroke="var(--color-surface)" strokeWidth={2} />
              ))}
            </g>
          )}
        </svg>

        {h && (
          <ChartTooltip x={x(hover)} width={width} title={dayLabel(h.date)}>
            {SERIES.map((s) => (
              <ChartTooltip.Row key={s.key} color={s.color} label={s.label} value={formatNumber(h[s.key])} />
            ))}
            <ChartTooltip.Row label="Read rate" value={formatPercent(h.read, h.delivered)} />
          </ChartTooltip>
        )}
      </div>
      <ChartTable data={data} series={SERIES} dayLabel={dayLabel} />
    </div>
  );
}
