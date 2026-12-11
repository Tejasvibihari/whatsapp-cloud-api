import { forwardRef } from 'react';
import { cn } from '@/utils/cn';
import { Field, controlBase, controlBorder } from './Field';

/**
 * Text input with label, hint and inline error.
 * @param {Component} icon  optional leading lucide icon
 * @param {ReactNode} trailing  optional element inside the right edge (e.g. a reveal button)
 */
export const Input = forwardRef(function Input(
  { label, hint, error, required, hideLabel, icon: Icon, trailing, className, inputClassName, id, ...props },
  ref,
) {
  return (
    <Field label={label} hint={hint} error={error} required={required} hideLabel={hideLabel} id={id} className={className}>
      {(fieldProps) => (
        <div className="relative">
          {Icon && (
            <Icon
              aria-hidden="true"
              strokeWidth={1.75}
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
            />
          )}
          <input
            ref={ref}
            required={required}
            className={cn(controlBase, controlBorder(error), 'h-9 px-3', Icon && 'pl-9', trailing && 'pr-10', inputClassName)}
            {...fieldProps}
            {...props}
          />
          {trailing && <div className="absolute inset-y-0 right-1 flex items-center">{trailing}</div>}
        </div>
      )}
    </Field>
  );
});
