import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { cn } from '@/utils/cn';

const ToastContext = createContext(null);

const VARIANTS = {
  success: { icon: CircleCheck, color: 'text-accent' },
  error: { icon: CircleAlert, color: 'text-danger' },
  warning: { icon: TriangleAlert, color: 'text-warning' },
  info: { icon: Info, color: 'text-info' },
};

const MAX_VISIBLE = 4;
let nextId = 0;

/**
 * Wrap the app once. Then anywhere:
 *   const toast = useToast();
 *   toast.success('Campaign scheduled', { description: 'Sends 12 Dec at 10:00' });
 * Options: { description, duration (ms, 0 = sticky) }. Errors stay longer by default.
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const api = useMemo(() => {
    const push = (variant) => (title, opts = {}) => {
      const id = ++nextId;
      const duration = opts.duration ?? (variant === 'error' ? 7000 : 4500);
      setToasts((list) => [...list, { id, variant, title, description: opts.description, duration }].slice(-MAX_VISIBLE));
      return id;
    };
    return { success: push('success'), error: push('error'), warning: push('warning'), info: push('info'), dismiss };
  }, [dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {createPortal(
        <div
          aria-live="polite"
          aria-label="Notifications"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 sm:inset-x-auto sm:right-0 sm:items-end"
        >
          {toasts.map((t) => (
            <ToastItem key={t.id} toast={t} onDismiss={dismiss} />
          ))}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

function ToastItem({ toast, onDismiss }) {
  const { icon: Icon, color } = VARIANTS[toast.variant];
  const timer = useRef();

  const start = useCallback(() => {
    if (toast.duration > 0) timer.current = setTimeout(() => onDismiss(toast.id), toast.duration);
  }, [toast, onDismiss]);
  const pause = () => clearTimeout(timer.current);

  useEffect(() => {
    start();
    return pause;
  }, [start]);

  return (
    <div
      role={toast.variant === 'error' ? 'alert' : 'status'}
      onPointerEnter={pause}
      onPointerLeave={start}
      onFocus={pause}
      onBlur={start}
      className="pointer-events-auto flex w-full max-w-sm animate-rise items-start gap-3 rounded-card border border-line bg-surface px-4 py-3 shadow-float"
    >
      <Icon aria-hidden="true" strokeWidth={1.75} className={cn('mt-0.5 size-4 shrink-0', color)} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">{toast.title}</p>
        {toast.description && <p className="mt-0.5 text-[13px] text-ink-2">{toast.description}</p>}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="-mr-1 rounded-tag p-1 text-ink-3 transition-colors hover:bg-raised hover:text-ink"
      >
        <X aria-hidden="true" className="size-4" strokeWidth={1.75} />
      </button>
    </div>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

/** Alias for the snackbar naming used in some specs. */
export const SnackbarProvider = ToastProvider;
