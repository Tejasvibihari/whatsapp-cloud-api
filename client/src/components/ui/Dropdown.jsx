import { useEffect, useRef } from 'react';
import { cn } from '@/utils/cn';
import { Popover } from './Popover';

/**
 * Action menu built on Popover. Arrow keys move between items, Enter/Space activates.
 *
 * @param {(props) => ReactNode} trigger  same render prop as Popover
 * @param {Array<{id, label, icon?, onSelect, tone?: 'danger', disabled?} | {divider:true} | {heading}>} items
 * @param {ReactNode} header  optional non-interactive block at the top (e.g. user info)
 */
export function Dropdown({ trigger, items, header, placement = 'bottom-end', label = 'Menu', panelClassName }) {
  return (
    <Popover trigger={trigger} placement={placement} role="menu" label={label} panelClassName={panelClassName}>
      {(close) => <MenuList items={items} header={header} close={close} />}
    </Popover>
  );
}

function MenuList({ items, header, close }) {
  const ref = useRef(null);

  const focusables = () => [...ref.current.querySelectorAll('[role="menuitem"]:not([disabled])')];

  useEffect(() => {
    // Wait a frame: the panel is positioned (and made visible) after its first layout.
    const raf = requestAnimationFrame(() => focusables()[0]?.focus());
    return () => cancelAnimationFrame(raf);
  }, []);

  const onKeyDown = (e) => {
    const list = focusables();
    const idx = list.indexOf(document.activeElement);
    const moves = { ArrowDown: idx + 1, ArrowUp: idx - 1, Home: 0, End: list.length - 1 };
    if (e.key in moves) {
      e.preventDefault();
      list[(moves[e.key] + list.length) % list.length]?.focus();
    } else if (e.key === 'Tab') {
      close('outside');
    }
  };

  return (
    <div ref={ref} onKeyDown={onKeyDown}>
      {header && <div className="border-b border-line px-3 pt-2 pb-3 mb-1">{header}</div>}
      {items.map((item, i) => {
        if (item.divider) return <div key={`d${i}`} role="separator" className="my-1 h-px bg-line" />;
        if (item.heading)
          return (
            <p key={`h${i}`} className="px-3 pt-2 pb-1 text-xs text-ink-3">
              {item.heading}
            </p>
          );
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            role="menuitem"
            tabIndex={-1}
            disabled={item.disabled}
            onClick={() => {
              close();
              item.onSelect?.();
            }}
            className={cn(
              'flex h-8 w-full items-center gap-2.5 rounded-control px-2.5 text-left text-sm transition-colors duration-150',
              'focus:bg-raised focus:outline-none hover:bg-raised disabled:opacity-40',
              item.tone === 'danger' ? 'text-danger-ink' : 'text-ink',
            )}
          >
            {Icon && <Icon aria-hidden="true" strokeWidth={1.75} className={cn('size-4', item.tone !== 'danger' && 'text-ink-3')} />}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
