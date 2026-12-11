import { History } from 'lucide-react';
import { Badge, Button, EmptyState, Modal, SkeletonText } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { useAsync } from '@/hooks/useAsync';
import { flowService } from '@/services/flowService';
import { formatRelative } from '@/utils/format';
import { NODE_TYPES } from './nodeCatalog';

const REASONS = {
  completed: { label: 'Completed', tone: 'accent' },
  handoff: { label: 'Handed to team', tone: 'info' },
  expired: { label: 'Went quiet', tone: 'neutral' },
  restarted: { label: 'Restarted', tone: 'neutral' },
  too_many_retries: { label: 'Gave up', tone: 'warning' },
  not_registered: { label: 'Not registered', tone: 'warning' },
  flow_changed: { label: 'Flow changed', tone: 'neutral' },
  failed: { label: 'Error', tone: 'danger' },
};

/** Latest customers who went through this flow and the steps they took. */
export function RunsModal({ open, flowId, nodes, onClose, onFocusNode }) {
  const runs = useAsync(() => (open ? flowService.sessions(flowId, 30) : Promise.resolve(null)), [open, flowId]);
  const label = (id) => {
    const n = nodes.find((x) => x.id === id);
    return n ? n.data?.label || NODE_TYPES[n.type]?.label : 'Removed step';
  };

  return (
    <Modal open={open} onClose={onClose} size="lg">
      <Modal.Header title="Recent runs" description="The last 30 customers in this flow, newest first." />
      <Modal.Body className="max-h-[65vh] overflow-y-auto">
        {runs.error ? (
          <ErrorState error={runs.error} onRetry={runs.reload} what="runs" />
        ) : !runs.data ? (
          <SkeletonText lines={5} label="Loading runs" />
        ) : runs.data.length === 0 ? (
          <EmptyState icon={History} title="No runs yet" description="Turn the flow on and send one of its keywords from WhatsApp to try it." />
        ) : (
          <ul className="divide-y divide-line">
            {runs.data.map((r) => {
              const status = r.status === 'active' ? { label: 'In progress', tone: 'accent' } : REASONS[r.endReason] || { label: 'Ended', tone: 'neutral' };
              return (
                <li key={r.id} className="py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-ink">{r.customer?.name || `+${r.waId}`}</span>
                    {r.customer && <span className="font-mono text-xs text-ink-3">+{r.waId}</span>}
                    <Badge tone={status.tone} dot>
                      {status.label}
                    </Badge>
                    {r.language && <Badge tone="outline">{r.language}</Badge>}
                    <span className="ml-auto text-xs text-ink-3">{formatRelative(r.startedAt)}</span>
                  </div>
                  {r.trail.length > 0 && (
                    <ol className="mt-2 flex flex-wrap items-center gap-1 text-xs text-ink-2">
                      {r.trail.map((t, i) => (
                        <li key={i} className="flex items-center gap-1">
                          {i > 0 && <span aria-hidden="true" className="text-ink-3">›</span>}
                          <button type="button" title={t.note || undefined} onClick={() => onFocusNode(t.nodeId)} className={`rounded-tag px-1.5 py-0.5 hover:bg-raised ${t.note?.startsWith('error') ? 'text-danger-ink' : ''}`}>
                            {label(t.nodeId)}
                          </button>
                        </li>
                      ))}
                    </ol>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button onClick={runs.reload} disabled={runs.loading}>
          Refresh
        </Button>
        <Button variant="primary" onClick={onClose}>
          Close
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
