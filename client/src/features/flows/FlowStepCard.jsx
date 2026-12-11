import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { cn } from '@/utils/cn';
import { STEP_META, isStepIncomplete } from './stepMeta';

/** One step in the vertical flow canvas. Selecting it opens the editor. */
export function FlowStepCard({ step, index, total, selected, onSelect, onMove, onRemove }) {
  const meta = STEP_META[step.type];
  const Icon = meta.icon;
  const locked = step.type === 'trigger';
  const incomplete = isStepIncomplete(step);

  return (
    <div
      className={cn(
        'group flex items-start gap-3 rounded-card border bg-surface p-3 transition-colors duration-150',
        selected ? 'border-accent shadow-[0_0_0_3px_var(--color-accent-soft)]' : 'border-line hover:border-line-strong',
      )}
    >
      <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-control', locked ? 'bg-accent-soft text-accent-ink' : 'bg-raised text-ink-2')}>
        <Icon aria-hidden="true" className="size-4" strokeWidth={1.75} />
      </span>
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className="min-w-0 flex-1 rounded-tag text-left focus-visible:outline-offset-4"
      >
        <span className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-ink-3 tabular">{String(index + 1).padStart(2, '0')}</span>
          <span className="text-sm font-medium text-ink">{meta.label}</span>
          {incomplete && <Badge tone="warning">Incomplete</Badge>}
        </span>
        <span className="mt-0.5 line-clamp-2 block text-[13px] text-ink-2">{meta.summary(step.config)}</span>
      </button>
      {!locked && (
        <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100">
          <Button variant="ghost" size="sm" iconOnly icon={ArrowUp} aria-label={`Move ${meta.label} up`} disabled={index <= 1} onClick={() => onMove(-1)} />
          <Button variant="ghost" size="sm" iconOnly icon={ArrowDown} aria-label={`Move ${meta.label} down`} disabled={index >= total - 1} onClick={() => onMove(1)} />
          <Button variant="ghost" size="sm" iconOnly icon={Trash2} aria-label={`Remove ${meta.label}`} onClick={onRemove} />
        </div>
      )}
    </div>
  );
}
