import { NavLink } from 'react-router-dom';
import { Tooltip } from '@/components/ui';
import { useAccess } from '@/hooks/useAccess';
import { cn } from '@/utils/cn';

function NavItem({ item, collapsed }) {
  const Icon = item.icon;
  const link = (
    <NavLink
      to={item.path}
      className={({ isActive }) =>
        cn(
          'flex h-9 items-center gap-2.5 rounded-control px-2.5 text-sm transition-colors duration-150',
          collapsed && 'w-9 justify-center px-0',
          isActive
            ? 'bg-raised font-medium text-ink shadow-[inset_0_0_0_1px_var(--color-line)]'
            : 'text-ink-2 hover:bg-raised/70 hover:text-ink',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon aria-hidden="true" strokeWidth={1.75} className={cn('size-4 shrink-0', isActive ? 'text-accent' : 'text-ink-3')} />
          <span className={cn('truncate', collapsed && 'sr-only')}>{item.title}</span>
        </>
      )}
    </NavLink>
  );
  return (
    <li>
      <Tooltip content={item.title} side="right" disabled={!collapsed} delay={0}>
        {link}
      </Tooltip>
    </li>
  );
}

/** Sidebar links, generated from config/navigation.js for the current role. */
export function SidebarNav({ collapsed }) {
  const { nav } = useAccess();
  const top = nav.filter((s) => !s.pinBottom);
  const bottom = nav.filter((s) => s.pinBottom);

  const renderSection = (section, i) => (
    <div key={section.id} className={cn(i > 0 && (section.label && !collapsed ? 'mt-6' : 'mt-3'))}>
      {section.label &&
        (collapsed ? (
          <div role="separator" className="mx-auto mb-3 h-px w-6 bg-line" />
        ) : (
          <p id={`nav-${section.id}`} className="mb-2 px-2.5 text-xs text-ink-3">
            {section.label}
          </p>
        ))}
      <ul className="flex flex-col gap-0.5" aria-labelledby={section.label && !collapsed ? `nav-${section.id}` : undefined}>
        {section.items.map((item) => (
          <NavItem key={item.key} item={item} collapsed={collapsed} />
        ))}
      </ul>
    </div>
  );

  return (
    <nav aria-label="Main" className="flex min-h-0 flex-1 flex-col">
      <div className={cn('flex-1 overflow-y-auto py-4', collapsed ? 'px-3.5' : 'px-3')}>{top.map(renderSection)}</div>
      {bottom.length > 0 && (
        <div className={cn('border-t border-line py-3', collapsed ? 'px-3.5' : 'px-3')}>{bottom.map(renderSection)}</div>
      )}
    </nav>
  );
}
