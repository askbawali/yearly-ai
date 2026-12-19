import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  Compass,
  FileText,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import { ErrorBanner } from '../components/ErrorBanner';
import { useYearly } from '../context/YearlyContext';

const FEATURES = [
  {
    icon: BarChart3,
    title: 'Pandas Data Intelligence',
    description:
      'Upload CSV, JSON, TXT, or Markdown logs. Every record keeps its exact source file and row/line reference—nothing is silently discarded.',
  },
  {
    icon: Sparkles,
    title: 'Evidence-Backed Gemini Reasoning',
    description:
      'Eight dedicated Gemini services surface achievements, turning points, and blind spots with confidence levels and verbatim citations.',
  },
  {
    icon: Calendar,
    title: '12-Month Pattern Analytics',
    description:
      'Interactive Recharts timelines distinguish missing months from zero activity so you never mistake gaps for inactivity.',
  },
  {
    icon: MessageSquare,
    title: 'Interactive AI Analyst Chat',
    description:
      'Ask open-ended questions, verify supporting records, challenge conclusions, and re-run reasoning with conversation context.',
  },
  {
    icon: Compass,
    title: 'Grounded Next-Year Planning',
    description:
      'Turn observed patterns into 5 priorities, measurable goals, 12 monthly milestones, habits, and stop-doing commitments.',
  },
  {
    icon: Lock,
    title: 'Privacy-First & Shareable PDF',
    description:
      'Mark sensitive files or individual notes private so they are strictly excluded before AI prompts or PDF report generation.',
  },
];

