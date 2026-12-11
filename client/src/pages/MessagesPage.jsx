import { useEffect, useState } from 'react';
import { MessagesSquare } from 'lucide-react';
import { EmptyState, useToast } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { conversationService } from '@/services/conversationService';
import { cn } from '@/utils/cn';
import { ConversationList } from '@/features/messaging/ConversationList';
import { ChatThread } from '@/features/messaging/ChatThread';

export default function MessagesPage() {
  const toast = useToast();
  const [selectedId, setSelectedId] = useState(null);
  const list = useAsync(() => conversationService.list(), []);
  const thread = useAsync(() => (selectedId ? conversationService.get(selectedId) : Promise.resolve(null)), [selectedId]);

  // Clear the unread count locally once a conversation is opened.
  useEffect(() => {
    if (selectedId) list.setData((items) => items?.map((c) => (c.id === selectedId ? { ...c, unread: 0 } : c)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const appendMessage = (message) => {
    thread.setData((t) => ({ ...t, messages: [...t.messages, message] }));
    list.setData((items) =>
      items.map((c) => (c.id === selectedId ? { ...c, lastMessage: message, lastMessageAt: message.at } : c)),
    );
  };

  const send = (fn, failure) => async (payload) => {
    try {
      appendMessage(await fn(selectedId, payload));
    } catch (err) {
      toast.error(failure, { description: err.message });
      throw err;
    }
  };

  const sendTemplate = async (payload) => {
    await send(conversationService.sendTemplate, 'Template not sent')(payload);
    toast.success('Template sent', { description: `${payload.templateName} to ${thread.data.name}` });
  };

  return (
    <div className="-mx-4 -my-6 flex h-[calc(100dvh-3.5rem)] overflow-hidden border-line bg-surface sm:mx-0 sm:my-0 sm:h-[calc(100dvh-6.5rem)] sm:rounded-card sm:border sm:shadow-hairline">
      <aside
        aria-label="Conversation list"
        className={cn('w-full shrink-0 flex-col border-r border-line md:flex md:w-80', selectedId ? 'hidden' : 'flex')}
      >
        <ConversationList
          items={list.data}
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
      </aside>

      <div className={cn('min-w-0 flex-1 flex-col', selectedId ? 'flex' : 'hidden md:flex')}>
        {selectedId ? (
          <ChatThread
            thread={thread.data?.id === selectedId ? thread.data : null}
            loading={thread.loading}
            error={thread.error}
            onRetry={thread.reload}
            onBack={() => setSelectedId(null)}
            onSendText={send(conversationService.sendText, 'Message not sent')}
            onSendTemplate={sendTemplate}
          />
        ) : (
          <div className="flex flex-1 items-center justify-center bg-canvas">
            <EmptyState
              icon={MessagesSquare}
              title="Select a conversation"
              description="Replies go out from +91 80 4718 2290. Free-form replies are allowed for 24 hours after the customer’s last message."
            />
          </div>
        )}
      </div>
    </div>
  );
}
