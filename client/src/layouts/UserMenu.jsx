import { useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Settings } from 'lucide-react';
import { Avatar, Dropdown, useToast } from '@/components/ui';
import { RoleBadge } from '@/components/common/RoleBadge';
import { ROLE_LABELS } from '@/config/navigation';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/hooks/useAuth';

/** Header avatar menu: identity, role, settings, log out. */
export function UserMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const onLogout = async () => {
    await logout();
    toast.info('Signed out');
    navigate(ROUTES.LOGIN, { replace: true });
  };

  return (
    <Dropdown
      label="Account"
      panelClassName="w-64"
      header={
        <div className="flex flex-col gap-1.5">
          <p className="truncate text-sm font-medium text-ink">{user.name}</p>
          <p className="truncate text-xs text-ink-3">{user.email}</p>
          <div>
            <RoleBadge role={user.role} />
          </div>
        </div>
      }
      items={[
        { id: 'settings', label: 'Settings', icon: Settings, onSelect: () => navigate(ROUTES.SETTINGS) },
        { divider: true },
        { id: 'logout', label: 'Log out', icon: LogOut, onSelect: onLogout },
      ]}
      trigger={({ triggerProps, open }) => (
        <button
          type="button"
          {...triggerProps}
          aria-label={`Account menu for ${user.name}`}
          className="flex h-9 items-center gap-2 rounded-control pr-1.5 pl-1 transition-colors duration-150 hover:bg-raised data-[open=true]:bg-raised"
          data-open={open}
        >
          <Avatar name={user.name} size="sm" />
          <span className="hidden text-left md:block">
            <span className="block text-[13px] leading-4 font-medium text-ink">{user.name}</span>
            <span className="block text-xs leading-4 text-ink-3">{ROLE_LABELS[user.role]}</span>
          </span>
          <ChevronDown aria-hidden="true" strokeWidth={1.75} className="hidden size-4 text-ink-3 md:block" />
        </button>
      )}
    />
  );
}
