import { useState } from 'react';
import { Button, Checkbox, Input, Modal, useToast } from '@/components/ui';
import { contactService } from '@/services/contactService';

const EMPTY = { name: '', phone: '+91 ', tags: [] };

const validate = ({ name, phone }) => {
  const e = {};
  if (!name.trim()) e.name = 'Enter the contact’s name';
  const digits = phone.replace(/\D/g, '');
  if (!phone.trim().startsWith('+')) e.phone = 'Start with + and the country code, e.g. +91';
  else if (digits.length < 10 || digits.length > 15) e.phone = 'Enter a full number with country code';
  return e;
};

/** Add one contact. Only contacts who opted in to WhatsApp messages should be added. */
export function AddContactModal({ open, onClose, tags, onCreated }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const close = () => {
    setForm(EMPTY);
    setErrors({});
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      const contact = await contactService.create({ ...form, name: form.name.trim(), phone: form.phone.trim() });
      toast.success('Contact added', { description: contact.name });
      onCreated(contact);
      close();
    } catch (err) {
      if (err.fields) setErrors(err.fields);
      else toast.error('Contact not added', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const toggle = (tag) =>
    setForm((f) => ({ ...f, tags: f.tags.includes(tag) ? f.tags.filter((t) => t !== tag) : [...f.tags, tag] }));

  return (
    <Modal open={open} onClose={close} dismissible={!saving}>
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-col">
        <Modal.Header title="Add contact" description="Add only people who agreed to receive WhatsApp messages from you." />
        <Modal.Body className="flex flex-col gap-4">
          <Input label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} autoComplete="off" required data-autofocus />
          <Input label="WhatsApp number" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} error={errors.phone} hint="Include the country code" inputClassName="font-mono" required />
          <fieldset>
            <legend className="mb-2 text-[13px] font-medium text-ink">Tags</legend>
            <div className="grid grid-cols-2 gap-2">
              {tags.map((t) => (
                <Checkbox key={t} label={t} checked={form.tags.includes(t)} onChange={() => toggle(t)} />
              ))}
            </div>
          </fieldset>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="ghost" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={saving}>
            Add contact
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}
