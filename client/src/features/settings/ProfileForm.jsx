import { useState } from 'react';
import { Button, Card, Input, useToast } from '@/components/ui';
import { RoleBadge } from '@/components/common/RoleBadge';
import { ROLES } from '@/config/navigation';
import { useAuth } from '@/hooks/useAuth';
import { profileService } from '@/services/profileService';

const fromUser = (u) => ({ name: u.name || '', email: u.email || '', mobileNumber: u.mobileNumber || '', businessName: u.businessName || '' });

/** Name and contact details of the signed-in account, saved to the server. */
export function ProfileForm() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const isAdmin = user.role === ROLES.ADMIN;
  const [form, setForm] = useState(() => fromUser(user));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const initial = fromUser(user);
  const dirty = Object.keys(form).some((k) => form[k] !== initial[k]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (form.name.trim().length < 2) found.name = 'Enter your name (at least 2 characters)';
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) found.email = 'Enter a valid email';
    if (!isAdmin && !form.email.trim()) found.email = 'Enter your email';
    if (isAdmin && form.mobileNumber.trim() && !/^\+?[0-9]{7,15}$/.test(form.mobileNumber.replace(/[\s-]/g, ''))) found.mobileNumber = 'Enter 7–15 digits, optionally starting with +';
    if (isAdmin && !form.email.trim() && !form.mobileNumber.trim()) found.email = 'Keep an email or a mobile number to sign in with';
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      const body = isAdmin
        ? { name: form.name.trim(), email: form.email.trim(), mobileNumber: form.mobileNumber.trim(), businessName: form.businessName.trim() }
        : { name: form.name.trim(), email: form.email.trim() };
      const saved = await profileService.update(user.role, body);
      updateUser({ name: saved.name, email: saved.email, mobileNumber: saved.mobileNumber, businessName: saved.businessName });
      setForm(fromUser({ ...user, ...saved }));
      toast.success('Profile updated');
    } catch (err) {
      if (err.status === 409) setErrors({ [/mobile/i.test(err.message) ? 'mobileNumber' : 'email']: err.message });
      else toast.error('Profile not saved', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title="Profile" description={isAdmin ? 'Your details and the business name shown in this dashboard.' : 'Your super admin details.'}>
      <form onSubmit={submit} noValidate className="flex max-w-md flex-col gap-4">
        <Input label="Full name" value={form.name} onChange={set('name')} error={errors.name} autoComplete="name" />
        {isAdmin && <Input label="Business name" value={form.businessName} onChange={set('businessName')} hint="For example: Repairo Moto" />}
        <Input label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" hint="You can sign in with it" />
        {isAdmin && (
          <Input label="Mobile number" type="tel" value={form.mobileNumber} onChange={set('mobileNumber')} error={errors.mobileNumber} inputClassName="font-mono" hint="You can sign in with it" />
        )}
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-ink">Role</span>
          <span className="flex items-center gap-2">
            <RoleBadge role={user.role} />
            {isAdmin && <span className="text-xs text-ink-3">Roles are changed by a super admin</span>}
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
