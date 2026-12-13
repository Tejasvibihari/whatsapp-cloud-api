import { useState } from 'react';
import { Ban, CalendarClock, MoreHorizontal, RotateCcw, Trash2, UserPlus, Users } from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  Dropdown,
  EmptyState,
  PageHeader,
  useToast,
} from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { RoleBadge } from '@/components/common/RoleBadge';
import { StatusBadge } from '@/components/common/StatusBadge';
import { USER_STATUS } from '@/constants/status';
import { useAccess } from '@/hooks/useAccess';
import { useAsync } from '@/hooks/useAsync';
import { useAuth } from '@/hooks/useAuth';
import { userService } from '@/services/userService';
import { formatDate, formatRelative } from '@/utils/format';
import { CreateUserModal } from '@/features/users/CreateUserModal';
import { AssignPlanModal } from '@/features/users/AssignPlanModal';

const CONFIRM = {
  suspend: {
    title: 'Suspend this user?',
    label: 'Suspend user',
    text: (u) =>
      `${u.name} will immediately lose access to all dashboard features and see a restricted lock screen until reactivated.`,
  },
  remove: {
    title: 'Remove this user?',
    label: 'Remove user',
    text: (u) =>
      `${u.name} loses access permanently. Their actions stay in the audit log.`,
  },
};

function PlanCell({ u }) {
  const status = u.access?.effectiveStatus || u.subscriptionStatus || 'none';
  if (!u.plan) {
    return <Badge tone="warning">No plan</Badge>;
  }
  const tone =
    status === 'active' || status === 'trial'
      ? 'accent'
      : status === 'expired'
        ? 'danger'
        : 'neutral';
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center gap-1.5">
        <span className="text-[13px] font-medium text-ink">{u.plan.name}</span>
        <Badge tone={tone}>{status}</Badge>
      </div>
      {u.planStartDate && u.planEndDate && (
        <span className="font-mono text-[11px] text-ink-3">
          {formatDate(u.planStartDate)} → {formatDate(u.planEndDate)}
        </span>
      )}
    </div>
  );
}

export default function UsersPage() {
  const toast = useToast();
  const { user: me } = useAuth();
  const myId = me?.id || me?._id;
  const { can } = useAccess();
  const { data, loading, error, reload, setData } = useAsync(
    () => userService.list(),
    []
  );
  const [creating, setCreating] = useState(false);
  const [planTarget, setPlanTarget] = useState(null);
  const [pending, setPending] = useState(null); // { action, user }
  const [busy, setBusy] = useState(false);

  const run = async (action, u) => {
    setBusy(true);
    const contact = u.email || u.mobileNumber;
    try {
      if (action === 'remove') {
        await userService.remove(u.id);
        setData((list) => list.filter((x) => x.id !== u.id));
        toast.success('User removed', { description: contact });
      } else {
        const status = action === 'suspend' ? 'suspended' : 'active';
        const updated = await userService.setStatus(u.id, status);
        setData((list) => list.map((x) => (x.id === u.id ? updated : x)));
        toast.success(
          action === 'suspend' ? 'User suspended' : 'User reactivated',
          { description: contact }
        );
      }
      setPending(null);
    } catch (err) {
      toast.error('Change not saved', { description: err.message });
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'User',
      sortable: true,
      render: (u) => (
        <span className="flex min-w-52 items-center gap-3">
          <Avatar name={u.name} size="sm" />
          <span className="min-w-0">
            <span className="block font-medium text-ink">
              {u.name}
              {u.id === myId && (
                <span className="font-normal text-ink-3"> (you)</span>
              )}
            </span>
            <span className="block truncate text-xs text-ink-3">
              {u.email || u.mobileNumber}
            </span>
          </span>
        </span>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      sortable: true,
      render: (u) => <RoleBadge role={u.role} />,
    },
    {
      key: 'plan',
      header: 'Plan & validity',
      render: (u) => <PlanCell u={u} />,
    },
    {
      key: 'status',
      header: 'Account',
      sortable: true,
      render: (u) => <StatusBadge map={USER_STATUS} status={u.status} />,
    },
    {
      key: 'lastActiveAt',
      header: 'Last active',
      sortable: true,
      hideBelow: 'md',
      sortValue: (u) =>
        u.lastActiveAt ? new Date(u.lastActiveAt).getTime() : 0,
      render: (u) => (
        <span className="text-[13px] text-ink-2">
          {u.lastActiveAt ? formatRelative(u.lastActiveAt) : 'Never'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      render: (u) =>
        u.id === myId ? null : (
          <Dropdown
            label={`Actions for ${u.name}`}
            items={[
              {
                id: 'plan',
                label: 'Manage plan & dates',
                icon: CalendarClock,
                onSelect: () => setPlanTarget(u),
              },
              u.status === 'suspended'
                ? {
                    id: 'reactivate',
                    label: 'Reactivate',
                    icon: RotateCcw,
                    onSelect: () => run('reactivate', u),
                  }
                : {
                    id: 'suspend',
                    label: 'Suspend',
                    icon: Ban,
                    onSelect: () => setPending({ action: 'suspend', user: u }),
                  },
              { divider: true },
              {
                id: 'remove',
                label: 'Remove user',
                icon: Trash2,
                tone: 'danger',
                onSelect: () => setPending({ action: 'remove', user: u }),
              },
            ]}
            trigger={({ triggerProps }) => (
              <Button
                {...triggerProps}
                variant="ghost"
                size="sm"
                iconOnly
                icon={MoreHorizontal}
                aria-label={`Actions for ${u.name}`}
              />
            )}
          />
        ),
    },
  ];

  const createButton = can('users.manage') && (
    <Button variant="primary" icon={UserPlus} onClick={() => setCreating(true)}>
      Create user
    </Button>
  );
  const confirm = pending && CONFIRM[pending.action];

  return (
    <>
      <PageHeader
        description="Admin accounts, subscription plans, and access control. Only super admins can create, assign plans, suspend, or remove admins."
        actions={createButton}
      />
      {error ? (
        <ErrorState error={error} onRetry={reload} what="users" />
      ) : (
        <Card flush>
          <DataTable
            caption="Console users"
            columns={columns}
            data={data ?? []}
            loading={loading}
            initialSort={{ key: 'createdAt', dir: 'desc' }}
            emptyState={
              <EmptyState
                icon={Users}
                title="No admin users yet"
                description="Create an admin user with an email or mobile number and password."
                action={createButton}
              />
            }
          />
        </Card>
      )}
      <CreateUserModal
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(u) => setData((list) => [u, ...(list ?? [])])}
      />
      <AssignPlanModal
        open={Boolean(planTarget)}
        user={planTarget}
        onClose={() => setPlanTarget(null)}
        onUpdated={(updated) =>
          setData((list) => list.map((x) => (x.id === updated.id ? updated : x)))
        }
      />
      <ConfirmDialog
        open={Boolean(pending)}
        title={confirm?.title}
        description={pending && confirm.text(pending.user)}
        confirmLabel={confirm?.label}
        loading={busy}
        onConfirm={() => run(pending.action, pending.user)}
        onCancel={() => setPending(null)}
      />
    </>
  );
}
