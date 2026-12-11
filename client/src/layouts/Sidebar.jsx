import { useRef } from 'react';
import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { Button } from '@/components/ui';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { useScrollLock } from '@/hooks/useScrollLock';
import { cn } from '@/utils/cn';
import { BrandMark } from './BrandMark';
import { SidebarNav } from './SidebarNav';

const WORKSPACE = 'Saanjh Foods';

/** Desktop: fixed, collapsible rail. */
export function DesktopSidebar({ collapsed, onToggle }) {
  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line bg-surface transition-[width] duration-200 ease-out-soft lg:flex',
        collapsed ? 'w-16' : 'w-60',
      )}
    >
      <div className={cn('flex h-14 shrink-0 items-center border-b border-line', collapsed ? 'justify-center' : 'px-4')}>
        <BrandMark compact={collapsed} />
        {!collapsed && <span className="ml-auto truncate pl-2 text-xs text-ink-3">{WORKSPACE}</span>}
      </div>
      <SidebarNav collapsed={collapsed} />
      <div className={cn('border-t border-line p-3', collapsed && 'flex justify-center')}>
        <Button
          variant="ghost"
          size="sm"
          icon={collapsed ? PanelLeftOpen : PanelLeftClose}
          iconOnly={collapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          onClick={onToggle}
          className={cn(!collapsed && 'w-full justify-start')}
        >
          Collapse
        </Button>
      </div>
    </aside>
  );
}

/** Mobile: off-canvas drawer with focus trap, Escape and scroll lock. */
export function MobileSidebar({ open, onClose }) {
  const ref = useRef(null);
  useFocusTrap(ref, open);
  useScrollLock(open);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 lg:hidden">
      <div className="absolute inset-0 animate-fade bg-ink/40" onClick={onClose} aria-hidden="true" />
      <aside
        ref={ref}
        id="mobile-nav"
        role="dialog"
        aria-modal="true"
        aria-label="Navigation"
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
        className="relative flex h-full w-72 max-w-[85vw] animate-fade flex-col bg-surface shadow-float"
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
          <BrandMark />
          <Button variant="ghost" size="sm" iconOnly icon={X} aria-label="Close navigation" onClick={onClose} />
        </div>
        <SidebarNav collapsed={false} />
        <p className="border-t border-line px-4 py-3 text-xs text-ink-3">{WORKSPACE}</p>
      </aside>
    </div>
  );
}
