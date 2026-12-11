/** Helpers for the company-customer broadcast audience (see CompanyAudience.jsx). */

export const EMPTY_COMPANY_AUDIENCE = { mode: 'pick', search: '', city: '', selected: {}, excluded: [], total: 0 };

export const companyAudienceCount = (v) => (v.mode === 'all' ? Math.max(0, (v.total || 0) - v.excluded.length) : Object.keys(v.selected || {}).length);

export function describeCompanyAudience(v) {
  const filters = [v.search && `matching “${v.search}”`, v.city && `in ${v.city}`].filter(Boolean).join(' ');
  if (v.mode === 'all') return `All company customers${filters ? ` ${filters}` : ''}${v.excluded.length ? `, except ${v.excluded.length}` : ''}`;
  const names = Object.values(v.selected || {}).map((s) => s.name);
  return `Company customers: ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''}`;
}

/** Selection in the shape POST /company/users/recipients expects. */
export const companySelection = (v) =>
  v.mode === 'all' ? { all: true, search: v.search || undefined, city: v.city || undefined, exclude: v.excluded } : { userIds: Object.keys(v.selected || {}) };
