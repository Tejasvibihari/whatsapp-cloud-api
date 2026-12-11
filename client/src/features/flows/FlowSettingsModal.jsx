import { useState } from 'react';
import { Button, Checkbox, Input, Modal, Select, Textarea } from '@/components/ui';
import { LANGUAGE_OPTIONS } from './nodeCatalog';

/** Name, languages and conversation rules of a flow. Changes apply to the draft; Save flow stores them. */
export function FlowSettingsModal({ open, meta, onClose, onApply }) {
  // Mounted only while open, so it starts from the current draft each time.
  const [form, setForm] = useState(meta);

  const s = form.settings || {};
  const setS = (patch) => setForm((f) => ({ ...f, settings: { ...f.settings, ...patch } }));
  const base = form.languages[0];
  const extra = form.languages.slice(1);
  const toggleLang = (l) => setForm((f) => ({ ...f, languages: f.languages.includes(l) ? f.languages.filter((x) => x !== l) : [...f.languages, l] }));

  return (
    <Modal open={open} onClose={onClose} size="lg">
      <Modal.Header title="Flow settings" description="How this flow talks to customers." />
      <Modal.Body className="flex max-h-[65vh] flex-col gap-5 overflow-y-auto">
        <Input label="Flow name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={120} />
        <Textarea label="Description" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} hint="Only your team sees this" maxLength={500} />

        <fieldset className="flex flex-col gap-3 border-t border-line pt-4">
          <legend className="text-[13px] font-medium text-ink">Languages</legend>
          <Select
            label="Main language"
            options={LANGUAGE_OPTIONS}
            value={base}
            onChange={(e) => setForm((f) => ({ ...f, languages: [e.target.value, ...f.languages.filter((l) => l !== e.target.value && l !== base)] }))}
            hint="Every message is written in this language first."
          />
          <div>
            <p className="mb-2 text-[13px] text-ink-2">Also offer</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {LANGUAGE_OPTIONS.filter((l) => l.value !== base).map((l) => (
                <Checkbox key={l.value} label={l.label} checked={extra.includes(l.value)} onChange={() => toggleLang(l.value)} />
              ))}
            </div>
            <p className="mt-2 text-xs text-ink-3">Add a “Choose language” step so customers can pick. Translate each step from its settings panel.</p>
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-3 border-t border-line pt-4">
          <legend className="text-[13px] font-medium text-ink">Conversation rules</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="End a silent chat after (minutes)" type="number" min={2} max={1440} value={s.sessionTimeoutMinutes ?? 30} onChange={(e) => setS({ sessionTimeoutMinutes: Number(e.target.value) || 30 })} hint="Then the next message starts fresh" />
            <Input label="Wrong replies allowed" type="number" min={0} max={10} value={s.maxRetries ?? 2} onChange={(e) => setS({ maxRetries: Number(e.target.value) })} hint="Before the flow gives up" />
          </div>
          <Input label="When a reply doesn't match the options" value={s.invalidReplyText ?? ''} onChange={(e) => setS({ invalidReplyText: e.target.value })} />
          <Textarea
            label="When the number isn't a registered customer"
            rows={3}
            value={s.notRegisteredText ?? ''}
            onChange={(e) => setS({ notRegisteredText: e.target.value })}
            hint="Sent by Show orders, Pick orders, Create order and Cancel order when the sender isn't in the company database. Write it in all your languages."
          />
          <Input label="When the flow gives up (optional)" value={s.endText ?? ''} onChange={(e) => setS({ endText: e.target.value })} placeholder="Sorry, I didn't get that. Type menu to start again." />
        </fieldset>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="primary"
          disabled={!form.name.trim()}
          onClick={() => {
            onApply({ ...form, name: form.name.trim() });
            onClose();
          }}
        >
          Apply
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
