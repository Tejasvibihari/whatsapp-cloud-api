import { useEffect, useState } from 'react';
import { Check, Lock, LogOut, PhoneCall, RefreshCw } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { planService } from '@/services/planService';
import { formatDate } from '@/utils/format';

export function PlanLockOverlay() {
  const { user, logout, refreshSession } = useAuth();
  const [plans, setPlans] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    planService
      .listPublic()
      .then((list) => setPlans(list || []))
      .catch(() => setPlans([]));
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshSession();
    } finally {
      setRefreshing(false);
    }
  };

  const access = user?.access || {};
  const isSuspended = access.effectiveStatus === 'suspended' || user?.isActive === false;

  const title = isSuspended
    ? 'Account Restricted / Suspended'
    : access.effectiveStatus === 'expired'
      ? 'Subscription Plan Expired'
      : 'Valid Plan Required';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="plan-lock-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 backdrop-blur-md p-4 overflow-y-auto"
    >
      <div className="my-auto w-full max-w-3xl rounded-panel border border-line bg-surface p-6 shadow-float sm:p-8 space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-danger/10 text-danger">
              <Lock className="size-5" />
            </div>
            <div>
              <h2 id="plan-lock-title" className="text-lg font-semibold text-ink">
                {title}
              </h2>
              <p className="mt-1 text-sm text-ink-2">
                {access.reason ||
                  'Please use a valid plan to enable all WhatsApp Cloud Platform features.'}
              </p>
              {user?.plan && (
                <p className="mt-1.5 font-mono text-xs text-ink-3">
                  Current plan: {user.plan.name}
                  {user.planEndDate ? ` · Ended ${formatDate(user.planEndDate)}` : ''}
                </p>
              )}
            </div>
          </div>

          <Badge tone={isSuspended ? 'danger' : 'warning'}>
            {isSuspended ? 'Suspended' : 'Plan Required'}
          </Badge>
        </div>

        {plans.length > 0 && (
          <div className="space-y-2.5">
            <p className="text-xs font-medium uppercase tracking-wider text-ink-3">
              Available Billsettle.tech Plans — Use a valid plan to unlock features
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {plans.map((p) => (
                <div
                  key={p._id}
                  className="flex flex-col justify-between rounded-card border border-line bg-surface-2/40 p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-ink">{p.name}</span>
                      {p.badge && (
                        <Badge tone="accent" className="text-[10px]">
                          {p.badge}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-2 text-xl font-bold text-ink">
                      {p.currency === 'INR' ? '₹' : `${p.currency} `}
                      {Number(p.price).toLocaleString('en-IN')}
                    </p>
                    <p className="text-[11px] text-ink-3">
                      {p.durationDays} days
                      {p.pricePerMonthDisplay ? ` · ${p.pricePerMonthDisplay}` : ''}
                    </p>
                    <ul className="mt-3 space-y-1 border-t border-line pt-2.5">
                      {(p.features || []).slice(0, 4).map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-1.5 text-[11px] text-ink-2">
                          <Check className="mt-0.5 size-3 shrink-0 text-accent" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs text-ink-2">
            <PhoneCall className="size-4 text-accent" />
            <span>
              Contact Super Admin to activate your plan:{' '}
              <strong className="text-ink">+91 92880 88400</strong> · Billsettle.tech
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="ghost"
              size="sm"
              icon={RefreshCw}
              loading={refreshing}
              onClick={handleRefresh}
            >
              Refresh status
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={LogOut}
              onClick={logout}
            >
              Sign out
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
