import { useEffect, useRef, useState } from 'react';
import { AlertCircle, FileText, Headphones, Plus, SendHorizontal, X } from 'lucide-react';
import { cn } from '@/utils/cn';
import { MEDIA_KINDS, fileExtension, formatBytes } from './media';

function DocumentCard({ item, large }) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3 text-center', large ? 'p-8' : 'p-1')}>
      <div className={cn('relative flex items-center justify-center rounded-md bg-surface shadow-hairline', large ? 'h-36 w-28' : 'h-full w-full')}>
        <FileText aria-hidden="true" strokeWidth={1.25} className={cn('text-ink-3', large ? 'size-12' : 'size-5')} />
        <span
          className={cn(
            'absolute bottom-2 rounded-tag bg-[#7f66ff] font-semibold text-white',
            large ? 'px-1.5 py-0.5 text-[11px]' : 'bottom-1 px-1 text-[8px]',
          )}
        >
          {fileExtension(item.file.name)}
        </span>
      </div>
      {large && (
        <div>
          <p className="max-w-xs truncate text-sm font-medium text-ink">{item.file.name}</p>
          <p className="mt-0.5 text-xs text-ink-3">
            {formatBytes(item.file.size)} · {fileExtension(item.file.name)}
          </p>
        </div>
      )}
    </div>
  );
}

function BigPreview({ item }) {
  if (item.kind === 'image') return <img src={item.url} alt={item.file.name} className="max-h-full max-w-full rounded-md object-contain shadow-float" />;
  if (item.kind === 'video') return <video src={item.url} controls className="max-h-full max-w-full rounded-md shadow-float" />;
  if (item.kind === 'audio') {
    return (
      <div className="flex w-80 max-w-full flex-col items-center gap-4 rounded-card bg-surface p-6 shadow-float">
        <div className="flex size-16 items-center justify-center rounded-full bg-[#ff7f29] text-white">
          <Headphones aria-hidden="true" className="size-7" strokeWidth={1.75} />
        </div>
        <p className="max-w-full truncate text-sm font-medium text-ink">{item.file.name}</p>
        <audio src={item.url} controls className="w-full" />
      </div>
    );
  }
  return <DocumentCard item={item} large />;
}

