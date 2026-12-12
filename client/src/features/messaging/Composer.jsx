import { useRef, useState } from 'react';
import { FileText, Headphones, Image as ImageIcon, MapPin, Plus, SendHorizontal, UserRound } from 'lucide-react';
import { Alert, Button, Popover, Spinner } from '@/components/ui';
import { cn } from '@/utils/cn';
import { formatRelative } from '@/utils/format';
import { ACCEPT } from './media';

// Same order and colours as the WhatsApp attach menu.
const ATTACH_ITEMS = [
  { id: 'document', label: 'Document', icon: FileText, color: 'text-[#7f66ff]', accept: ACCEPT.document },
  { id: 'media', label: 'Photos & videos', icon: ImageIcon, color: 'text-[#007bfc]', accept: ACCEPT.media },
  { id: 'audio', label: 'Audio', icon: Headphones, color: 'text-[#ff7f29]', accept: ACCEPT.audio },
  { id: 'location', label: 'Location', icon: MapPin, color: 'text-[#1fa855]' },
  { id: 'contact', label: 'Contact', icon: UserRound, color: 'text-[#009de2]' },
];

function AttachMenu({ onPick, disabled }) {
  return (
    <Popover
      placement="bottom-start"
      role="menu"
      label="Attach"
      panelClassName="min-w-52 p-1.5"
      trigger={({ open, triggerProps }) => (
        <button
          type="button"
          {...triggerProps}
          disabled={disabled}
          aria-label={open ? 'Close attach menu' : 'Attach a file, location or contact'}
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-full text-ink-2 transition-[background-color,transform] duration-200 hover:bg-raised hover:text-ink disabled:opacity-40',
            open && 'bg-raised text-ink',
          )}
        >
          <Plus aria-hidden="true" strokeWidth={2} className={cn('size-5 transition-transform duration-200', open && 'rotate-45')} />
        </button>
      )}
    >
      {(close) => (
        <ul className="flex flex-col">
          {ATTACH_ITEMS.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  close('outside');
                  onPick(item);
                }}
                className="flex h-10 w-full items-center gap-3 rounded-control px-3 text-left text-sm text-ink transition-colors duration-150 hover:bg-raised focus:bg-raised focus:outline-none"
              >
                <item.icon aria-hidden="true" strokeWidth={2} className={cn('size-5', item.color)} />
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Popover>
  );
}

/**
 * Reply bar in the WhatsApp layout: attach (+), template, message box, send.
 * Free-form messages only go out inside the 24-hour customer service window;
 * outside it, the composer explains why and offers a template instead.
 */
export function Composer({ windowOpen, windowExpiresAt, onSendText, onOpenTemplates, onPickFiles, onOpenLocation, onOpenContact }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const fileInput = useRef(null);
  const pending = useRef(null);
  const textRef = useRef(null);

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      await onSendText(body);
      setText('');
      if (textRef.current) textRef.current.style.height = '';
    } finally {
      setSending(false);
    }
  };

  const pick = (item) => {
    if (item.id === 'location') return onOpenLocation();
    if (item.id === 'contact') return onOpenContact();
    pending.current = item.id;
    fileInput.current.accept = item.accept;
    fileInput.current.multiple = item.id !== 'audio';
    fileInput.current.click();
  };

  const onFiles = (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (files.length) onPickFiles(files, { asDocument: pending.current === 'document' });
  };

  // Paste a screenshot straight into the chat, like WhatsApp Web.
  const onPaste = (e) => {
    const files = [...(e.clipboardData?.files || [])];
    if (files.length) {
      e.preventDefault();
      onPickFiles(files, { asDocument: false });
    }
  };

  const autoGrow = (el) => {
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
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
      className="flex items-end gap-1 border-t border-line bg-raised px-2 py-2 sm:px-3"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <input ref={fileInput} type="file" hidden onChange={onFiles} />
      <AttachMenu onPick={pick} />
      <button
        type="button"
        onClick={onOpenTemplates}
        aria-label="Send a template message"
        title="Templates"
        className="flex size-9 shrink-0 items-center justify-center rounded-full text-ink-2 transition-colors duration-150 hover:bg-surface hover:text-ink"
      >
        <FileText aria-hidden="true" strokeWidth={1.75} className="size-5" />
      </button>

      <label className="sr-only" htmlFor="composer-text">
        Message
      </label>
      <textarea
        id="composer-text"
        ref={textRef}
        rows={1}
        maxLength={4096}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          autoGrow(e.target);
        }}
        onPaste={onPaste}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            send();
          }
        }}
        placeholder="Type a message"
        aria-keyshortcuts="Enter"
        className="mx-1 max-h-40 min-h-10 flex-1 resize-none rounded-[20px] border-0 bg-surface px-4 py-2.5 text-sm leading-5 text-ink shadow-hairline placeholder:text-ink-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
      />

      <button
        type="submit"
        disabled={!text.trim() || sending}
        aria-label="Send message"
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-white transition-[background-color,opacity,transform] duration-150 hover:bg-accent-hover active:scale-95 disabled:opacity-40"
      >
        {sending ? <Spinner size="sm" label="Sending" /> : <SendHorizontal aria-hidden="true" strokeWidth={2} className="size-[18px]" />}
      </button>
    </form>
  );
}
