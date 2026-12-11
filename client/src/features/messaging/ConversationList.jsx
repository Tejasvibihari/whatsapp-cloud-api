import { useMemo, useState } from 'react';
import { Inbox } from 'lucide-react';
import { Avatar, EmptyState, Skeleton } from '@/components/ui';
import { DeliveryTicks } from '@/components/common/DeliveryTicks';
import { ErrorState } from '@/components/common/ErrorState';
import { SearchInput } from '@/components/common/SearchInput';
import { cn } from '@/utils/cn';
import { formatRelative } from '@/utils/format';

function Row({ c, active, onSelect }) {
  const last = c.lastMessage;
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(c.id)}
        aria-current={active ? 'true' : undefined}
        className={cn(
          'flex w-full items-start gap-3 rounded-control px-3 py-2.5 text-left transition-colors duration-150',
          active ? 'bg-raised shadow-[inset_0_0_0_1px_var(--color-line)]' : 'hover:bg-canvas',
        )}
      >
        <Avatar name={c.name} size="md" />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className={cn('truncate text-sm text-ink', c.unread > 0 && 'font-medium')}>{c.name}</span>
            <span className="ml-auto shrink-0 font-mono text-[11px] text-ink-3 tabular">{formatRelative(c.lastMessageAt)}</span>
          </span>
          <span className="mt-0.5 flex items-center gap-1.5">
            {last.direction === 'out' && <DeliveryTicks status={last.status} />}
            <span className={cn('truncate text-[13px]', c.unread > 0 ? 'text-ink' : 'text-ink-3')}>{last.body}</span>
            {c.unread > 0 && (
              <span className="ml-auto flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded-full bg-accent px-1 font-mono text-[11px] text-white tabular">
                <span className="sr-only">Unread: </span>
                {c.unread}
              </span>
            )}
          </span>
        </span>
      </button>
    </li>
  );
}

/** Left pane: searchable list of conversations. */
export function ConversationList({ items, loading, error, onRetry, selectedId, onSelect }) {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items ?? [];
    return (items ?? []).filter((c) => c.name.toLowerCase().includes(q) || c.phone.replace(/\s/g, '').includes(q.replace(/\s/g, '')));
  }, [items, query]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-line p-3">
        <SearchInput label="Search conversations" placeholder="Name or number" value={query} onChange={(e) => setQuery(e.target.value)} className="sm:w-full" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {error && <ErrorState error={error} onRetry={onRetry} what="conversations" className="m-1" />}
        {loading && !items && (
          <div role="status" className="flex flex-col gap-1">
            <span className="sr-only">Loading conversations</span>
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="flex gap-3 px-3 py-2.5">
                <Skeleton className="size-9 rounded-full" />
                <div className="flex flex-1 flex-col gap-2 pt-1">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            ))}
          </div>
        )}
        {!loading && !error && filtered.length === 0 && (
          <EmptyState icon={Inbox} title={query ? 'No matches' : 'No conversations yet'} description={query ? `Nothing matches “${query}”.` : 'Messages from customers appear here.'} />
        )}
        <ul aria-label="Conversations" className="flex flex-col gap-0.5">
          {filtered.map((c) => (
            <Row key={c.id} c={c} active={c.id === selectedId} onSelect={onSelect} />
          ))}
        </ul>
      </div>
    </div>
  );
}
