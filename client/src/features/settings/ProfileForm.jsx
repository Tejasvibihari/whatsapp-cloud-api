import { useState } from 'react';
import { Button, Card, Input, useToast } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { accountService } from '@/services/accountService';
import { RoleBadge } from '@/components/common/RoleBadge';

export function ProfileForm() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: user.name, email: user.email });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const dirty = form.name !== user.name || form.email !== user.email;

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!form.name.trim()) found.name = 'Enter your name';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) found.email = 'Enter a valid work email';
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      const saved = await accountService.updateProfile({ name: form.name.trim(), email: form.email.trim() });
      updateUser(saved);
      toast.success('Profile updated');
    } catch (err) {
      toast.error('Profile not saved', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title="Profile" description="How you appear in the audit log and conversation assignments.">
      <form onSubmit={submit} noValidate className="flex max-w-md flex-col gap-4">
        <Input label="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} autoComplete="name" />
        <Input label="Work email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={errors.email} autoComplete="email" />
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-ink">Role</span>
          <span className="flex items-center gap-2">
            <RoleBadge role={user.role} />
            <span className="text-xs text-ink-3">Roles are changed by a super admin</span>
          </span>
        </div>
        <div>
          <Button type="submit" variant="primary" loading={saving} disabled={!dirty}>
            Save profile
          </Button>
        </div>
      </form>
    </Card>
  );
}
