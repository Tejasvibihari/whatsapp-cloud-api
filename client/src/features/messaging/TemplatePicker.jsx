import { useState } from 'react';
import { FileText } from 'lucide-react';
import { Button, EmptyState, Input, Modal, SkeletonText } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { useAsync } from '@/hooks/useAsync';
import { conversationService } from '@/services/conversationService';
import { TemplateOptions } from '@/features/templates/TemplateOptions';
import { TemplatePreview } from '@/features/templates/TemplatePreview';

const varCount = (body) => new Set(body.match(/\{\{\d+\}\}/g) ?? []).size;

/** Pick an approved template (live from Meta), fill its variables, preview and send. */
export function TemplatePicker({ open, onClose, contactName, onSend }) {
  const { data, loading, error, reload } = useAsync(
    () => (open ? conversationService.templates() : Promise.resolve(null)),
    [open],
  );
  const templates = data?.templates;
  const [selectedId, setSelectedId] = useState(null);
  const [values, setValues] = useState([]);
  const [sending, setSending] = useState(false);

  const template = templates?.find((t) => t.id === selectedId);

  const select = (id) => {
    const t = templates.find((x) => x.id === id);
    setSelectedId(id);
    // First variable is almost always the customer's first name.
    setValues(t.sample.map((s, i) => (i === 0 && contactName && !contactName.startsWith('+') && t.category !== 'authentication' ? contactName.split(' ')[0] : s)));
  };

  const missing = template ? values.slice(0, varCount(template.body)).some((v) => !v?.trim()) : true;

  const send = async () => {
    setSending(true);
    try {
      await onSend({ template, values: values.slice(0, varCount(template.body)) });
      setSelectedId(null);
      onClose();
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} size="xl" dismissible={!sending}>
      <Modal.Header title="Send a template" description={`Approved templates only. Sending to ${contactName ?? 'this contact'}.`} />
      <Modal.Body className="grid gap-5 md:grid-cols-2">
        <div className="min-w-0">
          {loading && <SkeletonText lines={6} label="Loading templates" />}
          {error && <ErrorState error={error} onRetry={reload} what="templates" />}
          {templates && templates.length === 0 && <EmptyState icon={FileText} title="No approved templates" description="Templates appear here once Meta approves them." />}
          {templates && templates.length > 0 && <TemplateOptions templates={templates} value={selectedId} onChange={select} name="chat-template" />}
          {data?.skipped > 0 && (
            <p className="mt-3 text-xs text-ink-3">
              {data.skipped} approved template{data.skipped === 1 ? '' : 's'} with media headers, header variables or special buttons can’t be sent from the inbox yet.
            </p>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {template ? (
            <>
              {varCount(template.body) > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {Array.from({ length: varCount(template.body) }, (_, i) => (
                    <Input
                      key={`${template.id}-${i}`}
                      label={`Variable {{${i + 1}}}`}
                      value={values[i] ?? ''}
                      onChange={(e) => setValues((v) => Object.assign([...v], { [i]: e.target.value }))}
                      error={values[i]?.trim() ? undefined : 'Required'}
                    />
                  ))}
                </div>
              )}
              <div>
                <p className="mb-2 text-xs text-ink-3">Preview</p>
                <TemplatePreview template={template} values={values} />
              </div>
            </>
          ) : (
            <EmptyState icon={FileText} title="Choose a template" description="The preview shows exactly what the customer receives." className="py-8" />
          )}
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="ghost" onClick={onClose} disabled={sending}>
          Cancel
        </Button>
        <Button variant="primary" onClick={send} loading={sending} disabled={!template || missing}>
          Send template
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
