import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  BarChart3,
  Calendar,
  Compass,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Shield,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useYearly } from '../context/YearlyContext';
import { ErrorBanner } from './ErrorBanner';
import { SampleBanner } from './SampleBanner';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/upload', label: 'Data Upload', icon: Upload },
  { to: '/analysis', label: 'Year Analysis', icon: Sparkles },
  { to: '/monthly', label: 'Monthly Insights', icon: Calendar },
  { to: '/chat', label: 'AI Analyst Chat', icon: MessageSquare },
  { to: '/planning', label: 'Future Planning', icon: Compass },
  { to: '/report', label: 'Shareable Report', icon: FileText },
  { to: '/privacy', label: 'Privacy Settings', icon: Shield },
];

export function Layout() {
  const { authUser, logout, workspace, selectYear, error, clearError, loadSampleData } = useYearly();
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboard = workspace?.dashboard;
  const availableYears = dashboard?.available_years?.length
    ? dashboard.available_years
    : [workspace?.selected_year || 2026];

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#111827]">
      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/30 lg:hidden no-print"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 shrink-0 bg-white border-r border-[#E2E8F0] flex flex-col transition-transform duration-200 lg:static no-print ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#E2E8F0]">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-[#2563EB] text-white flex items-center justify-center shadow-xs">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <span className="font-bold text-[15px] tracking-tight text-[#111827] block leading-none">
                YEARLY
              </span>
              <span className="text-[11px] text-[#64748B] font-medium">Your Year, Decoded.</span>
            </div>
          </Link>
          <button
            type="button"
            className="lg:hidden p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-50 text-[#2563EB]'
                    : 'text-[#64748B] hover:bg-slate-50 hover:text-[#111827]'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Bottom Status Card */}
        <div className="p-4 border-t border-[#E2E8F0] space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#64748B] font-medium">Gemini Engine</span>
            {dashboard?.gemini_configured ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#16A34A]">
                <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
                Ready
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#F59E0B]">
                <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
                API Key Needed
              </span>
            )}
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#64748B] font-medium">Privacy Shield</span>
            <span className="text-[#111827] font-medium">
              {(dashboard?.private_files_count || 0) + (dashboard?.private_records_count || 0)} excluded
            </span>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-xs">
            <span className="text-[#64748B]">
              Signed in as <strong className="text-[#111827]">{authUser}</strong>
            </span>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1 font-medium text-[#64748B] hover:text-[#111827]"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-[#E2E8F0] px-4 sm:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#E2E8F0] text-[#111827] hover:bg-slate-50"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <label htmlFor="year-select" className="text-xs font-medium text-[#64748B] hidden sm:inline">
                Analysis Year
              </label>
              <select
                id="year-select"
                value={workspace?.selected_year || 2026}
                onChange={(e) => selectYear(Number(e.target.value))}
                className="text-sm font-semibold bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-1.5 text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {!workspace?.is_sample_mode && (dashboard?.uploaded_files_count || 0) === 0 && (
              <button
                type="button"
                onClick={() => loadSampleData()}
                className="text-xs sm:text-sm font-medium px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-[#111827] hover:bg-slate-50 transition-colors"
              >
                Load Sample Data
              </button>
            )}
            <Link
              to="/upload"
              className="text-xs sm:text-sm font-medium px-3.5 py-1.5 rounded-lg bg-[#2563EB] text-white hover:bg-blue-700 transition-colors"
            >
              Upload Data
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
          <div className="no-print space-y-4">
            <SampleBanner />
            {error && <ErrorBanner error={error} onDismiss={clearError} />}
          </div>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
