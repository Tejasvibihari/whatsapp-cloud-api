import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { cn } from '@/utils/cn';
import { NODE_TYPES, PALETTE, TONES } from './nodeCatalog';

export const DRAG_TYPE = 'application/x-flow-step';

/**
 * Searchable list of step types. Used as the left palette (click or drag onto
 * the canvas) and as the quick-add menu when a connection is dropped on empty space.
 */
export function NodeTypeList({ onPick, draggable = false, autoFocus = false, className }) {
  const [query, setQuery] = useState('');

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PALETTE.map((g) => ({
      ...g,
      types: g.types.filter((t) => !q || `${NODE_TYPES[t].label} ${NODE_TYPES[t].description}`.toLowerCase().includes(q)),
    })).filter((g) => g.types.length);
  }, [query]);

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      <label className="relative mx-3 mt-3 mb-1 block">
        <span className="sr-only">Search steps</span>
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-3" />
        <input
          type="search"
          value={query}
          autoFocus={autoFocus}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && groups[0]) onPick(groups[0].types[0]);
          }}
          placeholder="Search steps"
          className="h-8 w-full rounded-control border border-line-strong bg-surface pr-2 pl-8 text-[13px] placeholder:text-ink-3 focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none"
        />
      </label>
      <div className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-3">
        {groups.map((g) => (
          <section key={g.id} className="mt-3">
            <h3 className="px-2 pb-1 text-[11px] font-medium text-ink-3">{g.label}</h3>
            <ul>
              {g.types.map((type) => {
                const meta = NODE_TYPES[type];
                const Icon = meta.icon;
                return (
                  <li key={type}>
                    <button
                      type="button"
                      draggable={draggable}
                      onDragStart={(e) => {
                        e.dataTransfer.setData(DRAG_TYPE, type);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onClick={() => onPick(type)}
                      className="flex w-full items-start gap-2.5 rounded-control px-2 py-1.5 text-left transition-colors hover:bg-raised focus-visible:bg-raised"
                    >
                      <span className={cn('mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-tag', TONES[meta.category].chip)}>
                        <Icon aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13px] leading-5 text-ink">{meta.label}</span>
                        <span className="block text-xs leading-4 text-ink-3">{meta.description}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {groups.length === 0 && <p className="px-3 py-6 text-center text-xs text-ink-3">No step matches “{query}”</p>}
      </div>
    </div>
  );
}
