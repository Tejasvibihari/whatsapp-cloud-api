import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ErrorBoundary } from '@/components/ui';
import { STORAGE_KEYS } from '@/config/app';
import { cn } from '@/utils/cn';
import { ROLES } from '@/config/navigation';
import { AccountProvider } from '@/context/AccountProvider';
import { useAccounts } from '@/hooks/useAccounts';
import { useAuth } from '@/hooks/useAuth';
import { PlanLockOverlay } from '@/features/auth/PlanLockOverlay';
import { DesktopSidebar, MobileSidebar } from './Sidebar';
import { Header } from './Header';

/** App shell: sidebar + header + routed content, for the selected WhatsApp account. */
export default function DashboardLayout() {
  return (
    <AccountProvider>
      <Shell />
    </AccountProvider>
  );
}

function Shell() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const isLocked = Boolean(user?.role === ROLES.ADMIN && user?.access?.isRestricted);
  const { activeMetaId, activeNumberId, enabled, loaded, error: accountsError } = useAccounts();
  // Switching Meta account or number remounts the page, so it reloads that data.
  const contentKey = `${pathname}|${activeMetaId ?? ''}|${activeNumberId ?? ''}`;
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(STORAGE_KEYS.sidebarCollapsed) === '1');
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.sidebarCollapsed, collapsed ? '1' : '0');
  }, [collapsed]);

  useEffect(() => setNavOpen(false), [pathname]);

  return (
    <div className="min-h-dvh bg-canvas">
      <div className={cn(isLocked && 'blur-sm pointer-events-none select-none')}>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[70] focus:rounded-control focus:bg-surface focus:px-3 focus:py-2 focus:shadow-float"
        >
          Skip to content
        </a>
        <DesktopSidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
        <MobileSidebar open={navOpen} onClose={() => setNavOpen(false)} />

        <div className={cn('flex min-h-dvh flex-col transition-[padding] duration-200 ease-out-soft', collapsed ? 'lg:pl-16' : 'lg:pl-60')}>
          <Header onOpenNav={() => setNavOpen(true)} navOpen={navOpen} />
          <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
            <div key={contentKey} className="mx-auto w-full max-w-[1440px] animate-enter px-4 py-6 sm:px-6 lg:px-8">
              <ErrorBoundary resetKey={contentKey}>
                {/* Wait for the account list so pages don't load the wrong account first. */}
                {enabled && !loaded && !accountsError ? null : <Outlet />}
              </ErrorBoundary>
            </div>
          </main>
        </div>
      </div>

      {isLocked && <PlanLockOverlay />}
    </div>
  );
}
