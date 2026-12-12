import { useEffect, useRef, useState } from 'react';
import { MessagesSquare } from 'lucide-react';
import { EmptyState, useToast } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { useInboxStream } from '@/hooks/useInboxStream';
import { conversationService } from '@/services/conversationService';
import { cn } from '@/utils/cn';
import { fillTemplate } from '@/utils/format';
import { ConversationList } from '@/features/messaging/ConversationList';
import { ChatThread } from '@/features/messaging/ChatThread';
import { NewChatModal } from '@/features/messaging/NewChatModal';
import { MEDIA_KINDS } from '@/features/messaging/media';
import { primeMediaUrl } from '@/hooks/useMediaUrl';

const STATUS_RANK = { queued: 0, sent: 1, delivered: 2, read: 3 };
const isTemp = (id) => id.startsWith('tmp_');
const tempId = () => `tmp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

function useDebounced(value, ms) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
}

/**
 * Adds or replaces a message. A server message replaces the optimistic bubble
 * with the same clientRef, and a late HTTP response never downgrades a status
 * the live stream already moved forward (e.g. read -> sent).
 */
function upsertMessage(items, message) {
  const matches = (m) => m.id === message.id || (message.clientRef && m.id === message.clientRef);
  const index = items.findIndex(matches);
  if (index === -1) return [...items, message];

  const existing = items[index];
  let merged =
    existing.status !== 'failed' && message.status !== 'failed' && (STATUS_RANK[existing.status] ?? -1) > (STATUS_RANK[message.status] ?? -1)
      ? { ...message, status: existing.status }
      : message;
  // A file we just sent keeps showing from its local copy (no re-download).
  if (existing.media?.localUrl && merged.media) {
    merged = { ...merged, media: { ...merged.media, localUrl: existing.media.localUrl, size: existing.media.size } };
  }
  const rest = items.filter((m, i) => i === index || !matches(m));
  return rest.map((m, i) => (i === index ? merged : m));
}

export default function MessagesPage() {
  const toast = useToast();
  const [query, setQuery] = useState('');
  const search = useDebounced(query.trim(), 300);
  const [selectedId, setSelectedId] = useState(null);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const busy = useRef({ older: false, more: false });
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;
  const searchRef = useRef(search);
  searchRef.current = search;

  const list = useAsync(() => conversationService.list({ search }), [search]);
  const thread = useAsync(async () => {
    if (!selectedId) return null;
    const [conversation, page] = await Promise.all([
      conversationService.get(selectedId),
      conversationService.messages(selectedId),
    ]);
    return { conversation, items: page.items, hasMore: page.hasMore };
  }, [selectedId]);

  /* ---------------------------------------------------------- state helpers */

  const patchConversations = (fn) => list.setData((d) => (d ? { ...d, items: fn(d.items) } : d));
  const patchThread = (conversationId, fn) =>
    thread.setData((t) => (t && t.conversation.id === conversationId ? fn(t) : t));

  /** Puts the conversation at the top of the inbox (new activity) and refreshes the open header. */
  const bumpConversation = (conversation) => {
    patchConversations((items) => {
      const exists = items.some((c) => c.id === conversation.id);
      // While searching, don't drop unrelated chats into the results.
      if (!exists && searchRef.current) return items;
      return [conversation, ...items.filter((c) => c.id !== conversation.id)];
    });
    patchThread(conversation.id, (t) => ({ ...t, conversation }));
  };

  const markRead = (id) => {
    patchConversations((items) => items.map((c) => (c.id === id ? { ...c, unread: 0 } : c)));
    patchThread(id, (t) => ({ ...t, conversation: { ...t.conversation, unread: 0 } }));
    conversationService.markRead(id).catch(() => {});
  };

  const isViewing = (id) => selectedRef.current === id && document.visibilityState === 'visible';

  /* ------------------------------------------------------------ live events */

  const liveStatus = useInboxStream((type, data) => {
    if (type === 'message') {
      const { conversation, message } = data;
      const viewing = isViewing(conversation.id);
      bumpConversation(viewing && message.direction === 'in' ? { ...conversation, unread: 0 } : conversation);
      patchThread(conversation.id, (t) => ({ ...t, items: upsertMessage(t.items, message) }));
      if (viewing && message.direction === 'in' && conversation.unread > 0) {
        conversationService.markRead(conversation.id).catch(() => {});
      }
    } else if (type === 'status') {
      thread.setData((t) =>
        t ? { ...t, items: t.items.map((m) => (m.id === data.id ? { ...m, status: data.status, error: data.error } : m)) } : t,
      );
      patchConversations((items) =>
        items.map((c) => (c.lastMessage?.id === data.id ? { ...c, lastMessage: { ...c.lastMessage, status: data.status } } : c)),
      );
    } else if (type === 'handoff') {
      // A flow handed the chat to the team, or someone resumed the bot.
      const { conversation } = data;
      patchConversations((items) => items.map((c) => (c.id === conversation.id ? { ...c, botPaused: conversation.botPaused, handoff: conversation.handoff } : c)));
      patchThread(conversation.id, (t) => ({ ...t, conversation: { ...t.conversation, botPaused: conversation.botPaused, handoff: conversation.handoff } }));
    } else if (type === 'read') {
      patchConversations((items) => items.map((c) => (c.id === data.conversationId ? { ...c, unread: 0 } : c)));
    } else if (type === 'resync') {
      // Back online after a drop: fetch whatever arrived meanwhile.
      list.reload();
      if (selectedRef.current) thread.reload();
    }
  });

  // Reading a chat in a background tab shouldn't send blue ticks; do it when the tab is shown.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || !selectedRef.current) return;
      const open = list.data?.items.find((c) => c.id === selectedRef.current);
      if (open?.unread > 0) markRead(open.id);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  });

  /* ---------------------------------------------------------------- actions */

  const select = (id) => {
    setSelectedId(id);
    const c = list.data?.items.find((x) => x.id === id);
    if (c?.unread > 0) markRead(id);
  };

  /** Shows the message at once (clock icon), then swaps in the server copy or marks it failed. */
  const sendOptimistic = async (draft, request) => {
    const conversationId = selectedId;
    const ref = tempId();
    const now = new Date().toISOString();
    const temp = { id: ref, clientRef: ref, direction: 'out', at: now, status: 'queued', source: 'chat', media: null, ...draft };

    patchThread(conversationId, (t) => ({ ...t, items: [...t.items, temp] }));
    const current = list.data?.items.find((c) => c.id === conversationId) ?? thread.data?.conversation;
    if (current) {
      bumpConversation({
        ...current,
        lastMessage: { id: ref, direction: 'out', type: draft.type, body: draft.body, status: 'queued' },
        lastMessageAt: now,
      });
    }

    const onProgress = (progress) =>
      patchThread(conversationId, (t) => ({ ...t, items: t.items.map((m) => (m.id === ref ? { ...m, progress } : m)) }));

    try {
      const message = await request(ref, onProgress);
      // Keep showing the local copy of a file we just sent instead of downloading it again.
      if (draft.media?.localUrl && message.media?.id) primeMediaUrl(message.media.id, draft.media.localUrl);
      patchThread(conversationId, (t) => ({ ...t, items: upsertMessage(t.items, message) }));
      patchConversations((items) =>
        items.map((c) =>
          c.lastMessage?.id === ref ? { ...c, lastMessage: { ...c.lastMessage, id: message.id, status: message.status } } : c,
        ),
      );
    } catch (err) {
      patchThread(conversationId, (t) => ({
        ...t,
        items: t.items.map((m) => (m.id === ref ? { ...m, status: 'failed', error: err.message } : m)),
      }));
      patchConversations((items) =>
        items.map((c) => (c.lastMessage?.id === ref ? { ...c, lastMessage: { ...c.lastMessage, status: 'failed' } } : c)),
      );
      toast.error('Message not sent', { description: err.message });
    }
  };

  const sendText = (body) => {
    const id = selectedId;
    sendOptimistic({ type: 'text', body }, (ref) => conversationService.sendText(id, body, ref));
  };

  /** headerMedia: { type, id, mimeType, filename, localUrl } when the template has an image / video / document header. */
  const sendTemplate = ({ template, values, headerMedia }) => {
    const id = selectedId;
    const preview = fillTemplate(template.body, values);
    const media = headerMedia
      ? { id: `local_${headerMedia.id}`, localUrl: headerMedia.localUrl, mimeType: headerMedia.mimeType, filename: headerMedia.filename }
      : null;
    sendOptimistic({ type: 'template', body: preview, templateName: template.name, media }, (ref) =>
      conversationService.sendTemplate(
        id,
        {
          name: template.name,
          language: template.language,
          variables: values,
          preview,
          headerMedia: headerMedia && { type: headerMedia.type, id: headerMedia.id },
        },
        ref,
      ),
    );
  };

  /** Attachments from the preview pane, sent one after another so they arrive in order. */
  const sendMedia = async (items) => {
    const id = selectedId;
    for (const item of items) {
      const caption = item.kind === 'audio' ? '' : item.caption.trim();
      const label = item.kind === 'document' ? item.file.name : MEDIA_KINDS[item.kind].label;
      await sendOptimistic(
        {
          type: item.kind,
          body: caption || label,
          uploading: true,
          progress: 0,
          media: {
            id: item.key,
            localUrl: item.url,
            mimeType: item.file.type,
            filename: item.kind === 'document' ? item.file.name : null,
            caption: caption || null,
            size: item.file.size,
          },
        },
        (ref, onProgress) => conversationService.sendMedia(id, { file: item.file, kind: item.kind, caption }, ref, onProgress),
      );
    }
  };

  const sendLocation = (location) => {
    const id = selectedId;
    const place = [location.name, location.address].filter(Boolean).join(', ');
    sendOptimistic(
      { type: 'location', body: `Location: ${place ? `${place} ` : ''}(${location.latitude}, ${location.longitude})`, location },
      (ref) => conversationService.sendLocation(id, location, ref),
    );
  };

  const sendContacts = (contacts) => {
    const id = selectedId;
    sendOptimistic(
      {
        type: 'contacts',
        body: `Shared contact: ${contacts.map((c) => c.name).join(', ')}`,
        contacts: contacts.map((c) => ({ name: c.name, phones: [c.phone] })),
      },
      (ref) => conversationService.sendContacts(id, contacts, ref),
    );
  };

  const loadOlder = async () => {
    const t = thread.data;
    if (!t?.hasMore || busy.current.older) return;
    const oldest = t.items.find((m) => !isTemp(m.id));
    if (!oldest) return;
    busy.current.older = true;
    setLoadingOlder(true);
    try {
      const page = await conversationService.messages(t.conversation.id, { before: oldest.id });
      patchThread(t.conversation.id, (cur) => ({
        ...cur,
        items: [...page.items.filter((m) => !cur.items.some((x) => x.id === m.id)), ...cur.items],
        hasMore: page.hasMore,
      }));
    } catch (err) {
      toast.error('Couldn’t load earlier messages', { description: err.message });
    } finally {
      busy.current.older = false;
      setLoadingOlder(false);
    }
  };

  const loadMore = async () => {
    const items = list.data?.items ?? [];
    const before = items[items.length - 1]?.lastMessageAt;
    if (!list.data?.hasMore || !before || busy.current.more) return;
    busy.current.more = true;
    setLoadingMore(true);
    try {
      const page = await conversationService.list({ search, before });
      list.setData((d) =>
        d ? { ...d, items: [...d.items, ...page.items.filter((c) => !d.items.some((x) => x.id === c.id))], hasMore: page.hasMore } : d,
      );
    } catch (err) {
      toast.error('Couldn’t load more conversations', { description: err.message });
    } finally {
      busy.current.more = false;
      setLoadingMore(false);
    }
  };

  const onChatCreated = (conversation) => {
    setNewChatOpen(false);
    setQuery('');
    patchConversations((items) => [conversation, ...items.filter((c) => c.id !== conversation.id)]);
    setSelectedId(conversation.id);
  };

  const open = thread.data?.conversation.id === selectedId ? thread.data : null;

  return (
    <div className="-mx-4 -my-6 flex h-[calc(100dvh-3.5rem)] overflow-hidden border-line bg-surface sm:mx-0 sm:my-0 sm:h-[calc(100dvh-6.5rem)] sm:rounded-card sm:border sm:shadow-hairline">
      <aside
        aria-label="Conversation list"
        className={cn('w-full shrink-0 flex-col border-r border-line md:flex md:w-80', selectedId ? 'hidden' : 'flex')}
      >
        <ConversationList
          items={list.data?.items}
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          selectedId={selectedId}
          onSelect={select}
          query={query}
          onQueryChange={setQuery}
          hasMore={list.data?.hasMore}
          loadingMore={loadingMore}
          onLoadMore={loadMore}
          liveStatus={liveStatus}
          onNewChat={() => setNewChatOpen(true)}
        />
      </aside>

      <div className={cn('min-w-0 flex-1 flex-col', selectedId ? 'flex' : 'hidden md:flex')}>
        {selectedId ? (
          <ChatThread
            thread={open ? { ...open.conversation, messages: open.items } : null}
            loading={thread.loading}
            error={thread.error}
            onRetry={thread.reload}
            onBack={() => setSelectedId(null)}
            onSendText={sendText}
            onSendTemplate={sendTemplate}
            onSendMedia={sendMedia}
            onSendLocation={sendLocation}
            onSendContacts={sendContacts}
            hasMore={open?.hasMore}
            loadingOlder={loadingOlder}
            onLoadOlder={loadOlder}
            onResumeBot={() => conversationService.resumeBot(open.conversation.id).catch(() => {})}
          />
        ) : (
          <div className="flex flex-1 items-center justify-center bg-canvas">
            <EmptyState
              icon={MessagesSquare}
              title="Select a conversation"
              description="Customer messages arrive here in real time. Free-form replies are allowed for 24 hours after the customer’s last message; after that, send an approved template."
            />
          </div>
        )}
      </div>

      <NewChatModal open={newChatOpen} onClose={() => setNewChatOpen(false)} onCreated={onChatCreated} />
    </div>
  );
}
