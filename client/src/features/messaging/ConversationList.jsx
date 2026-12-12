import { Inbox, MessageSquarePlus, Phone } from 'lucide-react';
import { Avatar, Button, EmptyState, Skeleton } from '@/components/ui';
import { DeliveryTicks } from '@/components/common/DeliveryTicks';
import { ErrorState } from '@/components/common/ErrorState';
import { SearchInput } from '@/components/common/SearchInput';
import { cn } from '@/utils/cn';
import { useAccounts } from '@/hooks/useAccounts';
import { PURPOSES } from '@/services/accountService';
import { formatRelative } from '@/utils/format';

const LIVE = {
  live: { label: 'Live', dot: 'bg-accent', hint: 'New messages appear instantly.' },
  connecting: { label: 'Connecting', dot: 'bg-ink-3', hint: 'Connecting to live updates…' },
  reconnecting: { label: 'Reconnecting', dot: 'bg-warning', hint: 'Live updates paused. Reconnecting…' },
};

function LiveIndicator({ status }) {
  const s = LIVE[status] ?? LIVE.connecting;
  return (
    <span role="status" title={s.hint} className="inline-flex items-center gap-1.5 text-xs text-ink-3">
      <span aria-hidden="true" className={cn('size-1.5 rounded-full', s.dot)} />
      {s.label}
    </span>
  );
}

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
            <span className={cn('ml-auto shrink-0 font-mono text-[11px] tabular', c.unread > 0 ? 'text-accent-ink' : 'text-ink-3')}>
              {c.lastMessageAt ? formatRelative(c.lastMessageAt) : ''}
            </span>
          </span>
          <span className="mt-0.5 flex items-center gap-1.5">
            {last?.direction === 'out' && <DeliveryTicks status={last.status} />}
            <span className={cn('truncate text-[13px]', c.unread > 0 ? 'text-ink' : 'text-ink-3')}>
              {last ? last.body : 'No messages yet'}
            </span>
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

/** Left pane: live, searchable list of conversations. */
export function ConversationList({
  items,
  loading,
  error,
  onRetry,
  selectedId,
  onSelect,
  query,
  onQueryChange,
  hasMore,
  loadingMore,
  onLoadMore,
  liveStatus,
  onNewChat,
}) {
  const unreadChats = (items ?? []).filter((c) => c.unread > 0).length;
  const { activeMeta, activeNumber } = useAccounts();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-2 border-b border-line p-3">
        <div className="flex items-center gap-2">
          <h1 className="text-sm font-medium text-ink">Inbox</h1>
          {unreadChats > 0 && <span className="font-mono text-xs text-ink-3 tabular">{unreadChats} unread</span>}
          <span className="ml-auto flex items-center gap-2">
            <LiveIndicator status={liveStatus} />
            <Button size="sm" variant="ghost" iconOnly icon={MessageSquarePlus} aria-label="New chat" onClick={onNewChat} />
          </span>
        </div>
        {activeNumber && (
          <p className="flex items-center gap-1.5 rounded-control bg-raised px-2.5 py-1.5 text-xs text-ink-2" title="Change the number in the top bar">
            <span aria-hidden="true" className={cn('size-1.5 shrink-0 rounded-full', (PURPOSES[activeNumber.purpose] ?? PURPOSES.general).dot)} />
            <Phone aria-hidden="true" className="size-3 shrink-0 text-ink-3" />
            <span className="font-mono text-ink tabular">{activeNumber.displayNumber}</span>
            {activeNumber.name && <span className="truncate">· {activeNumber.name}</span>}
            <span className="ml-auto truncate text-ink-3">{activeMeta?.name}</span>
          </p>
        )}
        <SearchInput
          label="Search conversations"
          placeholder="Name or number"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          className="sm:w-full"
        />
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
        {items && !error && items.length === 0 && (
          <EmptyState
            icon={Inbox}
            title={query ? 'No matches' : 'No conversations yet'}
            description={
              query
                ? `Nothing matches “${query}”.`
                : 'When a customer messages your WhatsApp number, the chat appears here instantly.'
            }
            action={
              !query && (
                <Button size="sm" icon={MessageSquarePlus} onClick={onNewChat}>
                  Start a chat
                </Button>
              )
            }
          />
        )}
        <ul aria-label="Conversations" className="flex flex-col gap-0.5">
          {(items ?? []).map((c) => (
            <Row key={c.id} c={c} active={c.id === selectedId} onSelect={onSelect} />
          ))}
        </ul>
        {hasMore && (
          <div className="flex justify-center p-2">
            <Button size="sm" variant="ghost" loading={loadingMore} onClick={onLoadMore}>
              Load more
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
