import { useId } from 'react';
import { cn } from '@/utils/cn';

export const controlBase =
  'w-full rounded-control border bg-surface text-sm text-ink placeholder:text-ink-3 ' +
  'transition-[border-color,box-shadow] duration-150 ease-out-soft ' +
  'focus:outline-none focus-visible:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 ' +
  'disabled:cursor-not-allowed disabled:bg-raised disabled:text-ink-3';

export const controlBorder = (invalid) =>
  invalid ? 'border-danger focus:border-danger focus:ring-danger/20' : 'border-line-strong';

/**
 * Shared label / hint / error wiring for every form control.
 * Render-prop child receives the ids and aria attributes to spread on the control.
 */
export function Field({ label, hint, error, required, id: idProp, className, hideLabel, children }) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;

  const controlProps = {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': [errorId, hintId].filter(Boolean).join(' ') || undefined,
    'aria-required': required || undefined,
  };

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className={cn('text-[13px] font-medium text-ink', hideLabel && 'sr-only')}>
          {label}
          {required && <span className="text-ink-3"> (required)</span>}
        </label>
      )}
      {children(controlProps)}
      {error ? (
        <p id={errorId} className="text-xs text-danger-ink">
          {error}
        </p>
      ) : (
        hint && (
          <p id={hintId} className="text-xs text-ink-3">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
