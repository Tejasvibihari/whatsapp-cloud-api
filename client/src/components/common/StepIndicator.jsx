import { Check } from 'lucide-react';
import { cn } from '@/utils/cn';

/** Numbered progress for multi-step flows. `current` is zero-based. */
export function StepIndicator({ steps, current, className }) {
  return (
    <ol className={cn('flex items-center gap-2 overflow-x-auto', className)} aria-label="Progress">
      {steps.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={label} className="flex shrink-0 items-center gap-2" aria-current={active ? 'step' : undefined}>
            {i > 0 && <span aria-hidden="true" className={cn('h-px w-6', done || active ? 'bg-accent' : 'bg-line-strong')} />}
            <span
              aria-hidden="true"
              className={cn(
                'flex size-5 items-center justify-center rounded-full font-mono text-[11px]',
                done && 'bg-accent text-white',
                active && 'bg-ink text-white',
                !done && !active && 'border border-line-strong text-ink-3',
              )}
            >
              {done ? <Check className="size-3" strokeWidth={2.5} /> : i + 1}
            </span>
            <span className={cn('text-[13px]', active ? 'font-medium text-ink' : 'text-ink-3')}>
              {label}
              {done && <span className="sr-only"> (done)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
