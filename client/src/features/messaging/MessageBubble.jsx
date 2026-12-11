import { useState } from 'react';
import { Download, FileText, ImageOff, Play } from 'lucide-react';
import { Spinner } from '@/components/ui';
import { DeliveryTicks } from '@/components/common/DeliveryTicks';
import { useMediaUrl } from '@/hooks/useMediaUrl';
import { cn } from '@/utils/cn';
import { formatTime } from '@/utils/format';

const SOURCE_LABELS = { broadcast: 'Broadcast', api: 'Sent via API', bot: 'Bot' };

function MediaFallback({ loading, error, label }) {
  return (
    <div className="flex h-32 w-56 items-center justify-center gap-2 rounded-control bg-sunken text-xs text-ink-3">
      {loading ? <Spinner size="sm" /> : <ImageOff aria-hidden="true" className="size-4" strokeWidth={1.75} />}
      {loading ? `Loading ${label}` : error ? `${label} unavailable` : label}
    </div>
  );
}

function ImageMedia({ media, sticker }) {
  const { url, loading, error } = useMediaUrl(media.id);
  if (!url) return <MediaFallback loading={loading} error={error} label={sticker ? 'sticker' : 'photo'} />;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="block">
      <img
        src={url}
        alt={media.caption || (sticker ? 'Sticker' : 'Photo from customer')}
        className={cn('rounded-control object-cover', sticker ? 'size-32 bg-transparent' : 'max-h-72 w-full max-w-64')}
      />
    </a>
  );
}

/** Audio and video only download when asked; voice notes load straight away because they are small. */
function PlayableMedia({ media, kind, autoLoad }) {
  const [requested, setRequested] = useState(autoLoad);
  const { url, loading, error } = useMediaUrl(media.id, requested);
  if (url) {
    return kind === 'video' ? (
      <video src={url} controls className="max-h-72 w-full max-w-64 rounded-control" />
    ) : (
      <audio src={url} controls className="w-60 max-w-full" />
    );
  }
  if (!requested) {
    return (
      <button
        type="button"
        onClick={() => setRequested(true)}
        className="flex items-center gap-2 rounded-control bg-sunken px-3 py-2 text-xs text-ink-2 hover:text-ink"
      >
        <Play aria-hidden="true" className="size-4" strokeWidth={1.75} />
        {kind === 'video' ? 'Load video' : 'Load audio'}
      </button>
    );
  }
  return <MediaFallback loading={loading} error={error} label={kind} />;
}

function DocumentMedia({ media }) {
  const [requested, setRequested] = useState(false);
  const { url, loading, error } = useMediaUrl(media.id, requested);
  const name = media.filename || 'Document';
  const className = 'flex w-60 max-w-full items-center gap-2 rounded-control bg-sunken px-3 py-2 text-left text-xs text-ink';

  if (url) {
    return (
      <a href={url} download={name} className={className}>
        <FileText aria-hidden="true" className="size-5 shrink-0 text-ink-3" strokeWidth={1.5} />
        <span className="min-w-0 flex-1 truncate">{name}</span>
        <Download aria-hidden="true" className="size-4 shrink-0 text-accent" strokeWidth={1.75} />
      </a>
    );
  }
  return (
    <button type="button" onClick={() => setRequested(true)} className={className} disabled={loading}>
      <FileText aria-hidden="true" className="size-5 shrink-0 text-ink-3" strokeWidth={1.5} />
      <span className="min-w-0 flex-1 truncate">{name}</span>
      {loading ? <Spinner size="sm" /> : <Download aria-hidden="true" className="size-4 shrink-0 text-ink-3" strokeWidth={1.75} />}
      {error && <span className="sr-only">Download failed, try again</span>}
    </button>
  );
}

function Media({ message }) {
  const { media, type } = message;
  if (type === 'image') return <ImageMedia media={media} />;
  if (type === 'sticker') return <ImageMedia media={media} sticker />;
  if (type === 'video') return <PlayableMedia media={media} kind="video" />;
  if (type === 'audio') return <PlayableMedia media={media} kind="audio" autoLoad />;
  if (type === 'document') return <DocumentMedia media={media} />;
  return null;
}

/** One message. Outbound bubbles sit right on the accent tint and carry delivery ticks. */
export function MessageBubble({ message }) {
  const out = message.direction === 'out';
  const failed = message.status === 'failed';

  if (message.type === 'reaction') {
    return (
      <li className={cn('flex', out ? 'justify-end' : 'justify-start')}>
        <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs text-ink-3 shadow-hairline">
          {message.body} · <time dateTime={message.at}>{formatTime(message.at)}</time>
        </span>
      </li>
    );
  }

  // For media the text is the caption (or a label such as "Photo" used in the inbox list).
  const text = message.media ? message.media.caption : message.body;
  const sourceLabel = out ? SOURCE_LABELS[message.source] : null;

  return (
    <li className={cn('flex flex-col', out ? 'items-end' : 'items-start')}>
      <div
        className={cn(
          'max-w-[85%] rounded-card px-3 pt-2 pb-1.5 text-sm leading-5 shadow-hairline sm:max-w-[70%]',
          out ? 'rounded-tr-tag bg-accent-soft text-ink' : 'rounded-tl-tag bg-surface text-ink',
          failed && 'ring-1 ring-danger/40',
        )}
      >
        {(message.type === 'template' || sourceLabel) && (
          <p className="mb-1 flex items-center gap-1.5 font-mono text-[11px] text-accent-ink">
            {message.type === 'template' && <FileText aria-hidden="true" className="size-3" strokeWidth={1.75} />}
            {[message.templateName, sourceLabel].filter(Boolean).join(' · ')}
          </p>
        )}
        {message.type === 'button_reply' && <p className="mb-0.5 text-[11px] text-ink-3">Tapped a quick reply</p>}
        {message.media && (
          <div className={cn(text && 'mb-1.5')}>
            <Media message={message} />
          </div>
        )}
        {text && <p className="break-words whitespace-pre-line">{text}</p>}
        <p className="mt-1 flex items-center justify-end gap-1 font-mono text-[11px] text-ink-3 tabular">
          <time dateTime={message.at}>{formatTime(message.at)}</time>
          {out && <DeliveryTicks status={message.status} />}
        </p>
      </div>
      {failed && message.error && <p className="mt-1 max-w-[85%] text-xs text-danger-ink sm:max-w-[70%]">{message.error}</p>}
    </li>
  );
}
