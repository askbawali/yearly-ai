import { Loader2 } from 'lucide-react';
import { Navigate, useLocation } from 'react-router-dom';
import { useYearly } from '../context/YearlyContext';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { authUser, authChecked } = useYearly();
  const location = useLocation();

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-sm text-[#64748B] gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
        <span>Verifying session...</span>
      </div>
    );
  }

  if (!authUser) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}
