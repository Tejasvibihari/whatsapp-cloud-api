import { useLocation, useNavigate } from 'react-router-dom';
import { PRODUCT_NAME, PRODUCT_TAGLINE } from '@/config/app';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/hooks/useAuth';
import { LoginForm } from '@/features/auth/LoginForm';
import { BrandMark } from '@/layouts/BrandMark';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const onSubmit = async (credentials) => {
    await login(credentials);
    const from = location.state?.from;
    navigate(from && from !== ROUTES.LOGIN ? from : ROUTES.DASHBOARD, {
      replace: true,
    });
  };

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-sm">
        <BrandMark className="mb-8" />
        <h1 className="text-2xl leading-8 font-medium text-ink">
          Sign in to {PRODUCT_NAME}
        </h1>
        <p className="mt-1 text-sm text-ink-2">{PRODUCT_TAGLINE}</p>

        <div className="mt-8 rounded-panel border border-line bg-surface p-6 shadow-hairline">
          <LoginForm onSubmit={onSubmit} />
        </div>
      </div>
    </main>
  );
}
