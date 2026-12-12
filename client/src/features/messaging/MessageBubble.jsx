import { useState } from 'react';
import { Download, FileText, ImageOff, MapPin, MessageCircle, Play, UserRound } from 'lucide-react';
import { Spinner } from '@/components/ui';
import { DeliveryTicks } from '@/components/common/DeliveryTicks';
import { useMediaUrl } from '@/hooks/useMediaUrl';
import { cn } from '@/utils/cn';
import { formatTime } from '@/utils/format';
import { fileExtension, formatBytes, mapsUrl, osmEmbedUrl } from './media';

const SOURCE_LABELS = { broadcast: 'Broadcast', api: 'Sent via API', bot: 'Bot' };

function MediaFallback({ loading, error, label }) {
  return (
    <div className="flex h-32 w-56 items-center justify-center gap-2 rounded-control bg-sunken text-xs text-ink-3">
      {loading ? <Spinner size="sm" /> : <ImageOff aria-hidden="true" className="size-4" strokeWidth={1.75} />}
      {loading ? `Loading ${label}` : error ? `${label} unavailable` : label}
    </div>
  );
}

/** A just-sent file shows from its local copy; everything else downloads through the API. */
function useBubbleMedia(media, enabled = true) {
  const remote = useMediaUrl(media.localUrl ? null : media.id, enabled);
  return media.localUrl ? { url: media.localUrl, loading: false, error: null } : remote;
}

function UploadOverlay({ progress }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 rounded-control bg-ink/35 text-white">
      <Spinner size="md" label="Uploading" />
      {Number.isFinite(progress) && <span className="font-mono text-[11px] tabular">{progress}%</span>}
    </div>
  );
}

function ImageMedia({ media, sticker, uploading, progress, out }) {
  const { url, loading, error } = useBubbleMedia(media);
  if (!url) return <MediaFallback loading={loading} error={error} label={sticker ? 'sticker' : 'photo'} />;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="relative block">
      <img
        src={url}
        alt={media.caption || (sticker ? 'Sticker' : out ? 'Photo' : 'Photo from customer')}
        className={cn('rounded-control object-cover', sticker ? 'size-32 bg-transparent' : 'max-h-80 w-full max-w-72')}
      />
      {uploading && <UploadOverlay progress={progress} />}
    </a>
  );
}

