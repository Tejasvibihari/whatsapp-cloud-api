import { CornerDownLeft, FileText, Image as ImageIcon, Play } from 'lucide-react';
import { fillTemplate } from '@/utils/format';
import { cn } from '@/utils/cn';

const MEDIA_ICONS = { IMAGE: ImageIcon, VIDEO: Play, DOCUMENT: FileText };

/** Image / video / document header as WhatsApp draws it above the text. */
export function MediaHeader({ format, url, filename }) {
  const Icon = MEDIA_ICONS[format] ?? ImageIcon;
  if (format === 'IMAGE' && url) return <img src={url} alt="" className="aspect-[1.91/1] w-full rounded-control object-cover" />;
  if (format === 'VIDEO' && url) {
    return (
      <div className="relative">
        <video src={url} muted className="aspect-[1.91/1] w-full rounded-control bg-ink object-cover" />
        <span className="absolute inset-0 m-auto flex size-10 items-center justify-center rounded-full bg-ink/50 text-white">
          <Play aria-hidden="true" className="size-5 fill-current" />
        </span>
      </div>
    );
  }
  if (format === 'DOCUMENT') {
    return (
      <div className="flex items-center gap-2 rounded-control bg-sunken px-3 py-2.5">
        <FileText aria-hidden="true" className="size-6 text-[#e5252a]" strokeWidth={1.5} />
        <span className="truncate text-[13px] text-ink">{filename || 'Document.pdf'}</span>
      </div>
    );
  }
  return (
    <div className="flex aspect-[1.91/1] w-full items-center justify-center rounded-control bg-[#d1d7db] text-white">
      <Icon aria-hidden="true" className="size-10" strokeWidth={1.5} />
    </div>
  );
}

/**
 * How a template renders on the customer's phone: header, body, footer, quick-reply buttons.
 * @param {object} template
 * @param {string[]} values  variable values; defaults to the template's sample values
 * @param {string} headerMediaUrl  local file chosen for a media header (falls back to Meta's sample)
 */
export function TemplatePreview({ template, values, headerMediaUrl, className }) {
  const body = fillTemplate(template.body, values ?? template.sample);
  const mediaHeader = ['IMAGE', 'VIDEO', 'DOCUMENT'].includes(template.headerFormat);
  return (
    <div className={cn('rounded-card bg-[#efeae2] p-4', className)}>
      <div className="max-w-xs rounded-card rounded-tl-tag bg-surface shadow-hairline">
        {mediaHeader && (
          <div className="p-1 pb-0">
            <MediaHeader format={template.headerFormat} url={headerMediaUrl || template.headerSampleUrl} />
          </div>
        )}
        <div className="px-3 pt-2.5 pb-2">
          {template.header && !mediaHeader && <p className="mb-1 text-sm font-semibold text-ink">{template.header}</p>}
          <p className="text-sm leading-5 whitespace-pre-line text-ink" lang={template.language}>
            {body}
          </p>
          {template.footer && <p className="mt-1.5 text-xs text-ink-3">{template.footer}</p>}
        </div>
        {template.buttons?.length > 0 && (
          <ul className="border-t border-line">
            {template.buttons.map((b) => (
              <li key={b} className="flex h-9 items-center justify-center gap-1.5 border-b border-line text-[13px] font-medium text-info last:border-0" lang={template.language}>
                <CornerDownLeft aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
                {b}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
