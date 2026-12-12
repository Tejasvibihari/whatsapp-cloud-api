import { useState } from 'react';
import { Download, Workflow } from 'lucide-react';
import { Button, EmptyState, Modal, SkeletonText, useToast } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FLOW_STATUS } from '@/constants/status';
import { useAccounts } from '@/hooks/useAccounts';
import { useAsync } from '@/hooks/useAsync';
import { numberLabel } from '@/services/accountService';
import { flowService } from '@/services/flowService';
import { formatRelative } from '@/utils/format';

/** Lists flows on the admin's other Meta accounts and copies one onto the selected number. */
export function ImportFlowModal({ onClose, onImported }) {
  const toast = useToast();
  const { activeMeta, activeNumber } = useAccounts();
  const here = [activeMeta?.name, numberLabel(activeNumber)].filter(Boolean).join(' · ') || 'this account';
  const { data, loading, error, reload } = useAsync(() => flowService.otherAccounts(), []);
  const [importing, setImporting] = useState(null);

  const importFlow = async (flow) => {
    setImporting(flow.id);
    try {
      const res = await flowService.copy(flow.id);
      toast.success('Flow imported', { description: `${res.flow.name} was added to ${here} as a draft.` });
      onImported(res.flow);
    } catch (err) {
      toast.error('Not imported', { description: err.message });
    } finally {
      setImporting(null);
    }
  };

  const groups = (data ?? []).filter((g) => g.flows.length > 0);

  return (
    <Modal open onClose={onClose} size="lg">
      <Modal.Header title={`Import a flow into ${activeMeta?.name ?? 'this account'}`} description={`Copies a flow from another Meta account to run on ${numberLabel(activeNumber) || 'the selected number'}. The original stays where it is.`} />
      <Modal.Body className="flex flex-col gap-5">
        {loading && <SkeletonText lines={5} label="Loading flows" />}
        {error && <ErrorState error={error} onRetry={reload} what="flows" />}
        {data && groups.length === 0 && (
          <EmptyState icon={Workflow} title="Nothing to import" description="Your other Meta accounts don’t have any flows yet." className="py-8" />
        )}
        {groups.map(({ account, flows }) => {
          return (
            <section key={account.id} aria-label={account.name}>
              <h3 className="mb-2 flex items-center gap-2 text-xs font-medium text-ink-2">
                {account.name}
              </h3>
              <ul className="divide-y divide-line rounded-card border border-line">
                {flows.map((f) => (
                  <li key={f.id} className="flex items-center gap-3 px-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{f.name}</p>
                      <p className="text-xs text-ink-3">
                        {f.number ? `Runs on ${f.number} · ` : ''}
                        {f.nodeCount} steps · edited {formatRelative(f.updatedAt)}
                      </p>
                    </div>
                    <StatusBadge map={FLOW_STATUS} status={f.status} />
                    <Button size="sm" variant="secondary" icon={Download} loading={importing === f.id} disabled={Boolean(importing)} onClick={() => importFlow(f)}>
                      Import
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
