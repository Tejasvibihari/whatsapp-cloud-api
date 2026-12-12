import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Building2, Check, ChevronDown, Phone, Plus, Settings2 } from 'lucide-react';
import { Popover, Tooltip } from '@/components/ui';
import { ROUTES } from '@/constants/routes';
import { useAccounts } from '@/hooks/useAccounts';
import { useAsync } from '@/hooks/useAsync';
import { PURPOSES, numberLabel } from '@/services/accountService';
import { connectionService } from '@/services/connectionService';
import { cn } from '@/utils/cn';
import { formatRelative } from '@/utils/format';

const purposeOf = (n) => PURPOSES[n?.purpose] ?? PURPOSES.general;

/** Health of the selected number, read from Meta: dot colour + tooltip. */
function useHealth(numberId) {
  const { data, error, reload } = useAsync(() => (numberId ? connectionService.get() : Promise.resolve(null)), [numberId]);
  // Meta health changes slowly; re-check every 5 minutes.
  useEffect(() => {
    const t = setInterval(reload, 5 * 60 * 1000);
    return () => clearInterval(t);
  }, [reload]);

  if (error) return { tone: 'bg-danger', tip: error.message };
  if (!data) return { tone: 'bg-ink-3', tip: 'Checking the WhatsApp connection' };
  if (!data.configured) return { tone: 'bg-warning', tip: data.issues[0] || 'Add the access token in Settings' };
  const sender = data.sender;
  const problems = data.issues.length > 0 || !sender || sender.status !== 'connected' || data.webhook.subscribed === false;
  const webhook = data.lastWebhookAt ? `Last webhook event ${formatRelative(data.lastWebhookAt)}` : 'No webhook events received yet';
  return {
    tone: !sender ? 'bg-danger' : problems ? 'bg-warning' : 'bg-accent',
    tip: [sender?.displayName, webhook, data.webhook.subscribed === false && 'Webhooks not subscribed', data.issues[0]].filter(Boolean).join(' · '),
  };
}

const triggerClass = (open) =>
  cn(
    'flex h-9 items-center gap-2 rounded-control border border-line bg-surface pr-2 pl-2.5 text-left transition-colors hover:bg-raised',
    open && 'bg-raised',
  );

const rowClass = (selected) =>
  cn(
    'flex w-full items-center gap-3 rounded-control px-2.5 py-2 text-left transition-colors hover:bg-raised focus:bg-raised focus:outline-none',
    selected && 'bg-raised',
  );

function MenuLink({ icon: Icon, children, onClick }) {
  return (
    <button type="button" onClick={onClick} className="flex h-9 w-full items-center gap-2.5 rounded-control px-2.5 text-sm text-ink hover:bg-raised">
      <Icon aria-hidden="true" className="size-4 text-ink-3" />
      {children}
    </button>
  );
}

/**
 * Top-bar selectors: which Meta account (templates, broadcasts, flows) and
 * which of its phone numbers (inbox, stats, default sender) the dashboard works on.
 */
