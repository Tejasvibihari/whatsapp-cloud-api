import { useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { Button, Tooltip } from '@/components/ui';
import { findRouteByPath } from '@/config/navigation';
import { UserMenu } from './UserMenu';

// The number this console sends from. In a real build this comes from the connection endpoint.
const SENDING_NUMBER = '+91 80 4718 2290';

export function Header({ onOpenNav, navOpen }) {
  const { pathname } = useLocation();
  const title = findRouteByPath(pathname)?.title ?? '';

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface px-4 sm:px-6">
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        icon={Menu}
        aria-label="Open navigation"
        aria-controls="mobile-nav"
        aria-expanded={navOpen}
        onClick={onOpenNav}
        className="-ml-1.5 lg:hidden"
      />
      <h1 className="truncate text-base font-medium text-ink">{title}</h1>
      <div className="ml-auto flex items-center gap-3">
        <Tooltip content="Webhook receiving events. Last event 1 minute ago" side="bottom">
          <span
            tabIndex={0}
            className="hidden h-7 items-center gap-2 rounded-control border border-line px-2.5 font-mono text-xs text-ink-2 tabular sm:flex"
          >
            <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
            <span className="sr-only">Connected number</span>
            {SENDING_NUMBER}
          </span>
        </Tooltip>
        <UserMenu />
      </div>
    </header>
  );
}
