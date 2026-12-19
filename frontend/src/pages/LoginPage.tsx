import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { BarChart3, KeyRound, Loader2, Lock } from 'lucide-react';
import { ErrorBanner } from '../components/ErrorBanner';
import { useYearly } from '../context/YearlyContext';

interface LocationState {
  from?: string;
  loadSampleAfterLogin?: boolean;
}

export function LoginPage() {
  const { authUser, authChecked, login, loadSampleData, busyAction, error, clearError } = useYearly();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LocationState | null) || {};
  const destination = state.from || '/dashboard';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  if (authChecked && authUser) {
    return <Navigate to={destination} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await login(username, password);
    if (ok) {
      if (state.loadSampleAfterLogin) {
        await loadSampleData();
      }
      navigate(destination, { replace: true });
    }
  };

  const fillDemo = () => {
    clearError();
    setUsername('admin');
    setPassword('admin');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center px-4 py-12">
      <div className="max-w-md w-full mx-auto space-y-6">
        <Link to="/" className="flex items-center justify-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shadow-xs">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-lg tracking-tight text-[#111827] block leading-none">
              YEARLY
            </span>
            <span className="text-xs text-[#64748B] font-medium">Your Year, Decoded.</span>
          </div>
        </Link>

        <div className="card-surface p-6 sm:p-8 space-y-5">
          <div className="space-y-1 text-center">
            <h1 className="text-xl font-bold text-[#111827]">Sign in to YEARLY</h1>
            <p className="text-sm text-[#64748B]">
              Access your personal analytics, uploads, AI chat, and reports.
            </p>
          </div>

          {error && <ErrorBanner error={error} onDismiss={clearError} />}

          {/* Evaluator Credentials Box */}
          <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB]">
                <KeyRound className="w-3.5 h-3.5" />
                Evaluator / Demo Credentials
              </span>
              <button
                type="button"
                onClick={fillDemo}
                className="text-xs font-semibold text-[#2563EB] hover:underline"
              >
                Fill automatically
              </button>
            </div>
            <div className="text-xs text-[#334155] flex items-center gap-4">
              <span>
                ID: <code className="font-mono font-semibold text-[#111827]">admin</code>
              </span>
              <span>
                Password: <code className="font-mono font-semibold text-[#111827]">admin</code>
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="username" className="block text-xs font-semibold text-[#111827]">
                User ID
              </label>
              <input
                id="username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="password" className="block text-xs font-semibold text-[#111827]">
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="admin"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <button
              type="submit"
              disabled={busyAction === 'login'}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 transition-colors disabled:opacity-60"
            >
              {busyAction === 'login' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>Sign In</span>
                </>
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-[#64748B]">
          <Link to="/" className="hover:text-[#111827] underline">
            ← Back to Landing Page
          </Link>
        </p>
      </div>
    </div>
  );
}
