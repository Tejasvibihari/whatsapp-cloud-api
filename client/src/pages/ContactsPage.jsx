import { useMemo, useState } from 'react';
import { Contact, MoreHorizontal, Plus, Trash2 } from 'lucide-react';
import { Avatar, Badge, Button, Card, ConfirmDialog, DataTable, Dropdown, EmptyState, PageHeader, Select, useToast } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { SearchInput } from '@/components/common/SearchInput';
import { useAccess } from '@/hooks/useAccess';
import { useAsync } from '@/hooks/useAsync';
import { contactService } from '@/services/contactService';
import { formatNumber, formatRelative } from '@/utils/format';
import { AddContactModal } from '@/features/contacts/AddContactModal';

export default function ContactsPage() {
  const toast = useToast();
  const { can } = useAccess();
  const contacts = useAsync(() => contactService.list(), []);
  const tags = useAsync(() => contactService.tags(), []);
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState('');
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qd = q.replace(/\D/g, '');
    return (contacts.data ?? []).filter(
      (c) => (!tag || c.tags.includes(tag)) && (!q || c.name.toLowerCase().includes(q) || (qd && c.phone.replace(/\D/g, '').includes(qd))),
    );
  }, [contacts.data, query, tag]);

  const remove = async () => {
    setBusy(true);
    try {
      await contactService.remove(deleting.id);
      contacts.setData((list) => list.filter((c) => c.id !== deleting.id));
      toast.success('Contact deleted', { description: deleting.name });
      setDeleting(null);
    } catch (err) {
      toast.error('Contact not deleted', { description: err.message });
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    {
      key: 'name', header: 'Name', sortable: true,
      render: (c) => (
        <span className="flex min-w-44 items-center gap-3">
          <Avatar name={c.name} size="sm" />
          <span className="font-medium text-ink">{c.name}</span>
        </span>
      ),
    },
    { key: 'phone', header: 'WhatsApp number', render: (c) => <span className="font-mono text-[13px] whitespace-nowrap text-ink-2 tabular">{c.phone}</span> },
    {
      key: 'tags', header: 'Tags', hideBelow: 'md',
      render: (c) => (c.tags.length ? <span className="flex flex-wrap gap-1">{c.tags.map((t) => <Badge key={t} tone="outline">{t}</Badge>)}</span> : <span className="text-ink-3">—</span>),
    },
    { key: 'optedIn', header: 'Opt-in', sortable: true, hideBelow: 'sm', sortValue: (c) => (c.optedIn ? 1 : 0), render: (c) => (c.optedIn ? <Badge tone="accent" dot>Opted in</Badge> : <Badge tone="neutral" dot>Opted out</Badge>) },
    { key: 'lastMessageAt', header: 'Last message', sortable: true, hideBelow: 'lg', sortValue: (c) => (c.lastMessageAt ? new Date(c.lastMessageAt).getTime() : 0), render: (c) => <span className="text-[13px] text-ink-2">{formatRelative(c.lastMessageAt)}</span> },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, align: 'right',
      render: (c) => (
        <Dropdown
          label={`Actions for ${c.name}`}
          items={[{ id: 'delete', label: 'Delete contact', icon: Trash2, tone: 'danger', disabled: !can('contacts.delete'), onSelect: () => setDeleting(c) }]}
          trigger={({ triggerProps }) => <Button {...triggerProps} variant="ghost" size="sm" iconOnly icon={MoreHorizontal} aria-label={`Actions for ${c.name}`} />}
        />
      ),
    },
  ];

  const addButton = <Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>Add contact</Button>;
  const filtered = Boolean(query || tag);

  return (
    <>
      <PageHeader
        description="People who can receive messages from this business. Tags decide who gets each broadcast."
        meta={contacts.data && <span className="font-mono tabular">{formatNumber(contacts.data.length)} contacts</span>}
        actions={addButton}
      />
      {contacts.error ? (
        <ErrorState error={contacts.error} onRetry={contacts.reload} what="contacts" />
      ) : (
        <Card flush>
          <div className="flex flex-col gap-2 border-b border-line p-4 sm:flex-row">
            <SearchInput label="Search contacts" placeholder="Name or number" value={query} onChange={(e) => setQuery(e.target.value)} />
            <Select label="Tag" hideLabel placeholder="All tags" options={(tags.data ?? []).map((t) => ({ value: t, label: t }))} value={tag} onChange={(e) => setTag(e.target.value)} className="sm:w-48" />
            {filtered && (
              <Button variant="ghost" onClick={() => { setQuery(''); setTag(''); }}>
                Clear filters
              </Button>
            )}
          </div>
          <DataTable
            caption="Contacts"
            columns={columns}
            data={rows}
            loading={contacts.loading}
            pageSize={10}
            initialSort={{ key: 'lastMessageAt', dir: 'desc' }}
            emptyState={
              <EmptyState
                icon={Contact}
                title={filtered ? 'No contacts match' : 'No contacts yet'}
                description={filtered ? 'Try a different name, number or tag.' : 'Add the people who opted in to hear from you on WhatsApp.'}
                action={!filtered && addButton}
              />
            }
          />
        </Card>
      )}
      <AddContactModal open={adding} onClose={() => setAdding(false)} tags={tags.data ?? []} onCreated={(c) => contacts.setData((list) => [c, ...list])} />
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this contact?"
        description={deleting && `${deleting.name} (${deleting.phone}) will be removed from contacts and every tag. Their message history stays in Messages.`}
        confirmLabel="Delete contact"
        loading={busy}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}
