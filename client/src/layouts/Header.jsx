import { useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { Button } from '@/components/ui';
import { ROLES, findRouteByPath } from '@/config/navigation';
import { useAuth } from '@/hooks/useAuth';
import { AccountSwitcher } from './AccountSwitcher';
import { UserMenu } from './UserMenu';

export function Header({ onOpenNav, navOpen }) {
  const { pathname } = useLocation();
  const title = findRouteByPath(pathname)?.title ?? '';
  const { user } = useAuth();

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
        {user?.role === ROLES.ADMIN && <AccountSwitcher />}
        <UserMenu />
      </div>
    </header>
  );
}
