import { createContext, useContext, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/utils/cn';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { useScrollLock } from '@/hooks/useScrollLock';

const ModalContext = createContext(null);

const SIZES = { sm: 'sm:max-w-sm', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' };

/**
 * Dialog with focus trap, Escape to close, backdrop click and body scroll lock.
 * Compose with <Modal.Header>, <Modal.Body>, <Modal.Footer>.
 *
 * @param {boolean} open
 * @param {() => void} onClose
 * @param {'sm'|'md'|'lg'|'xl'} size
 * @param {boolean} dismissible  false blocks Escape and backdrop close (e.g. while saving)
 * @param {'dialog'|'alertdialog'} role
 */
export function Modal({ open, onClose, size = 'md', dismissible = true, role = 'dialog', className, children }) {
  const ref = useRef(null);
  const titleId = useId();
  const descId = useId();
  useFocusTrap(ref, open);
  useScrollLock(open);

  if (!open) return null;

  const close = () => dismissible && onClose?.();

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex animate-fade items-end justify-center bg-ink/40 sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <div
        ref={ref}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            close();
          }
        }}
        className={cn(
          'flex max-h-[92dvh] w-full animate-rise flex-col rounded-t-panel border border-line bg-surface shadow-float focus:outline-none sm:max-h-[calc(100dvh-4rem)] sm:rounded-panel',
          SIZES[size],
          className,
        )}
      >
        <ModalContext.Provider value={{ titleId, descId, close, dismissible }}>{children}</ModalContext.Provider>
      </div>
    </div>,
    document.body,
  );
}

function ModalHeader({ title, description, hideClose = false }) {
  const { titleId, descId, close, dismissible } = useContext(ModalContext);
  return (
    <div className="flex items-start gap-4 border-b border-line px-5 py-4">
      <div className="min-w-0 flex-1">
        <h2 id={titleId} className="text-base font-medium text-ink">
          {title}
        </h2>
        {description && (
          <p id={descId} className="mt-1 text-[13px] text-ink-2">
            {description}
          </p>
        )}
      </div>
      {!hideClose && (
        <button
          type="button"
          onClick={close}
          disabled={!dismissible}
          aria-label="Close dialog"
          className="-mr-1.5 rounded-control p-1.5 text-ink-3 transition-colors hover:bg-raised hover:text-ink disabled:opacity-40"
        >
          <X aria-hidden="true" className="size-4" strokeWidth={1.75} />
        </button>
      )}
    </div>
  );
}

function ModalBody({ className, children }) {
  return <div className={cn('min-h-0 flex-1 overflow-y-auto px-5 py-4', className)}>{children}</div>;
}

function ModalFooter({ className, children }) {
  return (
    <div className={cn('flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-3', className)}>
      {children}
    </div>
  );
}

Modal.Header = ModalHeader;
Modal.Body = ModalBody;
Modal.Footer = ModalFooter;
