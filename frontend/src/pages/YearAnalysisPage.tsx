import { useState } from 'react';
import { Award, GitBranch, Loader2, RefreshCw, ShieldAlert, Sparkles } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { InsightCard } from '../components/InsightCard';
import { useYearly } from '../context/YearlyContext';

type AnalysisTab = 'summary' | 'achievements' | 'turning_points' | 'challenges' | 'patterns';

export function YearAnalysisPage() {
  const { workspace, loading, busyAction, runAnalysis } = useYearly();
  const [tab, setTab] = useState<AnalysisTab>('summary');

  if (loading || !workspace) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-[#64748B] gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
        <span>Loading analysis workspace...</span>
      </div>
    );
  }

  if (workspace.dashboard.uploaded_files_count === 0) {
    return <EmptyState />;
  }

  const bundle = workspace.cached_analysis;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827]">
            {workspace.selected_year} Deep Year Analysis
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Structured Gemini reasoning backed by source references, metrics, and explicit
            limitations.
          </p>
        </div>

        <button
          type="button"
          disabled={busyAction === 'analysis'}
          onClick={() => runAnalysis(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 transition-colors disabled:opacity-60"
        >
          {busyAction === 'analysis' ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Running 5 Gemini Services...</span>
            </>
          ) : bundle ? (
            <>
              <RefreshCw className="w-4 h-4" />
              <span>Regenerate Analysis</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>Generate Full Year Analysis</span>
            </>
          )}
        </button>
      </div>

      {!bundle ? (
        <div className="card-surface p-8 text-center space-y-4">
          <Sparkles className="w-8 h-8 text-[#2563EB] mx-auto" />
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-[#111827]">
              No analysis generated for {workspace.selected_year} yet
            </h2>
            <p className="text-sm text-[#64748B] max-w-xl mx-auto">
              Run Gemini analysis to synthesize your year summary, verifiable achievements, turning
              points, challenges & blind spots, and cross-month patterns.
            </p>
          </div>
          <button
            type="button"
            disabled={busyAction === 'analysis'}
            onClick={() => runAnalysis(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700"
          >
            <Sparkles className="w-4 h-4" />
            <span>Generate Analysis Now</span>
          </button>
        </div>
      ) : (
        <>
          {/* Privacy audit bar */}
          <div className="rounded-xl bg-white border border-[#E2E8F0] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
            <span>
              Generated {new Date(bundle.generated_at).toLocaleString()} · Year {bundle.year}
            </span>
            <span>
              Privacy excluded: <strong className="text-[#111827]">{bundle.excluded_private_files}</strong>{' '}
              file(s) & <strong className="text-[#111827]">{bundle.excluded_private_records}</strong>{' '}
              record(s)
            </span>
          </div>

          {/* Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-3">
            {[
              { id: 'summary', label: 'Year Summary', icon: Sparkles },
              { id: 'achievements', label: 'Achievements', icon: Award },
              { id: 'turning_points', label: 'Turning Points', icon: GitBranch },
              { id: 'challenges', label: 'Challenges & Blind Spots', icon: ShieldAlert },
              { id: 'patterns', label: 'Cross-Month Patterns', icon: RefreshCw },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id as AnalysisTab)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors ${
                  tab === id
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#111827]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* Tab Content */}
          {tab === 'summary' && (
            <div className="space-y-5">
              <div className="card-surface p-6 space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-[#111827]">Executive Summary</h2>
                  <p className="text-sm text-[#334155] leading-relaxed mt-1.5">
                    {bundle.year_summary.executive_summary}
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#111827]">Narrative Arc</h3>
                  <p className="text-sm text-[#475569] leading-relaxed mt-1">
                    {bundle.year_summary.narrative_arc}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {bundle.year_summary.key_themes.map((theme) => (
                    <span
                      key={theme}
                      className="px-3 py-1 rounded-full bg-blue-50 text-[#2563EB] text-xs font-medium border border-blue-200"
                    >
                      {theme}
                    </span>
                  ))}
                </div>
                {bundle.year_summary.data_sufficiency_note && (
                  <p className="text-xs text-[#64748B] pt-2 border-t border-[#E2E8F0]">
                    <strong>Data Sufficiency:</strong> {bundle.year_summary.data_sufficiency_note}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {bundle.year_summary.primary_insights.map((ins, i) => (
                  <InsightCard key={i} insight={ins} />
                ))}
              </div>
            </div>
          )}

          {tab === 'achievements' && (
            <div className="space-y-5">
              <div className="card-surface p-5">
                <p className="text-sm text-[#334155]">{bundle.achievements.overview}</p>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {bundle.achievements.achievements.map((ins, i) => (
                  <InsightCard key={i} insight={ins} />
                ))}
              </div>
              {bundle.achievements.insufficient_evidence_areas.length > 0 && (
                <div className="card-surface p-5 space-y-2">
                  <h3 className="text-sm font-semibold text-[#111827]">
                    Areas Lacking Sufficient Evidence
                  </h3>
                  <ul className="list-disc list-inside text-xs text-[#64748B] space-y-1">
                    {bundle.achievements.insufficient_evidence_areas.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {tab === 'turning_points' && (
            <div className="space-y-5">
              <div className="card-surface p-5">
                <p className="text-sm text-[#334155]">{bundle.turning_points.overview}</p>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {bundle.turning_points.turning_points.map((ins, i) => (
                  <InsightCard key={i} insight={ins} />
                ))}
              </div>
            </div>
          )}

          {tab === 'challenges' && (
            <div className="space-y-6">
              <div className="card-surface p-5">
                <p className="text-sm text-[#334155]">{bundle.challenges.overview}</p>
              </div>
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-[#111827]">Difficult Periods</h2>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {bundle.challenges.difficult_periods.map((ins, i) => (
                    <InsightCard key={i} insight={ins} />
                  ))}
                </div>
              </div>
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-[#111827]">Blind Spots & Trade-offs</h2>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {bundle.challenges.blind_spots.map((ins, i) => (
                    <InsightCard key={i} insight={ins} />
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'patterns' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {bundle.monthly_patterns.cross_month_patterns.map((ins, i) => (
                <InsightCard key={i} insight={ins} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