function Thumb({ item, active, onSelect, onRemove }) {
  return (
    <div className="group relative shrink-0">
      <button
        type="button"
        onClick={onSelect}
        aria-label={`Show ${item.file.name}`}
        aria-current={active || undefined}
        className={cn(
          'flex size-14 items-center justify-center overflow-hidden rounded-md bg-sunken ring-offset-2 ring-offset-canvas transition-shadow duration-150',
          active ? 'ring-2 ring-accent' : 'ring-1 ring-line hover:ring-line-strong',
        )}
      >
        {item.kind === 'image' ? (
          <img src={item.url} alt="" className="size-full object-cover" />
        ) : item.kind === 'video' ? (
          <video src={item.url} muted className="size-full object-cover" />
        ) : item.kind === 'audio' ? (
          <Headphones aria-hidden="true" className="size-5 text-[#ff7f29]" strokeWidth={1.75} />
        ) : (
          <DocumentCard item={item} />
        )}
        {item.problem && (
          <span className="absolute inset-0 flex items-center justify-center bg-danger/60">
            <AlertCircle aria-hidden="true" className="size-5 text-white" />
          </span>
        )}
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${item.file.name}`}
        className="absolute -top-1.5 -right-1.5 hidden size-5 items-center justify-center rounded-full bg-ink text-surface shadow-hairline group-hover:flex focus:flex"
      >
        <X aria-hidden="true" className="size-3" strokeWidth={2.5} />
      </button>
    </div>
  );
}

/**
 * Full-pane preview of picked files before they go out, like WhatsApp Web:
 * big preview, a caption per file, thumbnails to switch / add / remove, send.
 */
export function AttachmentPreview({ items, onChange, onClose, onAddFiles, onSend }) {
  const [activeKey, setActiveKey] = useState(items[0]?.key);
  const [sending, setSending] = useState(false);
  const addInput = useRef(null);
  const captionRef = useRef(null);

  const active = items.find((a) => a.key === activeKey) ?? items[0];
  const blocked = items.some((a) => a.problem);
  const canCaption = active && active.kind !== 'audio';

  useEffect(() => {
    captionRef.current?.focus();
  }, [active?.key]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !sending && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, sending]);

  if (!active) return null;

  const setCaption = (caption) => onChange(items.map((a) => (a.key === active.key ? { ...a, caption } : a)));
  const remove = (key) => {
    const next = items.filter((a) => a.key !== key);
    releaseAttachments(items.filter((a) => a.key === key));
    if (!next.length) return onClose(true);
    if (key === active.key) setActiveKey(next[0].key);
    onChange(next);
  };

  const send = async () => {
    if (blocked || sending) return;
    setSending(true);
    try {
      await onSend(items);
    } finally {
      setSending(false);
    }
  };

  return (
    <div role="dialog" aria-label="Send files" className="absolute inset-0 z-20 flex animate-fade flex-col bg-canvas">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-raised px-3">
        <button
          type="button"
          onClick={() => onClose()}
          disabled={sending}
          aria-label="Cancel"
          className="flex size-9 items-center justify-center rounded-full text-ink-2 hover:bg-surface hover:text-ink"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
        <p className="min-w-0 flex-1 truncate text-center text-sm font-medium text-ink">{active.file.name}</p>
        <span className="w-9 text-right font-mono text-[11px] text-ink-3 tabular">{formatBytes(active.file.size)}</span>
      </header>

      <div className="flex min-h-0 flex-1 items-center justify-center p-6">
        <BigPreview item={active} />
      </div>

      {active.problem && (
        <p role="alert" className="mx-auto mb-2 flex max-w-lg items-center gap-2 rounded-control bg-danger-soft px-3 py-2 text-xs text-danger-ink">
          <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
          {active.problem}
          {active.kind !== 'document' && ' Send it as a document instead (attach → Document).'}
        </p>
      )}

      <div className="mx-auto w-full max-w-2xl px-4 pb-3">
        {canCaption ? (
          <input
            ref={captionRef}
            value={active.caption}
            maxLength={1024}
            onChange={(e) => setCaption(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Add a caption"
            aria-label={`Caption for ${active.file.name}`}
            className="h-11 w-full rounded-control border-0 bg-surface px-4 text-sm text-ink shadow-hairline placeholder:text-ink-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          />
        ) : (
          <p className="text-center text-xs text-ink-3">Audio files are sent without a caption.</p>
        )}
      </div>

      <footer className="flex shrink-0 items-center gap-3 border-t border-line bg-raised px-4 py-3">
        <div className="flex min-w-0 flex-1 items-center justify-center gap-2.5 overflow-x-auto px-2 py-1.5">
          {items.map((item) => (
            <Thumb key={item.key} item={item} active={item.key === active.key} onSelect={() => setActiveKey(item.key)} onRemove={() => remove(item.key)} />
          ))}
          {items.length < 10 && (
            <>
              <input
                ref={addInput}
                type="file"
                multiple
                hidden
                accept={active.kind === 'document' ? '*/*' : undefined}
                onChange={(e) => {
                  const files = [...(e.target.files || [])];
                  e.target.value = '';
                  if (files.length) onAddFiles(files, { asDocument: active.kind === 'document' });
                }}
              />
              <button
                type="button"
                onClick={() => addInput.current.click()}
                aria-label="Add another file"
                className="flex size-14 shrink-0 items-center justify-center rounded-md border border-dashed border-line-strong text-ink-3 hover:border-ink-3 hover:text-ink"
              >
                <Plus aria-hidden="true" className="size-5" />
              </button>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={send}
          disabled={blocked || sending}
          aria-label={`Send ${items.length} file${items.length === 1 ? '' : 's'}`}
          className="relative flex size-14 shrink-0 items-center justify-center rounded-full bg-accent text-white shadow-float transition-[background-color,transform,opacity] duration-150 hover:bg-accent-hover active:scale-95 disabled:opacity-40"
        >
          <SendHorizontal aria-hidden="true" strokeWidth={2} className="size-6" />
          {items.length > 1 && (
            <span className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-surface font-mono text-[11px] font-semibold text-accent-ink shadow-hairline">
              {items.length}
            </span>
          )}
        </button>
      </footer>
      <p className="sr-only" aria-live="polite">
        {MEDIA_KINDS[active.kind].label} selected
      </p>
    </div>
  );
}
