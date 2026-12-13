import { useState } from 'react';
import { Check, CreditCard, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge, Button, Card, ConfirmDialog, EmptyState, PageHeader, SkeletonText, useToast } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { useAsync } from '@/hooks/useAsync';
import { planService } from '@/services/planService';
import { PlanFormModal } from '@/features/plans/PlanFormModal';

export default function PlansPage() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => planService.listAll(), []);
  const [editing, setEditing] = useState(null); // null | 'new' | plan
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  const handleDelete = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await planService.remove(removing._id);
      toast.success('Plan deleted', { description: removing.name });
      setRemoving(null);
      reload();
    } catch (err) {
      toast.error('Could not delete plan', { description: err.message });
    } finally {
      setBusy(false);
    }
  };

  const createBtn = (
    <Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>
      Create plan
    </Button>
  );

  return (
    <>
      <PageHeader
        description="Manage subscription plans, pricing, and included features. Assign plans and start/end dates from the Users page."
        actions={createBtn}
      />

      {error ? (
        <ErrorState error={error} onRetry={reload} what="plans" />
      ) : loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <SkeletonText lines={6} />
            </Card>
          ))}
        </div>
      ) : !data?.length ? (
        <Card>
          <EmptyState
            icon={CreditCard}
            title="No plans yet"
            description="Create your first subscription plan to assign to admin accounts."
            action={createBtn}
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((plan) => (
            <Card key={plan._id} className="flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold text-ink">{plan.name}</h2>
                      {!plan.isActive && <Badge tone="neutral">Inactive</Badge>}
                    </div>
                    {plan.description && (
                      <p className="mt-0.5 text-xs text-ink-3">{plan.description}</p>
                    )}
                  </div>
                  {plan.badge && <Badge tone="accent">{plan.badge}</Badge>}
                </div>

                <div>
                  <p className="text-2xl font-bold text-ink">
                    {plan.currency === 'INR' ? '₹' : `${plan.currency} `}
                    {Number(plan.price).toLocaleString('en-IN')}
                  </p>
                  <p className="text-xs text-ink-3">
                    {plan.durationDays} days
                    {plan.pricePerMonthDisplay ? ` · ${plan.pricePerMonthDisplay}` : ''}
                  </p>
                </div>

                <ul className="space-y-1.5 border-t border-line pt-3">
                  {(plan.features || []).map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs text-ink-2">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-accent" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5 flex items-center justify-end gap-2 border-t border-line pt-3">
                <Button
                  variant="ghost"
                  size="sm"
                  icon={Pencil}
                  onClick={() => setEditing(plan)}
                >
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={Trash2}
                  onClick={() => setRemoving(plan)}
                  className="text-danger hover:text-danger"
                >
                  Delete
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <PlanFormModal
        open={Boolean(editing)}
        plan={editing === 'new' ? null : editing}
        onClose={() => setEditing(null)}
        onSaved={reload}
      />

      <ConfirmDialog
        open={Boolean(removing)}
        title="Delete this plan?"
        description={
          removing
            ? `"${removing.name}" will be removed. Admins currently assigned to it may lose plan access until reassigned.`
            : ''
        }
        confirmLabel="Delete plan"
        loading={busy}
        onConfirm={handleDelete}
        onCancel={() => setRemoving(null)}
      />
    </>
  );
}
