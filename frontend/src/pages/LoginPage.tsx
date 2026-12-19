import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { BarChart3 } from 'lucide-react';
import { LoginForm } from '../components/LoginForm';
import { useYearly } from '../context/YearlyContext';

interface LocationState {
  from?: string;
  loadSampleAfterLogin?: boolean;
}

export function LoginPage() {
  const { authUser, authChecked, loadSampleData } = useYearly();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LocationState | null) || {};
  const destination = state.from || '/dashboard';

  if (authChecked && authUser) {
    return <Navigate to={destination} replace />;
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center px-4 py-12">
      <div className="max-w-md w-full mx-auto space-y-6">
        <Link to="/" className="flex items-center justify-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shadow-xs">
            <BarChart3 className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <span className="font-bold text-lg tracking-tight text-[#111827] block leading-none">
              YEARLY
            </span>
            <span className="text-xs text-[#475569] font-medium">Your Year, Decoded.</span>
          </div>
        </Link>

        <div className="card-surface p-6 sm:p-8">
          <LoginForm
            idPrefix="page"
            title="Sign in to YEARLY"
            subtitle="Access your personal analytics, uploads, AI chat, and reports."
            submitLabel="Sign In"
            onSuccess={async () => {
              if (state.loadSampleAfterLogin) {
                await loadSampleData();
              }
              navigate(destination, { replace: true });
            }}
          />
        </div>

        <p className="text-center text-xs text-[#475569]">
          <Link to="/" className="hover:text-[#111827] underline">
            ← Back to Landing Page
          </Link>
        </p>
      </div>
    </div>
  );
}
