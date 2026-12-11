import { useState } from 'react';
import { Button, Card, Input, useToast } from '@/components/ui';
import { accountService } from '@/services/accountService';

const EMPTY = { current: '', next: '', confirm: '' };

export function PasswordForm() {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!form.current) found.current = 'Enter your current password';
    if (form.next.length < 12) found.next = 'Use at least 12 characters';
    else if (form.next === form.current) found.next = 'Choose a password you haven’t used here';
    if (form.confirm !== form.next) found.confirm = 'Passwords don’t match';
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      await accountService.changePassword(form);
      setForm(EMPTY);
      toast.success('Password changed', { description: 'Other sessions were signed out' });
    } catch (err) {
      toast.error('Password not changed', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title="Password" description="Changing it signs you out everywhere else.">
      <form onSubmit={submit} noValidate className="flex max-w-md flex-col gap-4">
        <Input label="Current password" type="password" autoComplete="current-password" value={form.current} onChange={set('current')} error={errors.current} />
        <Input label="New password" type="password" autoComplete="new-password" value={form.next} onChange={set('next')} error={errors.next} hint="At least 12 characters" />
        <Input label="Confirm new password" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} />
        <div>
          <Button type="submit" loading={saving}>
            Change password
          </Button>
        </div>
      </form>
    </Card>
  );
}
