import { useId } from 'react';
import { cn } from '@/utils/cn';

/**
 * Toggle switch (role="switch").
 * @param {boolean} checked
 * @param {(next:boolean)=>void} onChange
 * @param {string} label  visible label; use `aria-label` instead when the context labels it
 */
export function Switch({ checked, onChange, label, description, disabled, className, ...props }) {
  const id = useId();
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent transition-colors duration-150 ease-out-soft disabled:opacity-50',
          checked ? 'bg-accent' : 'bg-sunken border-line-strong',
        )}
        {...props}
      >
        <span
          aria-hidden="true"
          className={cn(
            'size-4 rounded-full bg-white shadow-hairline transition-transform duration-150 ease-out-soft',
            checked ? 'translate-x-4' : 'translate-x-0.5',
          )}
        />
      </button>
      {(label || description) && (
        <span className="flex flex-col">
          {label && (
            <label htmlFor={id} className="text-sm text-ink">
              {label}
            </label>
          )}
          {description && <span className="text-xs text-ink-3">{description}</span>}
        </span>
      )}
    </div>
  );
}
