import { useState } from 'react';
import { FileText, SendHorizontal } from 'lucide-react';
import { Alert, Button, Textarea } from '@/components/ui';
import { formatRelative } from '@/utils/format';

/**
 * Reply box. Free-form text is only allowed inside WhatsApp's 24-hour customer service window;
 * outside it, the composer explains why and offers a template instead.
 */
export function Composer({ windowOpen, windowExpiresAt, onSendText, onOpenTemplates }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      await onSendText(body);
      setText('');
    } finally {
      setSending(false);
    }
  };

  if (!windowOpen) {
    return (
      <div className="border-t border-line bg-surface p-3">
        <Alert
          variant="warning"
          title="24-hour window closed"
          action={
            <Button size="sm" variant="primary" icon={FileText} onClick={onOpenTemplates}>
              Send template
            </Button>
          }
        >
          {windowExpiresAt
            ? `The customer’s last message was over 24 hours ago (window closed ${formatRelative(windowExpiresAt)}). Only an approved template can reopen the conversation.`
            : 'This customer hasn’t messaged you yet. Start the conversation with an approved template.'}
        </Alert>
      </div>
    );
  }

  return (
    <form
      className="flex items-end gap-2 border-t border-line bg-surface p-3"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <Button variant="ghost" iconOnly icon={FileText} aria-label="Insert a template message" onClick={onOpenTemplates} />
      <Textarea
        label="Message"
        hideLabel
        rows={1}
        maxLength={4096}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            send();
          }
        }}
        placeholder="Write a reply"
        aria-keyshortcuts="Enter"
        className="flex-1"
        textareaClassName="max-h-40 min-h-9 resize-none py-1.5"
      />
      <Button type="submit" variant="primary" iconOnly icon={SendHorizontal} loading={sending} disabled={!text.trim()} aria-label="Send message" />
    </form>
  );
}
