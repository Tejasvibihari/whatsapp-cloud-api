import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { Button, Tooltip } from '@/components/ui';
import { ROLES, findRouteByPath } from '@/config/navigation';
import { ROUTES } from '@/constants/routes';
import { useAsync } from '@/hooks/useAsync';
import { useAuth } from '@/hooks/useAuth';
import { connectionService } from '@/services/connectionService';
import { cn } from '@/utils/cn';
import { formatRelative } from '@/utils/format';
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
        {user?.role === ROLES.ADMIN && <ConnectionChip />}
        <UserMenu />
      </div>
    </header>
  );
}

/** The number this console sends from, with a health dot. Opens Settings → WhatsApp connection. */
function ConnectionChip() {
  const { data, error, reload } = useAsync(() => connectionService.get(), []);
  // Meta health changes slowly; re-check every 5 minutes.
  useEffect(() => {
    const t = setInterval(reload, 5 * 60 * 1000);
    return () => clearInterval(t);
  }, [reload]);

  let tone = 'bg-ink-3';
  let text = 'Checking…';
  let tip = 'Checking the WhatsApp connection';
  if (error) {
    tone = 'bg-danger';
    text = 'Connection unknown';
    tip = error.message;
  } else if (data && !data.configured) {
    tone = 'bg-warning';
    text = 'WhatsApp not connected';
    tip = 'Add your WhatsApp credentials in Settings';
  } else if (data) {
    const sender = data.sender;
    text = sender?.displayNumber || 'Number unavailable';
    const problems = data.issues.length > 0 || !sender || sender.status !== 'connected' || data.webhook.subscribed === false;
    tone = !sender ? 'bg-danger' : problems ? 'bg-warning' : 'bg-accent';
    const webhook = data.lastWebhookAt ? `Last webhook event ${formatRelative(data.lastWebhookAt)}` : 'No webhook events received yet';
    tip = [sender?.displayName, webhook, data.webhook.subscribed === false && 'Webhooks not subscribed', data.issues[0]].filter(Boolean).join(' · ');
  }

  return (
    <Tooltip content={tip} side="bottom">
      <Link
        to={`${ROUTES.SETTINGS}?tab=whatsapp`}
        className="hidden h-7 items-center gap-2 rounded-control border border-line px-2.5 font-mono text-xs text-ink-2 tabular transition-colors hover:bg-raised sm:flex"
      >
        <span aria-hidden="true" className={cn('size-1.5 rounded-full', tone)} />
        <span className="sr-only">Sending number: </span>
        {text}
      </Link>
    </Tooltip>
  );
}
