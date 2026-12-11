import { useState } from 'react';
import { Button, Input, Modal, Select, useToast } from '@/components/ui';
import { ROLE_LABELS, ROLES } from '@/config/navigation';
import { userService } from '@/services/userService';

const EMPTY = { name: '', email: '', role: ROLES.ADMIN };
const ROLE_OPTIONS = Object.values(ROLES).map((r) => ({ value: r, label: ROLE_LABELS[r] }));

export function InviteUserModal({ open, onClose, onInvited }) {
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
    const found = {};
    if (!form.name.trim()) found.name = 'Enter their name';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) found.email = 'Enter a valid work email';
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      const user = await userService.invite({ ...form, name: form.name.trim(), email: form.email.trim() });
      toast.success('Invite sent', { description: `${user.email} can sign in after accepting` });
      onInvited(user);
      close();
    } catch (err) {
      if (err.fields) setErrors(err.fields);
      else toast.error('Invite not sent', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={close} dismissible={!saving}>
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-col">
        <Modal.Header title="Invite a user" description="They get an email with a link to set a password. The link expires in 72 hours." />
        <Modal.Body className="flex flex-col gap-4">
          <Input label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} data-autofocus />
          <Input label="Work email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={errors.email} />
          <Select
            label="Role"
            options={ROLE_OPTIONS}
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            hint={form.role === ROLES.SUPER_ADMIN ? 'Super admins can manage users, credentials and the audit log' : 'Admins can message, broadcast and edit flows, but not manage users or credentials'}
          />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="ghost" onClick={close} disabled={saving}>Cancel</Button>
          <Button type="submit" variant="primary" loading={saving}>Send invite</Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}
