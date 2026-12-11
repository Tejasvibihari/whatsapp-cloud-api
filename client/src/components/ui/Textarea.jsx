import { forwardRef } from 'react';
import { cn } from '@/utils/cn';
import { Field, controlBase, controlBorder } from './Field';

/** Multi-line text input with label, hint, inline error and optional character count. */
export const Textarea = forwardRef(function Textarea(
  { label, hint, error, required, hideLabel, rows = 4, maxLength, value, className, textareaClassName, id, ...props },
  ref,
) {
  const counter = maxLength && typeof value === 'string' ? `${value.length}/${maxLength}` : null;
  return (
    <Field
      label={label}
      hint={counter ? [hint, counter].filter(Boolean).join(' · ') : hint}
      error={error}
      required={required}
      hideLabel={hideLabel}
      id={id}
      className={className}
    >
      {(fieldProps) => (
        <textarea
          ref={ref}
          rows={rows}
          maxLength={maxLength}
          value={value}
          required={required}
          className={cn(controlBase, controlBorder(error), 'resize-y px-3 py-2 leading-5', textareaClassName)}
          {...fieldProps}
          {...props}
        />
      )}
    </Field>
  );
});
