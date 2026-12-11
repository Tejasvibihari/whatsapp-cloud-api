import { useState } from 'react';
import { Users } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, Modal, PageHeader, Pagination, Select, SkeletonText } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { SearchInput } from '@/components/common/SearchInput';
import { useAsync } from '@/hooks/useAsync';
import { useDebounced } from '@/hooks/useDebounced';
import { companyService } from '@/services/companyService';
import { formatDate, formatNumber } from '@/utils/format';

const PAGE_SIZE = 25;

/** Customers registered in the company app / website (read live from the company database). */
export default function CustomersPage() {
  const [query, setQuery] = useState('');
  const search = useDebounced(query);
  const [city, setCity] = useState('');
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(null);

  const status = useAsync(() => companyService.status(), []);
  const cities = useAsync(() => companyService.cities().catch(() => []), []);
  const users = useAsync(() => companyService.users({ search, city, page: page + 1, limit: PAGE_SIZE }), [search, city, page]);

  if (status.data && !status.data.connected) {
    return (
      <>
        <PageHeader description="Customers registered in your app or website." />
        <Alert variant="warning" title="Company database not connected">
          Set EXTERNAL_DB_URI on the server to see your app’s customers here. {status.data.error}
        </Alert>
      </>
    );
  }

  const rows = users.data?.items ?? [];
  const filtered = Boolean(search || city);

  return (
    <>
      <PageHeader
        description="Customers registered in your app or website, read live from the company database. Use Leads for people who haven’t signed up."
        meta={users.data && !filtered && <span className="font-mono tabular">{formatNumber(users.data.total)} customers</span>}
      />
      {users.error ? (
        <ErrorState error={users.error} onRetry={users.reload} what="customers" />
      ) : (
        <Card flush>
          <div className="flex flex-col gap-2 border-b border-line p-4 sm:flex-row sm:items-end">
            <SearchInput label="Search customers" placeholder="Name, phone or email" value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} className="sm:w-72" />
            <Select label="City" hideLabel placeholder="All cities" options={(cities.data ?? []).map((c) => ({ value: c, label: c }))} value={city} onChange={(e) => { setCity(e.target.value); setPage(0); }} className="sm:w-48" />
          </div>
          {!users.data ? (
            <div className="p-4"><SkeletonText lines={8} label="Loading customers" /></div>
          ) : rows.length === 0 ? (
            <EmptyState icon={Users} title={filtered ? 'No customers match' : 'No customers yet'} description={filtered ? 'Try another name, number or city.' : 'Customers who sign up in your app appear here.'} />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <caption className="sr-only">Company customers</caption>
                  <thead className="border-b border-line bg-raised/50 text-xs text-ink-3">
                    <tr>
                      <th scope="col" className="py-2 pl-4 font-medium">Customer</th>
                      <th scope="col" className="py-2 font-medium">WhatsApp</th>
                      <th scope="col" className="hidden py-2 font-medium sm:table-cell">City</th>
                      <th scope="col" className="hidden py-2 font-medium md:table-cell">Account</th>
                      <th scope="col" className="hidden py-2 pr-4 font-medium lg:table-cell">Joined</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((u) => (
                      <tr
                        key={u.id}
                        tabIndex={0}
                        onClick={() => setOpen(u)}
                        onKeyDown={(e) => e.key === 'Enter' && setOpen(u)}
                        className="cursor-pointer hover:bg-raised/40 focus-visible:bg-raised/60 focus-visible:outline-none"
                      >
                        <td className="py-2 pl-4">
                          <p className="text-ink">{u.name}</p>
                          {u.email && <p className="text-xs text-ink-3">{u.email}</p>}
                        </td>
                        <td className="py-2 font-mono text-xs whitespace-nowrap text-ink-2 tabular">{u.waId ? `+${u.waId}` : <span className="text-ink-3">No valid number</span>}</td>
                        <td className="hidden py-2 text-ink-2 sm:table-cell">{u.city || '—'}</td>
                        <td className="hidden py-2 md:table-cell">
                          <span className="text-ink-2">{u.accountType === 'business' ? u.businessName || 'Business' : 'Personal'}</span>
                        </td>
                        <td className="hidden py-2 pr-4 text-xs text-ink-3 lg:table-cell">{formatDate(u.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={page} pageSize={PAGE_SIZE} total={users.data.total} onChange={setPage} />
            </>
          )}
        </Card>
      )}
      {open && <CustomerModal customer={open} onClose={() => setOpen(null)} />}
    </>
  );
}

const serviceName = (s) => (typeof s === 'string' ? s : s?.name || s?.serviceName || s?.title || '');

function CustomerModal({ customer: u, onClose }) {
  const orders = useAsync(() => companyService.userOrders(u.id, 'recent'), [u.id]);
  const details = [
    ['WhatsApp', u.waId ? `+${u.waId}` : 'No valid number'],
    ['Phone as saved', u.phone || '—'],
    ['Email', u.email || '—'],
    ['Address', [u.address, u.city, u.state, u.pincode].filter(Boolean).join(', ') || '—'],
    ['Joined', formatDate(u.createdAt)],
  ];
  return (
    <Modal open onClose={onClose} size="lg">
      <Modal.Header title={u.name} description={u.accountType === 'business' ? u.businessName || 'Business account' : 'Personal account'} />
      <Modal.Body className="flex flex-col gap-5">
        <dl className="divide-y divide-line text-sm">
          {details.map(([k, v]) => (
            <div key={k} className="flex gap-4 py-2">
              <dt className="w-32 shrink-0 text-ink-3">{k}</dt>
              <dd className="min-w-0 text-ink">{v}</dd>
            </div>
          ))}
        </dl>
        <div>
          <p className="mb-2 text-[13px] font-medium text-ink">Recent orders</p>
          {orders.error ? (
            <ErrorState error={orders.error} onRetry={orders.reload} what="orders" />
          ) : !orders.data ? (
            <SkeletonText lines={3} label="Loading orders" />
          ) : orders.data.length === 0 ? (
            <p className="rounded-control bg-raised/60 px-3 py-4 text-center text-[13px] text-ink-3">No orders yet</p>
          ) : (
            <ul className="divide-y divide-line rounded-control border border-line text-[13px]">
              {orders.data.map((o) => (
                <li key={o.id} className="flex flex-wrap items-start justify-between gap-2 px-3 py-2">
                  <span className="min-w-0">
                    <span className="font-mono text-xs text-ink">{o.orderId}</span>
                    <span className="block text-ink-2">
                      {[o.brand, o.model].filter(Boolean).join(' ')}
                      {o.services.length > 0 && ` · ${o.services.map(serviceName).filter(Boolean).join(', ')}`}
                    </span>
                    <span className="block text-xs text-ink-3">{[o.preferredDate && formatDate(o.preferredDate), o.preferredTime].filter(Boolean).join(' · ')}</span>
                  </span>
                  <Badge tone={o.status === 'Cancelled' ? 'neutral' : o.status === 'Completed' ? 'outline' : 'info'}>{o.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Button onClick={onClose}>Close</Button>
      </Modal.Footer>
    </Modal>
  );
}
