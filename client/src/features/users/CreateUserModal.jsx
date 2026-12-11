import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Button, Input, Modal, useToast } from '@/components/ui';
import { userService } from '@/services/userService';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_REGEX = /^\+?[0-9]{7,15}$/;

const EMPTY = {
  name: '',
  identifier: '',
  password: '',
  businessName: '',
};

export function CreateUserModal({ open, onClose, onCreated }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const close = () => {
    setForm(EMPTY);
    setErrors({});
    setShowPassword(false);
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    const name = form.name.trim();
    const identifier = form.identifier.trim();
    const normalizedMobile = identifier.replace(/[\s-]/g, '');

    if (name.length < 2) {
      found.name = 'Name must be at least 2 characters';
    }
    if (!identifier) {
      found.identifier = 'Enter an email or mobile number';
    } else if (
      !EMAIL_REGEX.test(identifier) &&
      !MOBILE_REGEX.test(normalizedMobile)
    ) {
      found.identifier = 'Enter a valid email address or mobile number';
    }
    if (!form.password || form.password.length < 6) {
      found.password = 'Password must be at least 6 characters';
    }

    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      const user = await userService.create({
        name,
        identifier,
        password: form.password,
        businessName: form.businessName.trim(),
      });
      toast.success('User created', {
        description: `${user.email || user.mobileNumber} can now sign in`,
      });
      onCreated(user);
      close();
    } catch (err) {
      toast.error('Could not create user', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={close} dismissible={!saving}>
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-col">
        <Modal.Header
          title="Create user"
          description="Create an admin account using an email or mobile number and password."
        />
        <Modal.Body className="flex flex-col gap-4">
          <Input
            label="Name"
            placeholder="Jane Doe"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            error={errors.name}
            disabled={saving}
            data-autofocus
            required
          />
          <Input
            label="Email or mobile number"
            placeholder="admin@company.com or +919876543210"
            autoCapitalize="none"
            spellCheck={false}
            value={form.identifier}
            onChange={(e) => setForm({ ...form, identifier: e.target.value })}
            error={errors.identifier}
            disabled={saving}
            required
          />
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Minimum 6 characters"
            autoComplete="new-password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            error={errors.password}
            disabled={saving}
            required
            trailing={
              <Button
                variant="ghost"
                size="sm"
                iconOnly
                icon={showPassword ? EyeOff : Eye}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((s) => !s)}
                className="size-7"
              />
            }
          />
          <Input
            label="Business name (optional)"
            placeholder="Acme Corp"
            value={form.businessName}
            onChange={(e) => setForm({ ...form, businessName: e.target.value })}
            disabled={saving}
          />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="ghost" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={saving}>
            Create user
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}
