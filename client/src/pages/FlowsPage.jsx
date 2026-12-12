import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRightLeft, ClipboardCopy, ClipboardPaste, Copy, Download, MoreHorizontal, Pencil, Plus, Trash2, Workflow, X } from 'lucide-react';
import { Alert, Button, Card, ConfirmDialog, DataTable, Dropdown, EmptyState, PageHeader, Select, Switch, useToast } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FLOW_STATUS } from '@/constants/status';
import { flowBuilderPath } from '@/constants/routes';
import { useAccess } from '@/hooks/useAccess';
import { useAsync } from '@/hooks/useAsync';
import { flowService } from '@/services/flowService';
import { formatNumber, formatRelative } from '@/utils/format';
import { CreateFlowModal } from '@/features/flows/CreateFlowModal';
import { CopyFlowModal } from '@/features/flows/CopyFlowModal';
import { ImportFlowModal } from '@/features/flows/ImportFlowModal';
import { flowClipboard } from '@/features/flows/flowClipboard';
import { useAccounts } from '@/hooks/useAccounts';
import { numberLabel } from '@/services/accountService';

const triggerText = (t) =>
  !t ? '—' : t.type === 'any' ? 'Any message' : `${t.match === 'contains' ? 'Message contains' : 'Keyword'}: ${(t.keywords || []).slice(0, 4).join(', ')}${t.keywords?.length > 4 ? '…' : ''}`;

