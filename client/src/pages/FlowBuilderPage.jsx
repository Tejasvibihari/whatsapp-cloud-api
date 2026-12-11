import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Save } from 'lucide-react';
import { Alert, Button, Card, ConfirmDialog, Dropdown, Input, PageHeader, SkeletonText, useToast } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FLOW_STATUS } from '@/constants/status';
import { ROUTES } from '@/constants/routes';
import { useAsync } from '@/hooks/useAsync';
import { flowService } from '@/services/flowService';
import { templateService } from '@/services/templateService';
import { contactService } from '@/services/contactService';
import { formatRelative } from '@/utils/format';
import { FlowStepCard } from '@/features/flows/FlowStepCard';
import { StepEditor } from '@/features/flows/StepEditor';
import { ADDABLE_STEPS, STEP_META, isStepIncomplete } from '@/features/flows/stepMeta';
import { useFlowDraft } from '@/features/flows/useFlowDraft';

export default function FlowBuilderPage() {
  const { flowId } = useParams();
  const toast = useToast();
  const flow = useAsync(() => flowService.get(flowId), [flowId]);
  const options = useAsync(() => Promise.all([templateService.list({ status: 'approved' }), contactService.tags()]), []);
  const draft = useFlowDraft(flow.data);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(null);

  const templates = (options.data?.[0] ?? []).map((t) => ({ value: t.name, label: t.name }));
  const tags = (options.data?.[1] ?? []).map((t) => ({ value: t, label: t }));
  const incomplete = draft.steps.filter(isStepIncomplete).length;

  const save = async () => {
    if (!draft.name.trim()) return toast.warning('Name the flow before saving');
    setSaving(true);
    try {
      await flowService.save(flowId, { name: draft.name.trim(), steps: draft.steps });
      draft.markSaved();
      toast.success('Flow saved', { description: incomplete ? `${incomplete} step${incomplete > 1 ? 's' : ''} still incomplete` : undefined });
    } catch (err) {
      toast.error('Flow not saved', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const back = (
    <Button as={Link} to={ROUTES.FLOWS} variant="ghost" size="sm" icon={ArrowLeft} className="-ml-2 mb-3">
      All flows
    </Button>
  );

  if (flow.error) return <>{back}<ErrorState error={flow.error} onRetry={flow.reload} what="this flow" /></>;
  if (!flow.data) return <>{back}<SkeletonText lines={6} label="Loading flow" className="max-w-xl" /></>;

  return (
    <>
      {back}
      <PageHeader
        title={draft.name || 'Untitled flow'}
        meta={
          <>
            <StatusBadge map={FLOW_STATUS} status={flow.data.status} />
            <span>Edited {formatRelative(flow.data.updatedAt)} by {flow.data.updatedBy}</span>
            {draft.dirty && <span className="text-warning-ink">Unsaved changes</span>}
          </>
        }
        actions={<Button variant="primary" icon={Save} onClick={save} loading={saving} disabled={!draft.dirty}>Save flow</Button>}
      />

      {options.error && <Alert variant="warning" className="mb-4">Templates and tags didn’t load, so those pickers are empty. {options.error.message}</Alert>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section aria-label="Flow steps" className="flex flex-col">
          <Input label="Flow name" value={draft.name} onChange={(e) => draft.setName(e.target.value)} className="mb-5 max-w-md" />
          <ol className="flex flex-col">
            {draft.steps.map((s, i) => (
              <li key={s.id} className="flex flex-col items-stretch">
                {i > 0 && <span aria-hidden="true" className="ml-7 h-5 w-px bg-line-strong" />}
                <FlowStepCard
                  step={s}
                  index={i}
                  total={draft.steps.length}
                  selected={s.id === draft.selectedId}
                  onSelect={() => draft.setSelectedId(s.id)}
                  onMove={(d) => draft.move(s.id, d)}
                  onRemove={() => setRemoving(s)}
                />
              </li>
            ))}
          </ol>
          <span aria-hidden="true" className="ml-7 h-5 w-px bg-line-strong" />
          <div>
            <Dropdown
              placement="bottom-start"
              label="Add a step"
              items={ADDABLE_STEPS.map((type) => ({ id: type, label: STEP_META[type].label, icon: STEP_META[type].icon, onSelect: () => draft.add(type) }))}
              trigger={({ triggerProps }) => <Button {...triggerProps} icon={Plus}>Add step</Button>}
            />
          </div>
        </section>

        <Card title="Step settings" as="aside" className="self-start lg:sticky lg:top-20">
          <StepEditor step={draft.selected} templates={templates} tags={tags} onChange={(config) => draft.update(draft.selectedId, config)} />
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(removing)}
        title="Remove this step?"
        description={removing && `“${STEP_META[removing.type].label}” and its settings will be removed from the flow. Contacts already past this step aren’t affected.`}
        confirmLabel="Remove step"
        onConfirm={() => {
          draft.remove(removing.id);
          setRemoving(null);
        }}
        onCancel={() => setRemoving(null)}
      />
    </>
  );
}