/** Audio and video only download when asked; voice notes load straight away because they are small. */
function PlayableMedia({ media, kind, autoLoad, uploading, progress }) {
  const [requested, setRequested] = useState(autoLoad);
  const { url, loading, error } = useBubbleMedia(media, requested);
  if (url) {
    return (
      <div className="relative">
        {kind === 'video' ? (
          <video src={url} controls={!uploading} className="max-h-80 w-full max-w-72 rounded-control" />
        ) : (
          <audio src={url} controls className="w-64 max-w-full" />
        )}
        {uploading && <UploadOverlay progress={progress} />}
      </div>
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

function DocumentMedia({ media, uploading, progress }) {
  const [requested, setRequested] = useState(false);
  const { url, loading, error } = useMediaUrl(media.localUrl || uploading ? null : media.id, requested);
  const name = media.filename || 'Document';
  const ext = fileExtension(name);
  const details = [media.size ? formatBytes(media.size) : null, ext].filter(Boolean).join(' · ');
  const className =
    'flex w-64 max-w-full items-center gap-3 rounded-control bg-ink/[0.04] px-3 py-2.5 text-left text-ink transition-colors duration-150 hover:bg-ink/[0.07]';

  const icon = (
    <span className="relative flex h-10 w-8 shrink-0 items-center justify-center rounded-[4px] bg-surface shadow-hairline">
      <FileText aria-hidden="true" className="size-4 text-ink-3" strokeWidth={1.5} />
      <span className="absolute -bottom-1 rounded-[3px] bg-[#7f66ff] px-1 text-[8px] font-semibold leading-3 text-white">{ext}</span>
    </span>
  );
  const label = (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[13px] font-medium">{name}</span>
      {details && <span className="block text-[11px] text-ink-3">{details}</span>}
    </span>
  );

  if (uploading) {
    return (
      <div className={className}>
        {icon}
        {label}
        <span className="flex items-center gap-1 font-mono text-[11px] text-ink-3 tabular">
          <Spinner size="sm" label="Uploading" />
          {Number.isFinite(progress) && `${progress}%`}
        </span>
      </div>
    );
  }
  if (url) {
    return (
      <a href={url} download={name} className={className}>
        {icon}
        {label}
        <Download aria-hidden="true" className="size-4 shrink-0 text-accent" strokeWidth={1.75} />
      </a>
    );
  }
  return (
    <button type="button" onClick={() => setRequested(true)} className={className} disabled={loading}>
      {icon}
      {label}
      {loading ? <Spinner size="sm" /> : <Download aria-hidden="true" className="size-4 shrink-0 text-ink-3" strokeWidth={1.75} />}
      {error && <span className="sr-only">Download failed, try again</span>}
    </button>
  );
}

/** Map thumbnail + place, opens in Google Maps (WhatsApp shows the same card). */
function LocationCard({ location }) {
  return (
    <a href={mapsUrl(location)} target="_blank" rel="noreferrer" className="block w-64 max-w-full overflow-hidden rounded-control bg-sunken">
      <div className="relative h-36">
        <iframe
          title={`Map of ${location.name || 'shared location'}`}
          src={osmEmbedUrl(location, 0.004)}
          loading="lazy"
          tabIndex={-1}
          className="pointer-events-none size-full border-0"
        />
      </div>
      {location.name || location.address ? (
        <div className="px-2.5 py-2">
          {location.name && <p className="truncate text-[13px] font-medium text-info">{location.name}</p>}
          {location.address && <p className="line-clamp-2 text-[12px] text-ink-3">{location.address}</p>}
        </div>
      ) : (
        <p className="flex items-center gap-1.5 px-2.5 py-2 font-mono text-[11px] text-ink-3 tabular">
          <MapPin aria-hidden="true" className="size-3.5 text-[#1fa855]" />
          {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
        </p>
      )}
    </a>
  );
}

function ContactCards({ contacts }) {
  return (
    <ul className="flex w-64 max-w-full flex-col divide-y divide-line overflow-hidden rounded-control bg-ink/[0.04]">
      {contacts.map((c, i) => {
        const phone = c.phones[0];
        const digits = phone?.replace(/\D/g, '');
        return (
          <li key={`${c.name}-${i}`}>
            <div className="flex items-center gap-3 px-3 py-2.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#dfe5e7] text-white">
                <UserRound aria-hidden="true" className="size-6" strokeWidth={1.5} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-ink">{c.name}</span>
                {phone && <span className="block truncate font-mono text-[11px] text-ink-3 tabular">{phone}</span>}
              </span>
            </div>
            {digits && (
              <a
                href={`https://wa.me/${digits}`}
                target="_blank"
                rel="noreferrer"
                className="flex h-9 items-center justify-center gap-1.5 border-t border-line text-[13px] font-medium text-info hover:bg-ink/[0.04]"
              >
                <MessageCircle aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
                Message
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Media({ message }) {
  const { media } = message;
  const uploading = message.status === 'queued' && Boolean(media.localUrl || message.uploading);
  const shared = { media, uploading, progress: message.progress, out: message.direction === 'out' };
  // A template's media header has the template as type, so go by the file type there.
  const type = message.type === 'template' ? (media.mimeType || '').split('/')[0].replace('application', 'document') : message.type;
  if (type === 'image') return <ImageMedia {...shared} />;
  if (type === 'sticker') return <ImageMedia {...shared} sticker />;
  if (type === 'video') return <PlayableMedia {...shared} kind="video" />;
  if (type === 'audio') return <PlayableMedia {...shared} kind="audio" autoLoad />;
  return <DocumentMedia {...shared} />;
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
  // Templates keep their text even when they carry a header image.
  const card = message.location || message.contacts;
  const text = card ? null : message.media && message.type !== 'template' ? message.media.caption : message.body;
  const sourceLabel = out ? SOURCE_LABELS[message.source] : null;

  return (
    <li className={cn('flex flex-col', out ? 'items-end' : 'items-start')}>
      <div
        className={cn(
          'max-w-[85%] rounded-card px-3 pt-2 pb-1.5 text-sm leading-5 shadow-hairline sm:max-w-[70%]',
          out ? 'rounded-tr-tag bg-[#d9fdd3] text-ink' : 'rounded-tl-tag bg-surface text-ink',
          (message.media || card) && 'px-1 pt-1',
          failed && 'ring-1 ring-danger/40',
        )}
      >
        {(message.type === 'template' || sourceLabel) && (
          <p className={cn('mb-1 flex items-center gap-1.5 font-mono text-[11px] text-accent-ink', (message.media || card) && 'px-2 pt-1')}>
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
        {message.location && <LocationCard location={message.location} />}
        {message.contacts && <ContactCards contacts={message.contacts} />}
        {text && <p className={cn('break-words whitespace-pre-line', (message.media || card) && 'px-2')}>{text}</p>}
        <p className={cn('mt-1 flex items-center justify-end gap-1 font-mono text-[11px] text-ink-3 tabular', (message.media || card) && 'px-2 pb-0.5')}>
          <time dateTime={message.at}>{formatTime(message.at)}</time>
          {out && <DeliveryTicks status={message.status} />}
        </p>
      </div>
      {failed && message.error && <p className="mt-1 max-w-[85%] text-xs text-danger-ink sm:max-w-[70%]">{message.error}</p>}
    </li>
  );
}
