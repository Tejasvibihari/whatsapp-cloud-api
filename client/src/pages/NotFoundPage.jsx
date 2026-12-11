import { Link } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';

function NotFoundPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="text-center space-y-4">
        <h1 className="text-5xl font-bold text-slate-200">404</h1>
        <p className="text-slate-400">Page not found.</p>
        <Link
          to={ROUTES.HOME}
          className="inline-block rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 transition"
        >
          Back to Home
        </Link>
      </div>
    </main>
  );
}

export default NotFoundPage;
