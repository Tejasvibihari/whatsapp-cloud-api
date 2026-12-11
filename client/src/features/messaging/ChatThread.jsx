import { Fragment, useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Avatar, Badge, Button, SkeletonText } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { formatDate } from '@/utils/format';
import { MessageBubble } from './MessageBubble';
import { Composer } from './Composer';
import { TemplatePicker } from './TemplatePicker';

const hoursLeft = (iso) => Math.max(0, Math.floor((new Date(iso).getTime() - Date.now()) / 3600000));

function WindowBadge({ expiresAt }) {
  const open = expiresAt && new Date(expiresAt) > new Date();
  return open ? (
    <Badge tone="accent" dot>
      Window open · {hoursLeft(expiresAt)}h left
    </Badge>
  ) : (
    <Badge tone="warning" dot>
      Window closed
    </Badge>
  );
}

/** Right pane: header, message history grouped by day, composer. */
export function ChatThread({ thread, loading, error, onRetry, onBack, onSendText, onSendTemplate }) {
  const scrollRef = useRef(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const messages = thread?.messages ?? [];

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, thread?.id]);

  const windowOpen = Boolean(thread?.windowExpiresAt && new Date(thread.windowExpiresAt) > new Date());

  return (
    <section aria-label={thread ? `Conversation with ${thread.name}` : 'Conversation'} className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line bg-surface px-3 sm:px-4">
        <Button variant="ghost" size="sm" iconOnly icon={ArrowLeft} aria-label="Back to conversations" onClick={onBack} className="md:hidden" />
        {thread ? (
          <>
            <Avatar name={thread.name} size="md" />
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-sm font-medium text-ink">{thread.name}</h2>
              <p className="font-mono text-xs text-ink-3 tabular">{thread.phone}</p>
            </div>
            <div className="hidden flex-col items-end gap-1 sm:flex">
              <WindowBadge expiresAt={thread.windowExpiresAt} />
              <span className="text-xs text-ink-3">{thread.assignee ? `Assigned to ${thread.assignee}` : 'Unassigned'}</span>
            </div>
          </>
        ) : (
          <SkeletonText lines={2} className="w-40" label="Loading conversation" />
        )}
      </header>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto bg-canvas px-3 py-4 sm:px-6">
        {error && <ErrorState error={error} onRetry={onRetry} what="this conversation" />}
        {loading && !thread && <SkeletonText lines={5} className="mx-auto max-w-md pt-8" />}
        <ol aria-label="Messages" className="flex flex-col gap-2">
          {messages.map((m, i) => {
            const day = formatDate(m.at);
            const newDay = i === 0 || formatDate(messages[i - 1].at) !== day;
            return (
              <Fragment key={m.id}>
                {newDay && (
                  <li className="my-2 flex justify-center" aria-hidden="true">
                    <span className="rounded-tag bg-surface px-2 py-0.5 font-mono text-[11px] text-ink-3 shadow-hairline">{day}</span>
                  </li>
                )}
                <MessageBubble message={m} />
              </Fragment>
            );
          })}
        </ol>
      </div>

      {thread && (
        <>
          <Composer
            key={thread.id}
            windowOpen={windowOpen}
            windowExpiresAt={thread.windowExpiresAt}
            onSendText={onSendText}
            onOpenTemplates={() => setPickerOpen(true)}
          />
          <TemplatePicker open={pickerOpen} onClose={() => setPickerOpen(false)} contactName={thread.name} onSend={onSendTemplate} />
        </>
      )}
    </section>
  );
}
