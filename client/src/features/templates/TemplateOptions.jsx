import { Badge } from '@/components/ui';
import { TEMPLATE_CATEGORIES } from '@/constants/status';
import { cn } from '@/utils/cn';

/**
 * Radio list of templates. Used by the chat template picker and the campaign wizard.
 * @param {object[]} templates
 * @param {string} value     selected template id
 * @param {(id) => void} onChange
 */
export function TemplateOptions({ templates, value, onChange, name = 'template', label = 'Template' }) {
  return (
    <fieldset>
      <legend className="sr-only">{label}</legend>
      <ul className="flex flex-col gap-1.5">
        {templates.map((t) => {
          const checked = t.id === value;
          return (
            <li key={t.id}>
              <label
                className={cn(
                  'flex cursor-pointer items-start gap-3 rounded-control border px-3 py-2.5 transition-colors duration-150',
                  checked ? 'border-accent bg-accent-soft/50' : 'border-line hover:bg-canvas',
                )}
              >
                <input
                  type="radio"
                  name={name}
                  value={t.id}
                  checked={checked}
                  onChange={() => onChange(t.id)}
                  className="mt-1 size-3.5 accent-[var(--color-accent)]"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[13px] text-ink">{t.name}</span>
                    <Badge tone="outline">{TEMPLATE_CATEGORIES[t.category]}</Badge>
                    <span className="font-mono text-[11px] text-ink-3 uppercase">{t.language}</span>
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-xs text-ink-3" lang={t.language}>
                    {t.body}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
