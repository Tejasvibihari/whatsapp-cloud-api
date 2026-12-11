import { useState } from 'react';
import { FilePlus2, LayoutTemplate } from 'lucide-react';
import { Button, Input, Modal, SkeletonText, useToast } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { useAsync } from '@/hooks/useAsync';
import { flowService } from '@/services/flowService';
import { cn } from '@/utils/cn';
import { LANGUAGE_NAMES } from './nodeCatalog';

/** New flow: blank or from a ready-made template. */
export function CreateFlowModal({ open, onClose, onCreated }) {
  const toast = useToast();
  const templates = useAsync(() => (open ? flowService.templates() : Promise.resolve(null)), [open]);
  const [choice, setChoice] = useState('customer_service');
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  const create = async () => {
    setSaving(true);
    try {
      const flow = await flowService.create({ template: choice, name: name.trim() || undefined });
      onCreated(flow);
    } catch (err) {
      toast.error('Flow not created', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} size="lg" dismissible={!saving}>
      <Modal.Header title="New flow" description="Start from a template and change anything on the canvas." />
      <Modal.Body className="flex flex-col gap-5">
        {templates.error ? (
          <ErrorState error={templates.error} onRetry={templates.reload} what="templates" />
        ) : !templates.data ? (
          <SkeletonText lines={4} label="Loading templates" />
        ) : (
          <fieldset>
            <legend className="sr-only">Template</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {templates.data.map((t) => {
                const Icon = t.id === 'blank' ? FilePlus2 : LayoutTemplate;
                return (
                  <label
                    key={t.id}
                    className={cn(
                      'flex cursor-pointer flex-col gap-2 rounded-card border p-4 transition-colors',
                      choice === t.id ? 'border-accent bg-accent-soft/40 shadow-[0_0_0_3px_var(--color-accent-soft)]' : 'border-line hover:border-line-strong',
                    )}
                  >
                    <input type="radio" name="flow-template" className="sr-only" checked={choice === t.id} onChange={() => setChoice(t.id)} />
                    <span className="flex items-center gap-2 text-sm font-medium text-ink">
                      <Icon aria-hidden="true" className="size-4 text-ink-3" strokeWidth={1.75} />
                      {t.title}
                    </span>
                    <span className="text-[13px] leading-5 text-ink-2">{t.description}</span>
                    <span className="mt-auto text-xs text-ink-3">
                      {t.nodeCount} steps · {t.languages.map((l) => LANGUAGE_NAMES[l] || l).join(', ')}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}
        <Input label="Name (optional)" value={name} onChange={(e) => setName(e.target.value)} placeholder="Uses the template name" maxLength={120} />
      </Modal.Body>
      <Modal.Footer>
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button variant="primary" onClick={create} loading={saving} disabled={!templates.data}>
          Create and open
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
