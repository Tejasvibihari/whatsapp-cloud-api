import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, Upload } from 'lucide-react';
import { Avatar, Badge, Button, SkeletonText } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { formatDate } from '@/utils/format';
import { MessageBubble } from './MessageBubble';
import { useAccounts } from '@/hooks/useAccounts';
import { Composer } from './Composer';
import { TemplatePicker } from './TemplatePicker';
import { AttachmentPreview } from './AttachmentPreview';
import { releaseAttachments, toAttachments } from './media';
import { LocationModal } from './LocationModal';
import { ContactModal } from './ContactModal';

const NEAR_BOTTOM_PX = 120;

const hoursLeft = (iso, now) => Math.max(0, Math.floor((new Date(iso).getTime() - now) / 3600000));

/** Re-renders every minute so the 24h window badge and composer flip on time. */
function useNow(intervalMs = 60000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

function WindowBadge({ expiresAt, now }) {
  const open = expiresAt && new Date(expiresAt).getTime() > now;
  if (open) {
    const h = hoursLeft(expiresAt, now);
    return (
      <Badge tone="accent" dot>
        Window open · {h < 1 ? '<1h' : `${h}h`} left
      </Badge>
    );
  }
  return (
    <Badge tone="warning" dot>
      {expiresAt ? 'Window closed' : 'Template needed'}
    </Badge>
  );
}

/** Right pane: header, message history grouped by day, composer. */
export function ChatThread({
  thread,
  loading,
  error,
  onRetry,
  onBack,
  onSendText,
  onSendTemplate,
  onSendMedia,
  onSendLocation,
  onSendContacts,
  hasMore,
  loadingOlder,
  onLoadOlder,
  onResumeBot,
}) {
  const scrollRef = useRef(null);
  const anchor = useRef({ threadId: null, firstId: null, lastId: null, height: 0, nearBottom: true });
  const [pickerOpen, setPickerOpen] = useState(false);
  const { activeNumber } = useAccounts();
  const [locationOpen, setLocationOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const [showJump, setShowJump] = useState(false);
  const now = useNow();
  const messages = thread?.messages ?? [];
  const firstId = messages[0]?.id ?? null;
  const lastMessage = messages[messages.length - 1];

  // Scroll rules: new chat -> bottom; older page prepended -> keep place;
  // new message -> follow only if already near the bottom (or it is our own).
  useLayoutEffect(() => {
    const el = scrollRef.current;
    const prev = anchor.current;
    if (!el) return;

    if (thread?.id !== prev.threadId) {
      el.scrollTop = el.scrollHeight;
    } else if (firstId !== prev.firstId && lastMessage?.id === prev.lastId) {
      el.scrollTop += el.scrollHeight - prev.height;
    } else if (lastMessage?.id !== prev.lastId) {
      if (prev.nearBottom || lastMessage?.direction === 'out') el.scrollTop = el.scrollHeight;
      else setShowJump(true);
    }
    anchor.current = {
      threadId: thread?.id ?? null,
      firstId,
      lastId: lastMessage?.id ?? null,
      height: el.scrollHeight,
      nearBottom: el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX,
    };
  }, [thread?.id, firstId, lastMessage?.id, lastMessage?.direction]);

  const onScroll = () => {
    const el = scrollRef.current;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    anchor.current.nearBottom = nearBottom;
    anchor.current.height = el.scrollHeight;
    if (nearBottom) setShowJump(false);
    if (el.scrollTop < 40 && hasMore && !loadingOlder) onLoadOlder?.();
  };

  const jumpToLatest = () => {
    const el = scrollRef.current;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    setShowJump(false);
  };

  const windowOpen = Boolean(thread?.windowExpiresAt && new Date(thread.windowExpiresAt).getTime() > now);

  // Attachments belong to one chat: drop them when switching conversations.
  const threadId = thread?.id;
  useEffect(() => {
    setAttachments((items) => {
      releaseAttachments(items);
      return [];
    });
  }, [threadId]);

  const addFiles = (files, options) => setAttachments((items) => [...items, ...toAttachments(files, options)].slice(0, 10));
  const closeAttachments = () =>
    setAttachments((items) => {
      releaseAttachments(items);
      return [];
    });
  const sendAttachments = async (items) => {
    // The page keeps the local preview URLs for the optimistic bubbles, so don't revoke here.
    setAttachments([]);
    await onSendMedia(items);
  };

  const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  const dropProps = windowOpen
    ? {
        onDragEnter: (e) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          dragDepth.current += 1;
          setDragging(true);
        },
        onDragOver: (e) => hasFiles(e) && e.preventDefault(),
        onDragLeave: () => {
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (dragDepth.current === 0) setDragging(false);
        },
        onDrop: (e) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          dragDepth.current = 0;
          setDragging(false);
          const files = [...e.dataTransfer.files];
          if (files.length) addFiles(files);
        },
      }
    : {};

  return (
    <section aria-label={thread ? `Conversation with ${thread.name}` : 'Conversation'} className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line bg-surface px-3 sm:px-4">
        <Button variant="ghost" size="sm" iconOnly icon={ArrowLeft} aria-label="Back to conversations" onClick={onBack} className="md:hidden" />
        {thread ? (
          <>
            <Avatar name={thread.name} size="md" />
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-sm font-medium text-ink">{thread.name}</h2>
              <p className="font-mono text-xs text-ink-3 tabular">
                {thread.phone}
                {activeNumber?.displayNumber && <span className="font-sans"> · on {activeNumber.name || activeNumber.displayNumber}</span>}
              </p>
            </div>
            {thread.botPaused && (
              <div className="flex items-center gap-1.5">
                <Badge tone="info" dot>
                  <span className="hidden sm:inline">Handed to </span>
                  {thread.handoff?.team || 'team'}
                </Badge>
                {onResumeBot && (
                  <Button variant="ghost" size="sm" onClick={onResumeBot} title="Let chatbot flows answer this customer again">
                    Resume bot
                  </Button>
                )}
              </div>
            )}
            <div className="hidden sm:block">
              <WindowBadge expiresAt={thread.windowExpiresAt} now={now} />
            </div>
          </>
        ) : (
          <SkeletonText lines={2} className="w-40" label="Loading conversation" />
        )}
      </header>

      <div className="relative min-h-0 flex-1" {...dropProps}>
        {dragging && (
          <div className="pointer-events-none absolute inset-3 z-30 flex flex-col items-center justify-center gap-2 rounded-panel border-2 border-dashed border-accent bg-accent-soft/90 text-accent-ink">
            <Upload aria-hidden="true" className="size-8" strokeWidth={1.5} />
            <p className="text-sm font-medium">Drop files to send</p>
          </div>
        )}
        {attachments.length > 0 && (
          <AttachmentPreview
            key={threadId}
            items={attachments}
            onChange={setAttachments}
            onClose={closeAttachments}
            onAddFiles={addFiles}
            onSend={sendAttachments}
          />
        )}
        <div ref={scrollRef} onScroll={onScroll} className="h-full overflow-y-auto bg-[#efeae2] px-3 py-4 sm:px-6">
          {error && <ErrorState error={error} onRetry={onRetry} what="this conversation" />}
          {loading && !thread && <SkeletonText lines={5} className="mx-auto max-w-md pt-8" />}
          {thread && hasMore && (
            <div className="mb-3 flex justify-center">
              <Button size="sm" variant="ghost" loading={loadingOlder} onClick={onLoadOlder}>
                Load earlier messages
              </Button>
            </div>
          )}
          {thread && messages.length === 0 && (
            <p className="mx-auto mt-8 max-w-xs text-center text-[13px] text-ink-3">
              No messages yet. Start the conversation with an approved template.
            </p>
          )}
          <ol aria-label="Messages" aria-live="polite" aria-relevant="additions" className="flex flex-col gap-2">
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
        {showJump && (
          <Button
            size="sm"
            variant="secondary"
            icon={ArrowDown}
            onClick={jumpToLatest}
            className="absolute bottom-3 left-1/2 -translate-x-1/2"
          >
            New messages
          </Button>
        )}
      </div>

      {thread && (
        <>
          <div hidden={attachments.length > 0}>
          <Composer
            key={thread.id}
            windowOpen={windowOpen}
            windowExpiresAt={thread.windowExpiresAt}
            onSendText={onSendText}
            onOpenTemplates={() => setPickerOpen(true)}
            onPickFiles={addFiles}
            onOpenLocation={() => setLocationOpen(true)}
            onOpenContact={() => setContactOpen(true)}
          />
          </div>
          <LocationModal open={locationOpen} onClose={() => setLocationOpen(false)} onSend={onSendLocation} />
          <ContactModal open={contactOpen} onClose={() => setContactOpen(false)} onSend={onSendContacts} />
          <TemplatePicker open={pickerOpen} onClose={() => setPickerOpen(false)} contactName={thread.name} onSend={onSendTemplate} />
        </>
      )}
    </section>
  );
}
