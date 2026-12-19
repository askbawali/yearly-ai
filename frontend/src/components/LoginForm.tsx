import { useState } from 'react';
import { KeyRound, Loader2, Lock } from 'lucide-react';
import { ErrorBanner } from './ErrorBanner';
import { useYearly } from '../context/YearlyContext';

export function LoginForm({
  idPrefix = 'auth',
  title = 'Workspace Sign In',
  subtitle = 'Sign in to upload files, run Gemini analysis, and export reports.',
  submitLabel = 'Sign In to YEARLY',
  onSuccess,
}: {
  idPrefix?: string;
  title?: string;
  subtitle?: string;
  submitLabel?: string;
  onSuccess?: () => void | Promise<void>;
}) {
  const { login, busyAction, error, clearError } = useYearly();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const userId = `${idPrefix}-username`;
  const passId = `${idPrefix}-password`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await login(username, password);
    if (ok && onSuccess) {
      await onSuccess();
    }
  };

  const fillDemoCredentials = () => {
    clearError();
    setUsername('admin');
    setPassword('admin');
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-[#111827]">{title}</h2>
        <p className="text-xs text-[#475569]">{subtitle}</p>
      </div>

      {error && <ErrorBanner error={error} onDismiss={clearError} />}

      <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-3 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8]">
            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
            Evaluator Credentials
          </span>
          <button
            type="button"
            onClick={fillDemoCredentials}
            className="text-xs font-semibold text-[#1D4ED8] hover:underline focus:outline-none focus:ring-2 focus:ring-[#2563EB] rounded px-1"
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

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label htmlFor={userId} className="block text-xs font-semibold text-[#111827] mb-1">
            User ID
          </label>
          <input
            id={userId}
            type="text"
            autoComplete="username"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="admin"
            className="w-full px-3.5 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </div>

        <div>
          <label htmlFor={passId} className="block text-xs font-semibold text-[#111827] mb-1">
            Password
          </label>
          <input
            id={passId}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="admin"
            className="w-full px-3.5 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </div>

        <button
          type="submit"
          disabled={busyAction === 'login'}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 transition-colors disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#2563EB]"
        >
          {busyAction === 'login' ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Signing in...</span>
            </>
          ) : (
            <>
              <Lock className="w-4 h-4" aria-hidden="true" />
              <span>{submitLabel}</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
