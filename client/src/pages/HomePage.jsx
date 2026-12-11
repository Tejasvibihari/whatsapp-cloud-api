import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { checkServerHealth } from '@/store/slices/appSlice';

function HomePage() {
  const dispatch = useAppDispatch();
  const { serverStatus, healthData, error } = useAppSelector((state) => state.app);

  useEffect(() => {
    dispatch(checkServerHealth());
  }, [dispatch]);

  return (
    <section className="mx-auto max-w-xl px-6 py-16">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-8 shadow-xl space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">
            React + Node.js Starter Ready
          </h1>
          <p className="text-sm text-slate-400">
            Configured with React Router DOM, Redux Toolkit, Axios, and Tailwind CSS.
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-300">Backend Status</span>
            <button
              type="button"
              onClick={() => dispatch(checkServerHealth())}
              className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition cursor-pointer"
            >
              Recheck
            </button>
          </div>

          {serverStatus === 'loading' && (
            <p className="text-sm text-amber-400">Checking /api/health...</p>
          )}
          {serverStatus === 'succeeded' && (
            <div className="text-sm text-emerald-400 space-y-1">
              <p>Connected: {healthData?.message}</p>
              <p className="text-xs text-slate-500">Timestamp: {healthData?.timestamp}</p>
            </div>
          )}
          {serverStatus === 'failed' && (
            <p className="text-sm text-rose-400">
              Disconnected ({error}). Start the backend server on port 5000.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

export default HomePage;
