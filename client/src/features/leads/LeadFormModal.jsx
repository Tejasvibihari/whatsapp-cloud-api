import { useState } from 'react';
import { Button, Checkbox, Input, Modal, Textarea, useToast } from '@/components/ui';
import { leadService } from '@/services/leadService';

const fromLead = (l) => ({
  name: l?.name || '',
  phone: l?.phone || (l ? `+${l.waId}` : ''),
  email: l?.email || '',
  city: l?.city || '',
  tags: (l?.tags || []).join(', '),
  notes: l?.notes || '',
  optedOut: Boolean(l?.optedOut),
});

function validate(form) {
  const e = {};
  const digits = form.phone.replace(/\D/g, '');
  if (!digits) e.phone = 'Enter the WhatsApp number';
  else if (digits.length < 10 || digits.length > 15) e.phone = 'Enter a full number. 10-digit numbers get +91.';
  if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) e.email = 'Enter a valid email or leave it empty';
  return e;
}

/** Add a lead by hand, or edit one. Mounted only while open. */
export function LeadFormModal({ lead, onClose, onSaved }) {
  const toast = useToast();
  const editing = Boolean(lead);
  const [form, setForm] = useState(() => fromLead(lead));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      const body = { ...form, tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean) };
      const saved = editing ? await leadService.update(lead.id, body) : await leadService.create(body);
      toast.success(editing ? 'Lead saved' : 'Lead added', { description: saved.name || `+${saved.waId}` });
      onSaved(saved);
      onClose();
    } catch (err) {
      if (err.status === 409) setErrors({ phone: err.message });
      else toast.error(editing ? 'Lead not saved' : 'Lead not added', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} dismissible={!saving}>
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-col">
        <Modal.Header title={editing ? 'Edit lead' : 'Add lead'} description="Add only people who agreed to receive WhatsApp messages from you." />
        <Modal.Body className="flex flex-col gap-4">
          <Input label="Name" value={form.name} onChange={set('name')} autoComplete="off" data-autofocus />
          <Input label="WhatsApp number" type="tel" value={form.phone} onChange={set('phone')} error={errors.phone} hint="With country code, e.g. +91 98765 43210" inputClassName="font-mono" required />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} />
            <Input label="City" value={form.city} onChange={set('city')} />
          </div>
          <Input label="Tags" value={form.tags} onChange={set('tags')} hint="Separate with commas, e.g. expo-2026, interested" />
          <Textarea label="Notes" rows={3} maxLength={1000} value={form.notes} onChange={set('notes')} />
          {editing && <Checkbox label="Opted out: never include in broadcasts" checked={form.optedOut} onChange={set('optedOut')} />}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="ghost" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" variant="primary" loading={saving}>{editing ? 'Save lead' : 'Add lead'}</Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}
