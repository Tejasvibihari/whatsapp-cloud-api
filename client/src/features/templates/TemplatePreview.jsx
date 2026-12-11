import { CornerDownLeft } from 'lucide-react';
import { fillTemplate } from '@/utils/format';
import { cn } from '@/utils/cn';

/**
 * How a template renders on the customer's phone: header, body, footer, quick-reply buttons.
 * @param {object} template
 * @param {string[]} values  variable values; defaults to the template's sample values
 */
export function TemplatePreview({ template, values, className }) {
  const body = fillTemplate(template.body, values ?? template.sample);
  return (
    <div className={cn('rounded-card bg-sunken p-4', className)}>
      <div className="max-w-xs rounded-card rounded-tl-tag bg-surface shadow-hairline">
        <div className="px-3 pt-2.5 pb-2">
          {template.header && <p className="mb-1 text-sm font-semibold text-ink">{template.header}</p>}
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
