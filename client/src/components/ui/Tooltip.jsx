import { cloneElement, useId, useRef, useState } from 'react';
import { cn } from '@/utils/cn';

const SIDES = {
  top: 'bottom-full left-1/2 mb-2 -translate-x-1/2',
  bottom: 'top-full left-1/2 mt-2 -translate-x-1/2',
  right: 'left-full top-1/2 ml-2 -translate-y-1/2',
  left: 'right-full top-1/2 mr-2 -translate-y-1/2',
};

/**
 * Hover / focus hint for a single focusable child.
 * @param {ReactNode} content
 * @param {'top'|'bottom'|'left'|'right'} side
 * @param {boolean} disabled  render the child only
 */
export function Tooltip({ content, side = 'top', disabled = false, delay = 300, children }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const timer = useRef();

  if (disabled || !content) return children;

  const show = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(true), delay);
  };
  const hide = () => {
    clearTimeout(timer.current);
    setOpen(false);
  };

  return (
    <span
      className="relative inline-flex"
      onPointerEnter={show}
      onPointerLeave={hide}
      onFocus={() => setOpen(true)}
      onBlur={hide}
      onKeyDown={(e) => e.key === 'Escape' && hide()}
    >
      {cloneElement(children, { 'aria-describedby': open ? id : undefined })}
      {open && (
        <span
          id={id}
          role="tooltip"
          className={cn(
            'pointer-events-none absolute z-50 w-max max-w-60 animate-fade rounded-tag bg-ink px-2 py-1 text-xs text-white shadow-float',
            SIDES[side],
          )}
        >
          {content}
        </span>
      )}
    </span>
  );
}