export function AccountSwitcher() {
  const { metas, activeMeta, activeNumber, activeNumberId, switchMeta, switchNumber, loaded } = useAccounts();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const health = useHealth(activeNumberId);

  const leaveFlowBuilder = () => {
    // A flow open in the builder belongs to the old Meta account.
    if (pathname.startsWith(`${ROUTES.FLOWS}/`)) navigate(ROUTES.FLOWS);
  };
  const goSettings = (close, add) => {
    close('outside');
    navigate(`${ROUTES.SETTINGS}?tab=whatsapp${add ? '&add=1' : ''}`);
  };

  if (loaded && metas.length === 0) {
    return (
      <button
        type="button"
        onClick={() => navigate(`${ROUTES.SETTINGS}?tab=whatsapp&add=1`)}
        className="flex h-8 items-center gap-2 rounded-control border border-dashed border-warning/60 bg-warning-soft px-2.5 text-xs font-medium text-warning-ink hover:border-warning"
      >
        <Plus aria-hidden="true" className="size-3.5" />
        Connect Meta account
      </button>
    );
  }

  const numbers = activeMeta?.numbers ?? [];

  return (
    <div className="flex items-center gap-1.5">
      {/* Meta account */}
      <Popover
        placement="bottom-end"
        role="listbox"
        label="Meta accounts"
        panelClassName="w-80 p-1.5"
        trigger={({ open, triggerProps }) => (
          <button type="button" {...triggerProps} aria-label={`Meta account: ${activeMeta?.name ?? 'none'}. Switch Meta account`} className={cn(triggerClass(open), 'max-w-[13rem]')}>
            <Building2 aria-hidden="true" className="size-4 shrink-0 text-ink-3" />
            <span className="hidden min-w-0 flex-col leading-tight md:flex">
              <span className="text-[10px] text-ink-3">Meta account</span>
              <span className="truncate text-[13px] font-medium text-ink">{activeMeta?.name ?? 'Loading…'}</span>
            </span>
            <ChevronDown aria-hidden="true" className="size-3.5 shrink-0 text-ink-3" />
          </button>
        )}
      >
        {(close) => (
          <div className="flex flex-col">
            <p className="px-2.5 pt-1.5 pb-2 text-xs text-ink-3">Switch Meta account</p>
            <ul className="flex max-h-80 flex-col gap-0.5 overflow-y-auto">
              {metas.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={m.id === activeMeta?.id}
                    onClick={() => {
                      close('outside');
                      if (m.id !== activeMeta?.id) {
                        switchMeta(m.id);
                        leaveFlowBuilder();
                      }
                    }}
                    className={rowClass(m.id === activeMeta?.id)}
                  >
                    <Building2 aria-hidden="true" className="size-4 shrink-0 text-ink-3" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-medium text-ink">{m.name}</span>
                        {m.isDefault && <span className="rounded-tag bg-sunken px-1 text-[10px] text-ink-3">Default</span>}
                      </span>
                      <span className="block truncate font-mono text-[11px] text-ink-3 tabular">
                        {m.wabaId} · {m.numbers.length} number{m.numbers.length === 1 ? '' : 's'}
                      </span>
                    </span>
                    {m.id === activeMeta?.id && <Check aria-hidden="true" className="size-4 shrink-0 text-accent" />}
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-1 border-t border-line pt-1">
              <MenuLink icon={Plus} onClick={() => goSettings(close, true)}>
                Connect Meta account
              </MenuLink>
              <MenuLink icon={Settings2} onClick={() => goSettings(close)}>
                Manage accounts & webhooks
              </MenuLink>
            </div>
          </div>
        )}
      </Popover>

      {/* Phone number of that Meta account */}
      <Popover
        placement="bottom-end"
        role="listbox"
        label="Phone numbers"
        panelClassName="w-80 p-1.5"
        trigger={({ open, triggerProps }) => (
          <Tooltip content={health.tip} side="bottom" disabled={open}>
            <button type="button" {...triggerProps} aria-label={`Phone number: ${numberLabel(activeNumber) || 'none'}. Switch number`} className={cn(triggerClass(open), 'max-w-[15rem]')}>
              <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', health.tone)} />
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="hidden text-[10px] text-ink-3 sm:block">{activeNumber?.name ? activeNumber.name : 'Number'}</span>
                <span className="truncate font-mono text-[13px] font-medium text-ink tabular">{activeNumber ? activeNumber.displayNumber || numberLabel(activeNumber) : 'No number'}</span>
              </span>
              <ChevronDown aria-hidden="true" className="size-3.5 shrink-0 text-ink-3" />
            </button>
          </Tooltip>
        )}
      >
        {(close) => (
          <div className="flex flex-col">
            <p className="px-2.5 pt-1.5 pb-2 text-xs text-ink-3">Numbers of {activeMeta?.name}</p>
            {numbers.length === 0 && <p className="px-2.5 pb-2 text-[13px] text-ink-2">No numbers yet. Sync them in Settings.</p>}
            <ul className="flex max-h-80 flex-col gap-0.5 overflow-y-auto">
              {numbers.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={n.id === activeNumberId}
                    onClick={() => {
                      close('outside');
                      if (n.id !== activeNumberId) switchNumber(n.id);
                    }}
                    className={rowClass(n.id === activeNumberId)}
                  >
                    <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', purposeOf(n).dot)} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate font-mono text-sm font-medium text-ink tabular">{n.displayNumber || `ID ${n.phoneNumberId}`}</span>
                        {n.isDefault && <span className="rounded-tag bg-sunken px-1 text-[10px] text-ink-3">Default</span>}
                        {n.onMeta === false && <span className="rounded-tag bg-warning-soft px-1 text-[10px] text-warning-ink">Removed on Meta</span>}
                      </span>
                      <span className="block truncate text-xs text-ink-3">{[n.name, purposeOf(n).label].filter(Boolean).join(' · ')}</span>
                    </span>
                    {n.id === activeNumberId && <Check aria-hidden="true" className="size-4 shrink-0 text-accent" />}
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-1 border-t border-line pt-1">
              <MenuLink icon={Phone} onClick={() => goSettings(close)}>
                Label numbers
              </MenuLink>
            </div>
          </div>
        )}
      </Popover>
    </div>
  );
}
