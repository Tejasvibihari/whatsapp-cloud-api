import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Alert, Button, Input } from '@/components/ui';

const validate = ({ identifier, password }) => {
  const errors = {};
  const id = identifier.trim();
  if (!id) errors.identifier = 'Enter your username or work email';
  else if (id.includes('@') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(id)) errors.identifier = 'This email address looks incomplete';
  if (!password) errors.password = 'Enter your password';
  else if (password.length < 8) errors.password = 'Passwords are at least 8 characters';
  return errors;
};

/**
 * Username/email + password form with inline validation.
 * @param {(values) => Promise<void>} onSubmit  should throw on failure
 */
export function LoginForm({ onSubmit, initialValues }) {
  const [values, setValues] = useState(initialValues ?? { identifier: '', password: '' });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState(null);
  const [showPassword, setShowPassword] = useState(false);

  const visibleErrors = Object.fromEntries(Object.entries(errors).filter(([k]) => touched[k]));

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
      await onSubmit({ identifier: values.identifier.trim(), password: values.password });
    } catch (err) {
      setFailure(err.message);
      setSubmitting(false);
    }
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4" aria-describedby={failure ? 'login-failure' : undefined}>
      {failure && (
        <Alert variant="error" title="Sign-in failed" onDismiss={() => setFailure(null)}>
          <span id="login-failure">{failure} Check the details and try again.</span>
        </Alert>
      )}
      <Input
        id="login-identifier"
        label="Username or email"
        autoComplete="username"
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
      <Button type="submit" variant="primary" size="lg" loading={submitting} className="mt-2 w-full">
        {submitting ? 'Signing in' : 'Sign in'}
      </Button>
    </form>
  );
}
