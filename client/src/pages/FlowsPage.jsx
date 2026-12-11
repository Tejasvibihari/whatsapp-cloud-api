import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Workflow } from 'lucide-react';
import { Button, Card, DataTable, EmptyState, PageHeader, Switch, useToast } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FLOW_STATUS } from '@/constants/status';
import { flowBuilderPath } from '@/constants/routes';
import { useAccess } from '@/hooks/useAccess';
import { useAsync } from '@/hooks/useAsync';
import { flowService } from '@/services/flowService';
import { formatNumber, formatRelative } from '@/utils/format';

export default function FlowsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { can } = useAccess();
  const { data, loading, error, reload, setData } = useAsync(() => flowService.list(), []);
  const [creating, setCreating] = useState(false);
  const [toggling, setToggling] = useState(null);

  const create = async () => {
    setCreating(true);
    try {
      const flow = await flowService.create();
      navigate(flowBuilderPath(flow.id));
    } catch (err) {
      toast.error('Flow not created', { description: err.message });
      setCreating(false);
    }
  };

  const toggle = async (flow, on) => {
    setToggling(flow.id);
    try {
      const { status } = await flowService.setStatus(flow.id, on ? 'active' : 'paused');
      setData((list) => list.map((f) => (f.id === flow.id ? { ...f, status } : f)));
      toast.success(on ? 'Flow resumed' : 'Flow paused', { description: on ? `${flow.name} is running again` : `${flow.name} won’t start for new contacts` });
    } catch (err) {
      toast.error('Status not changed', { description: err.message });
    } finally {
      setToggling(null);
    }
  };

  const columns = [
    {
      key: 'name', header: 'Flow', sortable: true,
      render: (f) => (
        <div className="min-w-56">
          <p className="font-medium text-ink">{f.name}</p>
          <p className="text-xs text-ink-3">{f.trigger}</p>
        </div>
      ),
    },
    { key: 'status', header: 'Status', sortable: true, render: (f) => <StatusBadge map={FLOW_STATUS} status={f.status} /> },
    { key: 'stepCount', header: 'Steps', align: 'right', hideBelow: 'sm', render: (f) => <span className="font-mono tabular">{f.stepCount}</span> },
    { key: 'runs7d', header: 'Runs, 7 days', align: 'right', sortable: true, hideBelow: 'md', render: (f) => <span className="font-mono tabular">{formatNumber(f.runs7d)}</span> },
    {
      key: 'completionRate', header: 'Completed', align: 'right', sortable: true, hideBelow: 'md',
      render: (f) => <span className="font-mono text-ink-2 tabular">{f.completionRate == null ? '—' : `${Math.round(f.completionRate * 100)}%`}</span>,
    },
    { key: 'updatedAt', header: 'Last edited', sortable: true, hideBelow: 'lg', sortValue: (f) => new Date(f.updatedAt).getTime(), render: (f) => <span className="text-[13px] text-ink-2">{formatRelative(f.updatedAt)} · {f.updatedBy}</span> },
    {
      key: 'running', header: <span className="sr-only">Running</span>, align: 'right',
      render: (f) =>
        f.status === 'draft' ? (
          <span className="text-xs text-ink-3">Not published</span>
        ) : (
          <span className="inline-flex" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
            <Switch checked={f.status === 'active'} disabled={toggling === f.id || !can('flows.edit')} onChange={(on) => toggle(f, on)} aria-label={`${f.status === 'active' ? 'Pause' : 'Resume'} ${f.name}`} />
          </span>
        ),
    },
  ];

  const newButton = can('flows.edit') && <Button variant="primary" icon={Plus} onClick={create} loading={creating}>New flow</Button>;

  return (
    <>
      <PageHeader description="Automations that reply, wait and tag contacts based on what they do. Open a flow to edit its steps." actions={newButton} />
      {error ? (
        <ErrorState error={error} onRetry={reload} what="flows" />
      ) : (
        <Card flush>
          <DataTable
            caption="Automation flows"
            columns={columns}
            data={data ?? []}
            loading={loading}
            onRowClick={(f) => navigate(flowBuilderPath(f.id))}
            emptyState={<EmptyState icon={Workflow} title="No flows yet" description="Start with a trigger, such as an order shipping, and add the messages that follow." action={newButton} />}
          />
        </Card>
      )}
    </>
  );
}
