const numberFmt = new Intl.NumberFormat('en-IN');
const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const dateTimeFmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});
const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });

export const formatNumber = (n) => (n == null ? '—' : numberFmt.format(n));

export const formatPercent = (part, total, digits = 1) =>
  total ? `${((part / total) * 100).toFixed(digits)}%` : '—';

export const formatDate = (iso) => (iso ? dateFmt.format(new Date(iso)) : '—');

export const formatDateTime = (iso) => (iso ? dateTimeFmt.format(new Date(iso)) : '—');

export const formatTime = (iso) => (iso ? timeFmt.format(new Date(iso)) : '');

export function formatRelative(iso, now = Date.now()) {
  if (!iso) return '—';
  const diff = Math.round((now - new Date(iso).getTime()) / 1000);
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}d ago`;
  return formatDate(iso);
}

/** "+5.2% vs previous 7 days" style change, returning sign for tone. */
export function formatChange(current, previous) {
  if (!previous) return { label: '—', sign: 0 };
  const pct = ((current - previous) / previous) * 100;
  const sign = Math.sign(Math.round(pct * 10));
  return { label: `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`, sign };
}

export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

/** Replaces {{1}}, {{2}} in WhatsApp template bodies. */
export const fillTemplate = (body, values = []) =>
  body.replace(/\{\{(\d+)\}\}/g, (m, i) => values[Number(i) - 1] ?? m);

export const maskSecret = (value, visible = 4) =>
  value ? `${'•'.repeat(12)}${value.slice(-visible)}` : '';
