import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui';
import { PRODUCT_NAME, PRODUCT_TAGLINE } from '@/config/app';
import { ROLE_LABELS } from '@/config/navigation';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/hooks/useAuth';
import { LoginForm } from '@/features/auth/LoginForm';
import { BrandMark } from '@/layouts/BrandMark';
import { DEMO_ACCOUNTS } from '@/services/mock/data/users';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [prefill, setPrefill] = useState(null);

  const onSubmit = async (credentials) => {
    await login(credentials);
    const from = location.state?.from;
    navigate(from && from !== ROUTES.LOGIN ? from : ROUTES.DASHBOARD, { replace: true });
  };

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-sm">
        <BrandMark className="mb-8" />
        <h1 className="text-2xl leading-8 font-medium text-ink">Sign in to {PRODUCT_NAME}</h1>
        <p className="mt-1 text-sm text-ink-2">{PRODUCT_TAGLINE} for Saanjh Foods</p>

        <div className="mt-8 rounded-panel border border-line bg-surface p-6 shadow-hairline">
          <LoginForm key={prefill?.identifier ?? 'empty'} initialValues={prefill} onSubmit={onSubmit} />
        </div>

        <section aria-labelledby="demo-heading" className="mt-6 rounded-card border border-dashed border-line-strong px-4 py-3">
          <h2 id="demo-heading" className="text-xs text-ink-3">
            Demo accounts (mock auth)
          </h2>
          <ul className="mt-2 flex flex-col gap-1">
            {DEMO_ACCOUNTS.map((a) => (
              <li key={a.id} className="flex items-center gap-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] text-ink">{ROLE_LABELS[a.role]}</span>
                  <span className="block truncate font-mono text-xs text-ink-3">
                    {a.username} / {a.password}
                  </span>
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setPrefill({ identifier: a.username, password: a.password })}
                  aria-label={`Fill in the ${ROLE_LABELS[a.role]} demo account`}
                >
                  Use
                </Button>
              </li>
            ))}
          </ul>
        </section>

        <p className="mt-6 text-xs text-ink-3">Accounts are created by a super admin. Ask yours if you can’t sign in.</p>
      </div>
    </main>
  );
}
