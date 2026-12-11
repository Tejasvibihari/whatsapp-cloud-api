import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/utils/cn';
import { useDismiss } from '@/hooks/useDismiss';

const GAP = 6;

/**
 * Anchored floating panel, rendered in a portal so tables and scroll areas never clip it.
 * Closes on outside click, Escape, scroll and resize; returns focus to the trigger.
 *
 * @param {(props: {open, toggle, triggerProps}) => ReactNode} trigger
 *        render prop; spread `triggerProps` on your button
 * @param {ReactNode | ((close) => ReactNode)} children  panel content
 * @param {'bottom-start'|'bottom-end'} placement  flips above when there's no room below
 * @param {'dialog'|'menu'|'listbox'} role  aria-haspopup value and panel role
 */
export function Popover({ trigger, children, placement = 'bottom-start', role = 'dialog', label, className, panelClassName }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const panelId = useId();

  const close = useCallback((reason) => {
    setOpen(false);
    if (reason !== 'outside') triggerRef.current?.focus();
  }, []);

  useDismiss([rootRef, panelRef], open, close);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !panelRef.current) return;
    const t = triggerRef.current.getBoundingClientRect();
    const p = panelRef.current.getBoundingClientRect();
    const below = t.bottom + GAP + p.height <= window.innerHeight - 8;
    const top = below ? t.bottom + GAP : Math.max(8, t.top - GAP - p.height);
    const left = placement.endsWith('end') ? t.right - p.width : t.left;
    setPos({ top, left: Math.min(Math.max(8, left), window.innerWidth - p.width - 8) });
  }, [open, placement]);

  useEffect(() => {
    if (!open) return undefined;
    const onMove = (e) => {
      if (panelRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [open]);

  useEffect(() => {
    if (!open) setPos(null);
  }, [open]);

  const triggerProps = {
    ref: triggerRef,
    'aria-haspopup': role,
    'aria-expanded': open,
    'aria-controls': open ? panelId : undefined,
    onClick: () => setOpen((o) => !o),
  };

  return (
    <div ref={rootRef} className={cn('relative inline-flex', className)}>
      {trigger({ open, toggle: () => setOpen((o) => !o), triggerProps })}
      {open &&
        createPortal(
          <div
            ref={panelRef}
            id={panelId}
            role={role}
            aria-label={label}
            style={pos ?? { top: 0, left: 0, visibility: 'hidden' }}
            className={cn(
              'fixed z-[55] min-w-48 rounded-card border border-line bg-surface p-1 shadow-float',
              pos && 'animate-rise',
              panelClassName,
            )}
          >
            {typeof children === 'function' ? children(close) : children}
          </div>,
          document.body,
        )}
    </div>
  );
}

/** Alias: some screens call this a popup. */
export const Popup = Popover;
