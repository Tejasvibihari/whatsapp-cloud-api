import { useRef, useState } from 'react';
import { FileText, ImagePlus, X } from 'lucide-react';
import { Button, EmptyState, Input, Modal, SkeletonText } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { useAsync } from '@/hooks/useAsync';
import { conversationService } from '@/services/conversationService';
import { TemplateOptions } from '@/features/templates/TemplateOptions';
import { TemplatePreview } from '@/features/templates/TemplatePreview';
import { fileExtension, fileProblem, formatBytes } from './media';

const varCount = (body) => new Set(body.match(/\{\{\d+\}\}/g) ?? []).size;

// Media header formats -> message type, accepted files.
const HEADER_MEDIA = {
  IMAGE: { kind: 'image', accept: 'image/jpeg,image/png', label: 'image', hint: 'JPG or PNG, up to 5 MB' },
  VIDEO: { kind: 'video', accept: 'video/mp4,video/3gpp', label: 'video', hint: 'MP4, up to 16 MB' },
  DOCUMENT: { kind: 'document', accept: 'application/pdf', label: 'document', hint: 'PDF, up to 100 MB' },
};

/** File picker for the image / video / document header of a template. */
function HeaderMediaInput({ format, value, onChange }) {
  const input = useRef(null);
  const spec = HEADER_MEDIA[format];
  const problem = value ? fileProblem(value.file, spec.kind) : null;
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-ink">Header {spec.label}</span>
      <input
        ref={input}
        type="file"
        hidden
        accept={spec.accept}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          if (value?.url) URL.revokeObjectURL(value.url);
          onChange({ file, url: spec.kind === 'document' ? null : URL.createObjectURL(file) });
        }}
      />
      {value ? (
        <div className="flex items-center gap-3 rounded-card border border-line p-2">
          {spec.kind === 'image' ? (
            <img src={value.url} alt="" className="size-12 rounded-control object-cover" />
          ) : (
            <span className="flex size-12 items-center justify-center rounded-control bg-sunken font-mono text-[10px] text-ink-3">{fileExtension(value.file.name)}</span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] text-ink">{value.file.name}</span>
            <span className={problem ? 'text-xs text-danger-ink' : 'text-xs text-ink-3'}>{problem || formatBytes(value.file.size)}</span>
          </span>
          <Button variant="ghost" size="sm" onClick={() => input.current.click()}>
            Change
          </Button>
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            icon={X}
            aria-label="Remove file"
            onClick={() => {
              if (value.url) URL.revokeObjectURL(value.url);
              onChange(null);
            }}
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current.click()}
          className="flex h-20 flex-col items-center justify-center gap-1 rounded-card border border-dashed border-line-strong text-ink-3 transition-colors hover:border-accent hover:text-accent-ink"
        >
          <ImagePlus aria-hidden="true" className="size-5" strokeWidth={1.75} />
          <span className="text-[13px]">Choose {spec.label}</span>
          <span className="text-[11px]">{spec.hint}</span>
        </button>
      )}
    </div>
  );
}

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
  const [headerFile, setHeaderFile] = useState(null);
  const [uploadError, setUploadError] = useState(null);

  const template = templates?.find((t) => t.id === selectedId);
  const headerSpec = template ? HEADER_MEDIA[template.headerFormat] : null;

  const select = (id) => {
    const t = templates.find((x) => x.id === id);
    setSelectedId(id);
    setHeaderFile(null);
    // First variable is almost always the customer's first name.
    setValues(t.sample.map((s, i) => (i === 0 && contactName && !contactName.startsWith('+') && t.category !== 'authentication' ? contactName.split(' ')[0] : s)));
  };

  const headerMissing = Boolean(headerSpec) && (!headerFile || Boolean(fileProblem(headerFile.file, headerSpec.kind)));
  const missing = template ? headerMissing || values.slice(0, varCount(template.body)).some((v) => !v?.trim()) : true;

  const send = async () => {
    setSending(true);
    try {
      let headerMedia;
      if (headerSpec) {
        // Upload first: the template message references the file by its WhatsApp media id.
        const uploaded = await conversationService.uploadMedia(headerFile.file, headerSpec.kind);
        headerMedia = { type: headerSpec.kind, id: uploaded.id, mimeType: headerFile.file.type, filename: headerFile.file.name, localUrl: headerFile.url };
      }
      await onSend({ template, values: values.slice(0, varCount(template.body)), headerMedia });
      setSelectedId(null);
      setHeaderFile(null);
      onClose();
    } catch (err) {
      setUploadError(err.message);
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
              {data.skipped} approved template{data.skipped === 1 ? '' : 's'} with header variables, location headers or special buttons can’t be sent from the inbox yet.
            </p>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {template ? (
            <>
              {headerSpec && (
                <HeaderMediaInput
                  format={template.headerFormat}
                  value={headerFile}
                  onChange={(f) => {
                    setUploadError(null);
                    setHeaderFile(f);
                  }}
                />
              )}
              {uploadError && <p className="text-xs text-danger-ink">{uploadError}</p>}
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
                <TemplatePreview template={template} values={values} headerMediaUrl={headerFile?.url} />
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
