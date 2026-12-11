import { forwardRef, useId } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/utils/cn';

/**
 * Checkbox with label and optional description.
 * Controlled via `checked` + `onChange(event)` like a native input.
 */
export const Checkbox = forwardRef(function Checkbox(
  { label, description, className, id: idProp, disabled, ...props },
  ref,
) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const descId = description ? `${id}-desc` : undefined;

  return (
    <div className={cn('flex items-start gap-2.5', disabled && 'opacity-50', className)}>
      <span className="relative mt-0.5 flex size-4 shrink-0">
        <input
          ref={ref}
          id={id}
          type="checkbox"
          disabled={disabled}
          aria-describedby={descId}
          className="peer size-4 appearance-none rounded-[4px] border border-line-strong bg-surface transition-colors duration-150 checked:border-accent checked:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed"
          {...props}
        />
        <Check
          aria-hidden="true"
          strokeWidth={2.5}
          className="pointer-events-none absolute inset-0 m-auto size-3 text-white opacity-0 peer-checked:opacity-100"
        />
      </span>
      {(label || description) && (
        <span className="flex flex-col">
          {label && (
            <label htmlFor={id} className="text-sm leading-5 text-ink select-none">
              {label}
            </label>
          )}
          {description && (
            <span id={descId} className="text-xs text-ink-3">
              {description}
            </span>
          )}
        </span>
      )}
    </div>
  );
});
