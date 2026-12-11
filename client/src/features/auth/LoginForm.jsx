import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Alert, Button, Input } from '@/components/ui';
import { ROLE_LABELS, ROLES } from '@/config/navigation';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_REGEX = /^\+?[0-9]{7,15}$/;

const validate = ({ role, identifier, password }) => {
  const errors = {};
  const id = identifier.trim();
  const normalizedMobile = id.replace(/[\s-]/g, '');

  if (role === ROLES.SUPER_ADMIN) {
    if (!id) {
      errors.identifier = 'Enter your email address';
    } else if (!EMAIL_REGEX.test(id)) {
      errors.identifier = 'Enter a valid email address';
    }
  } else {
    if (!id) {
      errors.identifier = 'Enter your email or mobile number';
    } else if (!EMAIL_REGEX.test(id) && !MOBILE_REGEX.test(normalizedMobile)) {
      errors.identifier = 'Enter a valid email address or mobile number';
    }
  }

  if (!password) {
    errors.password = 'Enter your password';
  } else if (password.length < 6) {
    errors.password = 'Password must be at least 6 characters';
  }

  return errors;
};

/**
 * Role-aware login form for Admin (email or mobile) and Super Admin (email).
 * @param {(values) => Promise<void>} onSubmit  should throw on failure
 */
export function LoginForm({ onSubmit }) {
  const [values, setValues] = useState({
    role: ROLES.ADMIN,
    identifier: '',
    password: '',
  });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState(null);
  const [showPassword, setShowPassword] = useState(false);

  const visibleErrors = Object.fromEntries(
    Object.entries(errors).filter(([k]) => touched[k])
  );

  const isSuperAdmin = values.role === ROLES.SUPER_ADMIN;

  const selectRole = (role) => {
    const next = { ...values, role };
    setValues(next);
    setFailure(null);
    if (touched.identifier) {
      setErrors(validate(next));
    }
  };

  const update = (field) => (e) => {
    const next = { ...values, [field]: e.target.value };
    setValues(next);
    if (touched[field]) setErrors(validate(next));
  };

  const blur = (field) => () => {
    setTouched((t) => ({ ...t, [field]: true }));
    setErrors(validate(values));
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    setTouched({ identifier: true, password: true });
    if (Object.keys(found).length) {
      document.getElementById(`login-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    setFailure(null);
    setSubmitting(true);
    try {
      await onSubmit({
        role: values.role,
        identifier: values.identifier.trim(),
        password: values.password,
      });
    } catch (err) {
      setFailure(err.message);
      setSubmitting(false);
    }
  };

  return (
    <form
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-4"
      aria-describedby={failure ? 'login-failure' : undefined}
    >
      {failure && (
        <Alert
          variant="error"
          title="Sign-in failed"
          onDismiss={() => setFailure(null)}
        >
          <span id="login-failure">{failure}</span>
        </Alert>
      )}

      <div role="radiogroup" aria-label="Account role" className="grid grid-cols-2 gap-2">
        {[ROLES.ADMIN, ROLES.SUPER_ADMIN].map((roleOption) => {
          const active = values.role === roleOption;
          return (
            <button
              key={roleOption}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={submitting}
              onClick={() => selectRole(roleOption)}
              className={`rounded-control border px-3 py-2 text-xs font-medium transition cursor-pointer ${
                active
                  ? 'border-accent bg-accent/10 text-ink'
                  : 'border-line bg-surface text-ink-2 hover:border-line-strong'
              }`}
            >
              {ROLE_LABELS[roleOption]}
            </button>
          );
        })}
      </div>

      <Input
        id="login-identifier"
        label={isSuperAdmin ? 'Email' : 'Email or mobile number'}
        placeholder={isSuperAdmin ? 'superadmin@company.com' : 'admin@company.com or +919876543210'}
        autoComplete={isSuperAdmin ? 'email' : 'username'}
        autoCapitalize="none"
        spellCheck={false}
        value={values.identifier}
        onChange={update('identifier')}
        onBlur={blur('identifier')}
        error={visibleErrors.identifier}
        disabled={submitting}
        required
      />

      <Input
        id="login-password"
        label="Password"
        type={showPassword ? 'text' : 'password'}
        autoComplete="current-password"
        value={values.password}
        onChange={update('password')}
        onBlur={blur('password')}
        error={visibleErrors.password}
        disabled={submitting}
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

      <Button
        type="submit"
        variant="primary"
        size="lg"
        loading={submitting}
        className="mt-2 w-full"
      >
        {submitting ? 'Signing in' : `Sign in as ${ROLE_LABELS[values.role]}`}
      </Button>
    </form>
  );
}
