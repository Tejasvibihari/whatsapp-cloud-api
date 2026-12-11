import { useId, useRef } from 'react';
import { cn } from '@/utils/cn';

/**
 * Accessible tab list with arrow-key navigation. Controlled.
 * Children are rendered as the panel for the active tab.
 * @param {{id:string,label:string,count?:number}[]} items
 * @param {string} value
 * @param {(id:string)=>void} onChange
 * @param {string} label  aria-label for the tab list
 */
export function Tabs({ items, value, onChange, label, className, children }) {
  const baseId = useId();
  const listRef = useRef(null);

  const onKeyDown = (e) => {
    const idx = items.findIndex((t) => t.id === value);
    const map = { ArrowRight: 1, ArrowLeft: -1, Home: -idx, End: items.length - 1 - idx };
    if (!(e.key in map)) return;
    e.preventDefault();
    const next = items[(idx + map[e.key] + items.length) % items.length];
    onChange(next.id);
    listRef.current?.querySelector(`[data-tab="${next.id}"]`)?.focus();
  };

  return (
    <div className={className}>
      <div
        ref={listRef}
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="-mb-px flex gap-4 overflow-x-auto border-b border-line"
      >
        {items.map((t) => {
          const active = t.id === value;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              data-tab={t.id}
              id={`${baseId}-tab-${t.id}`}
              aria-selected={active}
              aria-controls={`${baseId}-panel`}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(t.id)}
              className={cn(
                'flex h-10 shrink-0 items-center gap-2 border-b-2 text-sm transition-colors duration-150',
                active ? 'border-accent font-medium text-ink' : 'border-transparent text-ink-2 hover:text-ink',
              )}
            >
              {t.label}
              {t.count != null && <span className="font-mono text-xs text-ink-3 tabular">{t.count}</span>}
            </button>
          );
        })}
      </div>
      {children && (
        <div role="tabpanel" id={`${baseId}-panel`} aria-labelledby={`${baseId}-tab-${value}`} className="pt-5">
          {children}
        </div>
      )}
    </div>
  );
}