export default function FlowsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { can } = useAccess();
  const { data, loading, error, reload, setData } = useAsync(() => flowService.list(), []);
  const [creating, setCreating] = useState(false);
  const [toggling, setToggling] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const { metas, activeMeta, activeMetaId, activeNumber } = useAccounts();
  const multi = metas.length > 1;
  const numbers = activeMeta?.numbers ?? [];
  const [movingNumber, setMovingNumber] = useState(null);
  const [copying, setCopying] = useState(null);
  const [importing, setImporting] = useState(false);
  const [clip, setClip] = useState(() => flowClipboard.read());
  const [pasting, setPasting] = useState(false);
  // Something copied on another Meta account can be pasted here.
  const pasteable = clip && clip.accountId !== activeMetaId ? clip : null;

  const copyToClipboard = (flow) => {
    flowClipboard.write({ flowId: flow.id, name: flow.name, accountId: activeMetaId, accountName: activeMeta?.name ?? '' });
    setClip(flowClipboard.read());
    toast.success('Flow copied', { description: 'Switch to another Meta account at the top, then paste it on its Flows page.' });
  };

  const changeNumber = async (flow, accountId) => {
    setMovingNumber(flow.id);
    try {
      const updated = await flowService.setNumber(flow.id, accountId);
      setData((list) => list.map((f) => (f.id === flow.id ? { ...f, accountId: updated.accountId } : f)));
      const n = numbers.find((x) => x.id === accountId);
      toast.success('Flow moved', { description: `${flow.name} now runs on ${numberLabel(n)}.` });
    } catch (err) {
      toast.error('Number not changed', { description: err.message });
    } finally {
      setMovingNumber(null);
    }
  };

  const paste = async () => {
    setPasting(true);
    try {
      const res = await flowService.copy(pasteable.flowId);
      setData((list) => [res.flow, ...(list ?? [])]);
      flowClipboard.clear();
      setClip(null);
      toast.success('Flow pasted', { description: `${res.flow.name} was added to ${res.account.name} as a draft. Check it, then turn it on.` });
    } catch (err) {
      toast.error('Not pasted', { description: err.status === 404 ? 'The copied flow no longer exists.' : err.message });
      if (err.status === 404) {
        flowClipboard.clear();
        setClip(null);
      }
    } finally {
      setPasting(false);
    }
  };

  const toggle = async (flow, on) => {
    setToggling(flow.id);
    try {
      const { status } = await flowService.setStatus(flow.id, on ? 'active' : 'paused');
      setData((list) => list.map((f) => (f.id === flow.id ? { ...f, status } : f)));
      toast.success(on ? 'Flow is live' : 'Flow paused', { description: on ? `${flow.name} now answers customers` : `${flow.name} won’t start for new messages` });
    } catch (err) {
      toast.error(on ? 'Flow not turned on' : 'Status not changed', {
        description: err.errors?.length ? `${err.message}. Open the flow to see what needs fixing.` : err.message,
      });
    } finally {
      setToggling(null);
    }
  };

  const duplicate = async (flow) => {
    try {
      const copy = await flowService.duplicate(flow.id);
      setData((list) => [copy, ...list]);
      toast.success('Flow duplicated', { description: `${copy.name} was added as a draft` });
    } catch (err) {
      toast.error('Not duplicated', { description: err.message });
    }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await flowService.remove(deleting.id);
      setData((list) => list.filter((f) => f.id !== deleting.id));
      toast.success('Flow deleted');
      setDeleting(null);
    } catch (err) {
      toast.error('Not deleted', { description: err.message });
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Flow',
      sortable: true,
      render: (f) => (
        <div className="min-w-56">
          <p className="font-medium text-ink">{f.name}</p>
          <p className="text-xs text-ink-3">{triggerText(f.trigger)}</p>
        </div>
      ),
    },
    {
      key: 'accountId',
      header: 'Runs on',
      render: (f) =>
        numbers.length > 1 && can('flows.edit') ? (
          <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} className="inline-block">
            <Select
              label={`Number for ${f.name}`}
              hideLabel
              options={numbers.map((n) => ({ value: n.id, label: n.name ? `${n.displayNumber} · ${n.name}` : n.displayNumber || `ID ${n.phoneNumberId}` }))}
              value={f.accountId ?? ''}
              onChange={(e) => changeNumber(f, e.target.value)}
              disabled={movingNumber === f.id}
              className="w-52"
            />
          </span>
        ) : (
          <span className="font-mono text-[13px] text-ink-2 tabular">{numberLabel(numbers.find((n) => n.id === f.accountId)) || '—'}</span>
        ),
    },
    { key: 'status', header: 'Status', sortable: true, render: (f) => <StatusBadge map={FLOW_STATUS} status={f.status} /> },
    { key: 'nodeCount', header: 'Steps', align: 'right', hideBelow: 'sm', render: (f) => <span className="font-mono tabular">{f.nodeCount}</span> },
    { key: 'runs7d', header: 'Runs, 7 days', align: 'right', sortable: true, hideBelow: 'md', render: (f) => <span className="font-mono tabular">{formatNumber(f.runs7d)}</span> },
    {
      key: 'completionRate',
      header: 'Completed',
      align: 'right',
      sortable: true,
      hideBelow: 'md',
      render: (f) => <span className="font-mono text-ink-2 tabular">{f.completionRate == null ? '—' : `${Math.round(f.completionRate * 100)}%`}</span>,
    },
    {
      key: 'updatedAt',
      header: 'Last edited',
      sortable: true,
      hideBelow: 'lg',
      sortValue: (f) => new Date(f.updatedAt).getTime(),
      render: (f) => (
        <span className="text-[13px] text-ink-2">
          {formatRelative(f.updatedAt)}
          {f.updatedBy && ` · ${f.updatedBy}`}
        </span>
      ),
    },
    {
      key: 'running',
      header: <span className="sr-only">Running</span>,
      align: 'right',
      render: (f) => (
        <span className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          <Switch
            checked={f.status === 'active'}
            disabled={toggling === f.id || !can('flows.edit')}
            onChange={(on) => toggle(f, on)}
            aria-label={`${f.status === 'active' ? 'Pause' : 'Turn on'} ${f.name}`}
          />
          {can('flows.edit') && (
            <Dropdown
              label={`Actions for ${f.name}`}
              items={[
                { id: 'open', label: 'Open builder', icon: Pencil, onSelect: () => navigate(flowBuilderPath(f.id)) },
                { id: 'dup', label: 'Duplicate', icon: Copy, onSelect: () => duplicate(f) },
                ...(multi
                  ? [
                      { divider: true },
                      { heading: 'Other Meta accounts' },
                      { id: 'clip', label: 'Copy (paste in another account)', icon: ClipboardCopy, onSelect: () => copyToClipboard(f) },
                      { id: 'copyto', label: 'Copy or move to Meta account…', icon: ArrowRightLeft, onSelect: () => setCopying(f) },
                    ]
                  : []),
                { divider: true },
                { id: 'del', label: 'Delete', icon: Trash2, tone: 'danger', onSelect: () => setDeleting(f) },
              ]}
              trigger={({ triggerProps }) => <Button {...triggerProps} variant="ghost" size="sm" iconOnly icon={MoreHorizontal} aria-label={`Actions for ${f.name}`} />}
            />
          )}
        </span>
      ),
    },
  ];

  const newButton = can('flows.edit') && (
    <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>
      New flow
    </Button>
  );
  const headerActions = (
    <>
      {multi && can('flows.edit') && (
        <Button variant="secondary" icon={Download} onClick={() => setImporting(true)}>
          Import from account
        </Button>
      )}
      {newButton}
    </>
  );

  return (
    <>
      <PageHeader
        description={`Chatbots of ${activeMeta?.name ?? 'this Meta account'}: menus, questions, bookings and order lookups. Each flow answers on the number in “Runs on”; new flows start on ${numberLabel(activeNumber) || 'the selected number'}.`}
        actions={headerActions}
      />
      {pasteable && can('flows.edit') && (
        <Alert
          variant="info"
          title={`“${pasteable.name}” is copied from ${pasteable.accountName || 'another account'}`}
          className="mb-4"
          action={
            <div className="flex items-center gap-2">
              <Button size="sm" variant="primary" icon={ClipboardPaste} loading={pasting} onClick={paste}>
                Paste into {numberLabel(activeNumber) || activeMeta?.name || 'this account'}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                iconOnly
                icon={X}
                aria-label="Forget the copied flow"
                onClick={() => {
                  flowClipboard.clear();
                  setClip(null);
                }}
              />
            </div>
          }
        >
          Pasting adds it here as a draft, so you can check it before turning it on.
        </Alert>
      )}
      {error ? (
        <ErrorState error={error} onRetry={reload} what="flows" />
      ) : (
        <Card flush>
          <DataTable
            caption="Chatbot flows"
            columns={columns}
            data={data ?? []}
            loading={loading}
            onRowClick={(f) => navigate(flowBuilderPath(f.id))}
            emptyState={
              <EmptyState
                icon={Workflow}
                title="No flows yet"
                description="Start with the customer service template: language choice, account check, bookings, order status and customer care."
                action={newButton}
              />
            }
          />
        </Card>
      )}

      {copying && (
        <CopyFlowModal
          flow={copying}
          onClose={() => setCopying(null)}
          onDone={(res) => {
            if (res.moved) setData((list) => list.filter((f) => f.id !== copying.id));
            setCopying(null);
          }}
        />
      )}
      {importing && (
        <ImportFlowModal
          onClose={() => setImporting(false)}
          onImported={(flow) => {
            setData((list) => [flow, ...(list ?? [])]);
            setImporting(false);
          }}
        />
      )}
      {creating && <CreateFlowModal open onClose={() => setCreating(false)} onCreated={(flow) => navigate(flowBuilderPath(flow.id))} />}
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this flow?"
        description={deleting && `${deleting.name} and its run history will be deleted. Customers in the middle of it stop getting replies from it.`}
        confirmLabel="Delete flow"
        loading={busy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}
