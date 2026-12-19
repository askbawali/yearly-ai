import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  Calendar,
  FileSpreadsheet,
  GitCommitHorizontal,
  Loader2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { InsightCard } from '../components/InsightCard';
import { useYearly } from '../context/YearlyContext';

export function DashboardPage() {
  const { workspace, loading, busyAction, runAnalysis, loadSampleData } = useYearly();

  if (loading || !workspace) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-[#64748B] gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
        <span>Loading workspace...</span>
      </div>
    );
  }

  const { dashboard, cached_analysis } = workspace;
  const hasFiles = dashboard.uploaded_files_count > 0;

  if (!hasFiles) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#111827]">Welcome to YEARLY</h1>
            <p className="text-sm text-[#64748B] mt-1">
              Your AI-powered Year-in-Review workspace for {dashboard.selected_year}.
            </p>
          </div>
        </div>
        <EmptyState />
      </div>
    );
  }

  const topCategories = Object.entries(dashboard.category_breakdown)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const achievementHighlights = cached_analysis?.achievements.achievements.slice(0, 3) || [];
  const difficultPeriods = cached_analysis?.challenges.difficult_periods.slice(0, 2) || [];
  const keyPatterns = cached_analysis?.monthly_patterns.cross_month_patterns.slice(0, 2) || [];
  const recentInsights = cached_analysis?.year_summary.primary_insights.slice(0, 3) || [];

  return (
    <div className="space-y-6">
      {/* Header & Generate Analysis CTA */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold text-[#111827]">
              {dashboard.selected_year} Overview
            </h1>
            {dashboard.is_sample_mode && (
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-[#2563EB] border border-blue-200">
                Sample Demo
              </span>
            )}
          </div>
          <p className="text-sm text-[#64748B] mt-1">
            Welcome back. Review your deterministic activity metrics and Gemini-decoded patterns.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {!dashboard.is_sample_mode && (
            <button
              type="button"
              onClick={() => loadSampleData()}
              disabled={busyAction === 'sample'}
              className="px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs sm:text-sm font-medium text-[#111827] hover:bg-slate-50"
            >
              Switch to Sample Data
            </button>
          )}
          <button
            type="button"
            disabled={busyAction === 'analysis'}
            onClick={() => runAnalysis(Boolean(cached_analysis))}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 transition-colors disabled:opacity-60"
          >
            {busyAction === 'analysis' ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Analyzing {dashboard.selected_year}...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>{cached_analysis ? 'Regenerate Analysis' : 'Generate AI Analysis'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Selected Year</span>
            <Calendar className="w-4 h-4 text-[#2563EB]" />
          </div>
          <p className="text-2xl font-bold text-[#111827]">{dashboard.selected_year}</p>
          <p className="text-xs text-[#64748B]">
            {dashboard.is_sample_mode ? 'Fictional demonstration year' : 'Active analysis period'}
          </p>
        </div>

        <div className="card-surface p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Uploaded Files</span>
            <FileSpreadsheet className="w-4 h-4 text-[#2563EB]" />
          </div>
          <p className="text-2xl font-bold text-[#111827]">{dashboard.uploaded_files_count}</p>
          <p className="text-xs text-[#64748B]">
            {dashboard.active_files_count} active · {dashboard.private_files_count} private
          </p>
        </div>

        <div className="card-surface p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Months with Data</span>
            <TrendingUp className="w-4 h-4 text-[#16A34A]" />
          </div>
          <p className="text-2xl font-bold text-[#111827]">
            {dashboard.months_with_data.length} <span className="text-base font-normal text-[#64748B]">/ 12</span>
          </p>
          <p className="text-xs text-[#64748B]">
            {dashboard.months_with_data.length === 12
              ? 'Full 12-month coverage'
              : `${12 - dashboard.months_with_data.length} month(s) have no records`}
          </p>
        </div>

        <div className="card-surface p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Recorded Activities</span>
            <GitCommitHorizontal className="w-4 h-4 text-[#2563EB]" />
          </div>
          <p className="text-2xl font-bold text-[#111827]">
            {dashboard.total_recorded_activities !== null
              ? dashboard.total_recorded_activities
              : 'Not measurable'}
          </p>
          <p className="text-xs text-[#64748B]">
            {dashboard.private_records_count > 0
              ? `${dashboard.private_records_count} private record(s) excluded`
              : 'Non-private records included'}
          </p>
        </div>
      </div>

      {/* Deterministic Breakdown Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card-surface p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#111827]">Measurable Category Distribution</h2>
          {topCategories.length > 0 ? (
            <div className="space-y-2.5">
              {topCategories.map(([cat, count]) => {
                const total = dashboard.total_recorded_activities || 1;
                const pct = Math.min(100, Math.round((count / total) * 100));
                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[#111827] capitalize">{cat}</span>
                      <span className="text-[#64748B]">{count} records</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-[#2563EB] rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-[#64748B]">No categorized records found for {dashboard.selected_year}.</p>
          )}
        </div>

        <div className="card-surface p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111827]">Calculated Numeric Totals</h2>
            <Link to="/monthly" className="text-xs font-medium text-[#2563EB] hover:underline">
              Explore 12-month charts →
            </Link>
          </div>
          {Object.keys(dashboard.measurable_totals).length > 0 ? (
            <div className="grid grid-cols-2 gap-3">
              {Object.entries(dashboard.measurable_totals)
                .slice(0, 6)
                .map(([metric, val]) => (
                  <div key={metric} className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <p className="text-[11px] font-medium text-[#64748B] uppercase tracking-wide">
                      {metric.replace(/_/g, ' ')}
                    </p>
                    <p className="text-lg font-bold text-[#111827] mt-0.5">{val}</p>
                  </div>
                ))}
            </div>
          ) : (
            <p className="text-xs text-[#64748B]">
              No numeric metric columns detected in the uploaded files for {dashboard.selected_year}.
            </p>
          )}
        </div>
      </div>

      {/* AI Insights Sections */}
      {!cached_analysis ? (
        <div className="card-surface p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#111827]">
              Ready to run Gemini Year Analysis
            </h2>
            <p className="text-sm text-[#64748B]">
              Click <span className="font-medium text-[#111827]">Generate AI Analysis</span> above to
              extract achievement highlights, difficult periods, turning points, and key patterns
              with full source citations.
            </p>
          </div>
          <Link
            to="/chat"
            className="text-sm font-medium px-4 py-2 rounded-xl border border-[#E2E8F0] hover:bg-slate-50"
          >
            Or Ask AI Analyst →
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Executive Summary Card */}
          <div className="card-surface p-6 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-base font-semibold text-[#111827]">Executive Year Summary</h2>
              <Link to="/analysis" className="text-xs font-medium text-[#2563EB] hover:underline">
                View Full Analysis →
              </Link>
            </div>
            <p className="text-sm text-[#334155] leading-relaxed">
              {cached_analysis.year_summary.executive_summary}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Achievement Highlights */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#111827]">
                <Award className="w-4 h-4 text-[#16A34A]" />
                <span>Achievement Highlights</span>
              </div>
              {achievementHighlights.map((item, idx) => (
                <InsightCard key={idx} insight={item} />
              ))}
            </div>

            {/* Difficult Periods */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#111827]">
                <AlertTriangle className="w-4 h-4 text-[#F59E0B]" />
                <span>Difficult Periods</span>
              </div>
              {difficultPeriods.map((item, idx) => (
                <InsightCard key={idx} insight={item} />
              ))}
            </div>
          </div>

          {/* Key Patterns & Recent Insights */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-[#111827]">Key Patterns</h2>
              {keyPatterns.map((item, idx) => (
                <InsightCard key={idx} insight={item} />
              ))}
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-[#111827]">Recent Insights</h2>
              {recentInsights.map((item, idx) => (
                <InsightCard key={idx} insight={item} />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
