/** Helpers for the broadcast wizard's audience (company customers, leads, inbox contacts). */

/** Selection kept by PeoplePicker. */
export const EMPTY_PICK = { mode: 'pick', search: '', filters: {}, selected: {}, excluded: [], total: 0 };

export const pickCount = (v) => (v.mode === 'all' ? Math.max(0, (v.total || 0) - v.excluded.length) : Object.keys(v.selected || {}).length);

/** Selection in the shape the server expects, or null when nothing is chosen. `idKey`: userIds (company) or ids (leads). */
export function pickPayload(v, idKey) {
  if (pickCount(v) === 0) return null;
  if (v.mode === 'all') {
    const filters = Object.fromEntries(Object.entries(v.filters || {}).filter(([, x]) => x));
    return { all: true, search: v.search || undefined, ...filters, exclude: v.excluded };
  }
  return { [idKey]: Object.keys(v.selected || {}) };
}

export function describePick(v, noun) {
  const n = pickCount(v);
  if (!n) return null;
  if (v.mode === 'all') {
    const parts = [v.search && `matching “${v.search}”`, ...Object.values(v.filters || {}).filter(Boolean)];
    return `All ${noun}${parts.length ? ` (${parts.join(', ')})` : ''}${v.excluded.length ? ` except ${v.excluded.length}` : ''}`;
  }
  const names = Object.values(v.selected || {}).map((s) => s.name);
  return `${noun.charAt(0).toUpperCase() + noun.slice(1)}: ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''}`;
}

/** Inbox-contact audiences: who messaged within this many days (0 = ever). Keys match GET /campaigns/audiences/contacts. */
export const CONTACT_WINDOWS = [
  { days: 0, key: 'all', label: 'Everyone who has messaged you' },
  { days: 30, key: 'days30', label: 'Messaged in the last 30 days' },
  { days: 7, key: 'days7', label: 'Messaged in the last 7 days' },
  { days: 1, key: 'days1', label: 'Messaged in the last 24 hours' },
];

export const describeContacts = (days) => (days == null ? null : `Inbox contacts: ${CONTACT_WINDOWS.find((w) => w.days === days)?.label.toLowerCase()}`);

/** The whole audience as one line, for the review step and the campaign list. */
export const describeAudience = (form) =>
  [describePick(form.company, 'company customers'), describePick(form.companyLeads, 'Repairo Moto leads'), describePick(form.leads, 'leads'), describeContacts(form.contactDays)].filter(Boolean).join(' + ');

/** What the preview shows for each variable. */
export const previewValues = (template, variables) =>
  Array.from({ length: template?.variableCount ?? 0 }, (_, i) => {
    const v = variables[i];
    if (!v) return `{{${i + 1}}}`;
    if (v.kind === 'name') return 'Rahul Sharma';
    if (v.kind === 'first_name') return 'Rahul';
    return v.value || `{{${i + 1}}}`;
  });
