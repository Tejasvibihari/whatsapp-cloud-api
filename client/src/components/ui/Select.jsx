import { forwardRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';
import { Field, controlBase, controlBorder } from './Field';

/**
 * Native select (keeps platform accessibility) styled to match Input.
 * @param {{value:string,label:string}[]} options
 * @param {string} placeholder  optional empty first option
 */
export const Select = forwardRef(function Select(
  { label, hint, error, required, hideLabel, options = [], placeholder, className, selectClassName, id, ...props },
  ref,
) {
  return (
    <Field label={label} hint={hint} error={error} required={required} hideLabel={hideLabel} id={id} className={className}>
      {(fieldProps) => (
        <div className="relative">
          <select
            ref={ref}
            required={required}
            className={cn(controlBase, controlBorder(error), 'h-9 appearance-none pr-9 pl-3', selectClassName)}
            {...fieldProps}
            {...props}
          >
            {placeholder != null && <option value="">{placeholder}</option>}
            {options.map((o) => (
              <option key={o.value} value={o.value} disabled={o.disabled}>
                {o.label}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden="true"
            strokeWidth={1.75}
            className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-3"
          />
        </div>
      )}
    </Field>
  );
});
