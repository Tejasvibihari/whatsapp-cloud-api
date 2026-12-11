import { useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, Modal, PageHeader, Pagination, Select, SkeletonText } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { SearchInput } from '@/components/common/SearchInput';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useAsync } from '@/hooks/useAsync';
import { useDebounced } from '@/hooks/useDebounced';
import { companyService } from '@/services/companyService';
import { formatDate, formatDateTime, formatNumber } from '@/utils/format';
import { COMPANY_LEAD_STATUS, humanize, statusLabel, vehicleText } from '@/features/companyLeads/leadStatus';

const PAGE_SIZE = 25;
const EMPTY_FILTERS = { status: '', city: '', source: '' };

/** Leads recorded by the Repairo Moto team in the company admin panel (read live, read-only). */
export default function CompanyLeadsPage() {
  const [query, setQuery] = useState('');
  const search = useDebounced(query);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(null);

  const status = useAsync(() => companyService.status(), []);
  const facets = useAsync(() => companyService.leadFacets().catch(() => null), []);
  const leads = useAsync(() => companyService.leads({ search, ...filters, page: page + 1, limit: PAGE_SIZE }), [search, filters, page]);

  if (status.data && !status.data.connected) {
    return (
      <>
        <PageHeader description="Leads recorded by your team in the Repairo Moto admin panel." />
        <Alert variant="warning" title="Company database not connected">
          Set EXTERNAL_DB_URI on the server to see Repairo Moto leads here. {status.data.error}
        </Alert>
      </>
    );
  }

  const setFilter = (k, v) => {
    setFilters((f) => ({ ...f, [k]: v }));
    setPage(0);
  };
  const rows = leads.data?.items ?? [];
  const filtered = Boolean(search || filters.status || filters.city || filters.source);
  const opts = (list, label = (x) => x) => (list ?? []).map((x) => ({ value: x, label: label(x) }));

  return (
    <>
      <PageHeader
        description="Leads your team recorded in the Repairo Moto admin panel, read live from the company database. Pick them in a new broadcast to message them on WhatsApp."
        meta={facets.data && <span className="font-mono tabular">{formatNumber(facets.data.total)} leads</span>}
      />
      {leads.error ? (
        <ErrorState error={leads.error} onRetry={leads.reload} what="Repairo Moto leads" />
      ) : (
        <Card flush>
          <div className="flex flex-col gap-2 border-b border-line p-4 lg:flex-row lg:items-end">
            <SearchInput
              label="Search leads"
              placeholder="Name, mobile, bike, city or team member"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
              className="lg:w-80"
            />
            <Select label="Status" hideLabel placeholder="Any status" options={opts(facets.data?.statuses, statusLabel)} value={filters.status} onChange={(e) => setFilter('status', e.target.value)} className="lg:w-44" />
            <Select label="City" hideLabel placeholder="All cities" options={opts(facets.data?.cities)} value={filters.city} onChange={(e) => setFilter('city', e.target.value)} className="lg:w-44" />
            <Select label="Source" hideLabel placeholder="Any source" options={opts(facets.data?.sources, humanize)} value={filters.source} onChange={(e) => setFilter('source', e.target.value)} className="lg:w-44" />
            {filtered && (
              <Button
                variant="ghost"
                onClick={() => {
                  setQuery('');
                  setFilters(EMPTY_FILTERS);
                  setPage(0);
                }}
              >
                Clear filters
              </Button>
            )}
          </div>

          {!leads.data ? (
            <div className="p-4">
              <SkeletonText lines={8} label="Loading leads" />
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title={filtered ? 'No leads match' : 'No leads yet'}
              description={filtered ? 'Try another name, number or filter.' : 'Leads your team adds in the Repairo Moto admin panel appear here.'}
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <caption className="sr-only">Repairo Moto leads</caption>
                  <thead className="border-b border-line bg-raised/50 text-xs text-ink-3">
                    <tr>
                      <th scope="col" className="py-2 pl-4 font-medium">Lead</th>
                      <th scope="col" className="py-2 font-medium">Mobile</th>
                      <th scope="col" className="hidden py-2 font-medium md:table-cell">Bike</th>
                      <th scope="col" className="hidden py-2 font-medium sm:table-cell">City</th>
                      <th scope="col" className="py-2 font-medium">Status</th>
                      <th scope="col" className="hidden py-2 pr-4 font-medium lg:table-cell">Added</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((l) => (
                      <tr
                        key={l.id}
                        tabIndex={0}
                        onClick={() => setOpen(l)}
                        onKeyDown={(e) => e.key === 'Enter' && setOpen(l)}
                        className="cursor-pointer hover:bg-raised/40 focus-visible:bg-raised/60 focus-visible:outline-none"
                      >
                        <td className="py-2 pl-4">
                          <p className="text-ink">{l.name || <span className="text-ink-3">No name</span>}</p>
                          <p className="text-xs text-ink-3">{[humanize(l.source), l.email].filter(Boolean).join(' · ')}</p>
                        </td>
                        <td className="py-2 font-mono text-xs whitespace-nowrap text-ink-2 tabular">{l.waId ? `+${l.waId}` : l.phone || '—'}</td>
                        <td className="hidden py-2 text-ink-2 md:table-cell">{vehicleText(l.vehicle) || '—'}</td>
                        <td className="hidden py-2 text-ink-2 sm:table-cell">{l.city || '—'}</td>
                        <td className="py-2">
                          <StatusBadge map={COMPANY_LEAD_STATUS} status={l.status} />
                        </td>
                        <td className="hidden py-2 pr-4 text-xs whitespace-nowrap text-ink-3 lg:table-cell">
                          {formatDate(l.createdAt)}
                          {l.leadBy && ` · ${l.leadBy}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={page} pageSize={PAGE_SIZE} total={leads.data.total} onChange={setPage} />
            </>
          )}
        </Card>
      )}
      {open && <LeadModal lead={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function LeadModal({ lead: l, onClose }) {
  const details = [
    ['Mobile', l.waId ? `+${l.waId}` : l.phone || '—'],
    ['Phone as saved', l.phone || '—'],
    ...(l.email ? [['Email', l.email]] : []),
    ['Bike', [vehicleText(l.vehicle), l.vehicle.registrationNumber].filter(Boolean).join(' · ') || '—'],
    ['Interested in', l.serviceInterest.length ? l.serviceInterest.join(', ') : '—'],
    ['Address', [l.address, l.city].filter(Boolean).join(', ') || '—'],
    ['Source', humanize(l.source)],
    ['Added', `${formatDateTime(l.createdAt)}${l.leadBy ? ` by ${l.leadBy}` : ''}`],
    ...(l.followUp ? [['Follow-up', [l.followUp.date && formatDate(l.followUp.date), l.followUp.note].filter(Boolean).join(' · ')]] : []),
  ];
  return (
    <Modal open onClose={onClose} size="lg">
      <Modal.Header title={l.name || 'Lead'} description={<StatusBadge map={COMPANY_LEAD_STATUS} status={l.status} />} />
      <Modal.Body className="flex flex-col gap-5">
        {!l.waId && <Alert variant="warning">This lead’s mobile number isn’t valid, so it can’t receive WhatsApp broadcasts.</Alert>}
        <dl className="divide-y divide-line text-sm">
          {details.map(([k, v]) => (
            <div key={k} className="flex gap-4 py-2">
              <dt className="w-32 shrink-0 text-ink-3">{k}</dt>
              <dd className="min-w-0 text-ink">{v}</dd>
            </div>
          ))}
        </dl>
        <div>
          <p className="mb-2 text-[13px] font-medium text-ink">Latest remarks</p>
          {l.remarks.length === 0 ? (
            <p className="rounded-control bg-raised/60 px-3 py-4 text-center text-[13px] text-ink-3">No remarks yet</p>
          ) : (
            <ul className="divide-y divide-line rounded-control border border-line text-[13px]">
              {l.remarks.map((r, i) => (
                <li key={i} className="px-3 py-2">
                  <p className="text-ink">{r.text}</p>
                  {r.at && <p className="text-xs text-ink-3">{formatDateTime(r.at)}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="text-xs text-ink-3">
          Edit leads in the Repairo Moto admin panel. <Badge tone="outline">Read-only here</Badge>
        </p>
      </Modal.Body>
      <Modal.Footer>
        <Button onClick={onClose}>Close</Button>
      </Modal.Footer>
    </Modal>
  );
}