export function LandingPage() {
  const navigate = useNavigate();
  const { authUser, login, logout, loadSampleData, busyAction, error, clearError } = useYearly();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const handleExploreDemo = async () => {
    if (!authUser) {
      navigate('/login', { state: { from: '/dashboard', loadSampleAfterLogin: true } });
      return;
    }
    await loadSampleData();
    navigate('/dashboard');
  };

  const handleInlineLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await login(username, password);
    if (ok) {
      navigate('/dashboard');
    }
  };

  const fillDemoCredentials = () => {
    clearError();
    setUsername('admin');
    setPassword('admin');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#111827]">
      {/* Top Navbar */}
      <header className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#2563EB] text-white flex items-center justify-center">
              <BarChart3 className="w-4 h-4" />
            </div>
            <span className="font-bold text-base tracking-tight">YEARLY</span>
          </div>
          <div className="flex items-center gap-3">
            {authUser ? (
              <>
                <Link
                  to="/dashboard"
                  className="text-sm font-medium px-4 py-2 rounded-xl bg-[#2563EB] text-white hover:bg-blue-700 transition-colors"
                >
                  Open Dashboard
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#111827] px-3 py-1.5"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-medium text-[#64748B] hover:text-[#111827] px-3 py-1.5"
                >
                  Sign In
                </Link>
                <Link
                  to="/login"
                  className="text-sm font-medium px-4 py-2 rounded-xl bg-[#2563EB] text-white hover:bg-blue-700 transition-colors"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero + Inline Login Panel */}
      <section className="max-w-6xl mx-auto px-4 sm:px-8 pt-12 pb-14 sm:pt-20 sm:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#E2E8F0] text-xs font-medium text-[#64748B]">
              <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Powered by Google Gemini & Pandas</span>
            </div>

            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#111827] leading-[1.12]">
              YEARLY — <span className="text-[#2563EB]">Your Year, Decoded.</span>
            </h1>

            <p className="text-lg text-[#64748B] leading-relaxed">
              Transform a year of scattered journals, calendar exports, milestones, and CSV metrics
              into rigorous, evidence-backed insights, interactive monthly visualisations, and a
              concrete action plan for next year.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                type="button"
                disabled={busyAction === 'sample'}
                onClick={handleExploreDemo}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 transition-colors shadow-xs disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                {busyAction === 'sample' ? 'Loading Demo...' : 'Explore Live Sample Demo'}
              </button>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white border border-[#E2E8F0] text-[#111827] text-sm font-semibold hover:bg-slate-50 transition-colors"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="w-4 h-4 text-[#64748B]" />
              </Link>
            </div>
          </div>

          {/* Inline Login Panel */}
          <div className="lg:col-span-5">
            <div className="card-surface p-6 sm:p-7 space-y-4">
              {authUser ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#16A34A]">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Signed in as {authUser}</span>
                  </div>
                  <p className="text-sm text-[#64748B]">
                    Your session is active. Jump straight to your Dashboard or load the 12-month
                    fictional demonstration dataset.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <Link
                      to="/dashboard"
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700"
                    >
                      Go to Dashboard
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={logout}
                      className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] text-sm font-medium text-[#111827] hover:bg-slate-50"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-1">
                    <h2 className="text-lg font-bold text-[#111827]">Workspace Sign In</h2>
                    <p className="text-xs text-[#64748B]">
                      Sign in to upload files, run Gemini analysis, and export reports.
                    </p>
                  </div>

                  {error && <ErrorBanner error={error} onDismiss={clearError} />}

                  <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB]">
                        <KeyRound className="w-3.5 h-3.5" />
                        Evaluator Credentials
                      </span>
                      <button
                        type="button"
                        onClick={fillDemoCredentials}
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
                        Password:{' '}
                        <code className="font-mono font-semibold text-[#111827]">admin</code>
                      </span>
                    </div>
                  </div>

                  <form onSubmit={handleInlineLogin} className="space-y-3">
                    <div>
                      <label htmlFor="hero-user" className="block text-xs font-semibold text-[#111827] mb-1">
                        User ID
                      </label>
                      <input
                        id="hero-user"
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="admin"
                        className="w-full px-3.5 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                      />
                    </div>
                    <div>
                      <label htmlFor="hero-pass" className="block text-xs font-semibold text-[#111827] mb-1">
                        Password
                      </label>
                      <input
                        id="hero-pass"
                        type="password"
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
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 transition-colors disabled:opacity-60"
                    >
                      {busyAction === 'login' ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Signing in...</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-4 h-4" />
                          <span>Sign In to YEARLY</span>
                        </>
                      )}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="max-w-6xl mx-auto px-4 sm:px-8 pb-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <div key={title} className="card-surface card-hover p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
                <Icon className="w-5 h-5" />
              </div>
              <h2 className="text-base font-semibold text-[#111827]">{title}</h2>
              <p className="text-sm text-[#64748B] leading-relaxed">{description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Workflow Strip */}
      <section className="border-t border-[#E2E8F0] bg-white py-14">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-[#111827]">From raw records to next-year clarity</h2>
              <p className="text-sm text-[#64748B] mt-1">
                Zero fabricated metrics. Complete source traceability. Strict privacy exclusions.
              </p>
            </div>
            <Link
              to="/report"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#2563EB] hover:underline"
            >
              <FileText className="w-4 h-4" />
              Preview Shareable Report
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
              <span className="text-xs font-semibold text-[#2563EB]">STEP 1 — INGEST & VERIFY</span>
              <h3 className="font-semibold text-[#111827]">Upload or load sample data</h3>
              <p className="text-sm text-[#64748B]">
                Pandas validates columns, extracts dates, flags unparseable rows, and preserves
                every record ID.
              </p>
            </div>
            <div className="p-5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
              <span className="text-xs font-semibold text-[#2563EB]">STEP 2 — PROTECT & ANALYZE</span>
              <h3 className="font-semibold text-[#111827]">Exclude private notes, decode patterns</h3>
              <p className="text-sm text-[#64748B]">
                Mark private files or entries before Gemini synthesizes achievements, turning
                points, and challenges.
              </p>
            </div>
            <div className="p-5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
              <span className="text-xs font-semibold text-[#2563EB]">STEP 3 — PLAN & EXPORT</span>
              <h3 className="font-semibold text-[#111827]">Build next year & export PDF</h3>
              <p className="text-sm text-[#64748B]">
                Chat with your evidence, track next-year milestones, and export a clean print-ready
                PDF report.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
