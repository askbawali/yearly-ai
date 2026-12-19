import { CheckSquare, Compass, Loader2, RefreshCw, Sparkles, Square } from 'lucide-react';
import { ConfidenceBadge } from '../components/InsightCard';
import { EmptyState } from '../components/EmptyState';
import { useYearly } from '../context/YearlyContext';

export function FuturePlanningPage() {
  const { workspace, loading, busyAction, generatePlan, togglePlanProgress } = useYearly();

  if (loading || !workspace) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-[#64748B] gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
        <span>Loading future planning...</span>
      </div>
    );
  }

  if (workspace.dashboard.uploaded_files_count === 0) {
    return <EmptyState />;
  }

  const plan = workspace.cached_plan;

  const totalTrackable = plan
    ? plan.measurable_goals.length +
      plan.monthly_milestones.length +
      plan.suggested_habits.length +
      plan.stop_doing.length
    : 0;
  const completedCount = plan
    ? [...plan.measurable_goals, ...plan.monthly_milestones, ...plan.suggested_habits, ...plan.stop_doing].filter(
        (i) => i.completed
      ).length
    : 0;
  const progressPct = totalTrackable > 0 ? Math.round((completedCount / totalTrackable) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827]">
            {workspace.selected_year + 1} Future Planning
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Evidence-grounded priorities, measurable goals, monthly milestones, habits, and
            stop-doing commitments based on {workspace.selected_year}.
          </p>
        </div>

        <button
          type="button"
          disabled={busyAction === 'planning'}
          onClick={() => generatePlan(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60"
        >
          {busyAction === 'planning' ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Building Action Plan...</span>
            </>
          ) : plan ? (
            <>
              <RefreshCw className="w-4 h-4" />
              <span>Regenerate Plan</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>Generate {workspace.selected_year + 1} Plan</span>
            </>
          )}
        </button>
      </div>

      {!plan ? (
        <div className="card-surface p-8 text-center space-y-4">
          <Compass className="w-8 h-8 text-[#2563EB] mx-auto" />
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-[#111827]">
              Create your personalized {workspace.selected_year + 1} roadmap
            </h2>
            <p className="text-sm text-[#64748B] max-w-xl mx-auto">
              Every priority, goal, and habit will reference the specific observed patterns from{' '}
              {workspace.selected_year}—distinguishing facts from assumptions.
            </p>
          </div>
          <button
            type="button"
            disabled={busyAction === 'planning'}
            onClick={() => generatePlan(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700"
          >
            <Sparkles className="w-4 h-4" />
            <span>Generate Action Plan</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Planning Thesis & Progress Tracker */}
          <div className="card-surface p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#111827]">
                  {plan.target_year} Strategic Thesis
                </h2>
                <p className="text-sm text-[#334155] mt-1">{plan.planning_thesis}</p>
              </div>
              <div className="text-right">
                <p className="text-xs font-medium text-[#64748B]">Execution Progress</p>
                <p className="text-xl font-bold text-[#16A34A]">
                  {completedCount}/{totalTrackable} ({progressPct}%)
                </p>
              </div>
            </div>
            <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-[#16A34A] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            {plan.evidence_limitations && (
              <p className="text-xs text-[#64748B]">
                <strong>Planning Caveats:</strong> {plan.evidence_limitations}
              </p>
            )}
          </div>

          {/* 5 Key Priorities */}
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-[#111827]">Five Key Priorities</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {plan.five_priorities.map((p) => (
                <div key={p.id} className="card-surface p-5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-[#2563EB]">PRIORITY #{p.rank}</span>
                    <ConfidenceBadge level={p.confidence} />
                  </div>
                  <h3 className="text-base font-semibold text-[#111827]">{p.title}</h3>
                  <p className="text-sm text-[#334155]">{p.rationale}</p>
                  <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#475569] space-y-1">
                    <p>
                      <strong>Observed Support:</strong> {p.observed_pattern_reference}
                    </p>
                    {p.assumptions_and_caveats && (
                      <p>
                        <strong>Assumption / Caveat:</strong> {p.assumptions_and_caveats}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Measurable Goals & Habits / Stop Doing */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Measurable Goals */}
            <div className="card-surface p-5 space-y-3">
              <h2 className="text-base font-semibold text-[#111827]">Measurable Goals</h2>
              <div className="space-y-2.5">
                {plan.measurable_goals.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => togglePlanProgress('goal', g.id, !g.completed)}
                    className="w-full text-left p-3.5 rounded-xl border border-[#E2E8F0] hover:bg-slate-50 flex items-start gap-3"
                  >
                    {g.completed ? (
                      <CheckSquare className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-[#64748B] shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1 text-xs">
                      <p
                        className={`text-sm font-semibold ${
                          g.completed ? 'line-through text-[#64748B]' : 'text-[#111827]'
                        }`}
                      >
                        {g.title}
                      </p>
                      <p className="text-[#2563EB] font-medium">Target: {g.metric_target}</p>
                      <p className="text-[#64748B]">
                        Baseline: {g.baseline_reference} · Support: {g.observed_support}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Suggested Habits & Stop Doing */}
            <div className="space-y-6">
              <div className="card-surface p-5 space-y-3">
                <h2 className="text-base font-semibold text-[#111827]">Suggested Habits</h2>
                <div className="space-y-2">
                  {plan.suggested_habits.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => togglePlanProgress('habit', h.id, !h.completed)}
                      className="w-full text-left p-3 rounded-xl border border-[#E2E8F0] hover:bg-slate-50 flex items-start gap-3"
                    >
                      {h.completed ? (
                        <CheckSquare className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                      ) : (
                        <Square className="w-4 h-4 text-[#64748B] shrink-0 mt-0.5" />
                      )}
                      <div className="text-xs space-y-0.5">
                        <p className="text-sm font-medium text-[#111827]">{h.action}</p>
                        <p className="text-[#475569]">{h.reason}</p>
                        <p className="text-[#64748B]">Support: {h.observed_support}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="card-surface p-5 space-y-3">
                <h2 className="text-base font-semibold text-[#111827]">Things to Stop Doing</h2>
                <div className="space-y-2">
                  {plan.stop_doing.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => togglePlanProgress('stop_doing', s.id, !s.completed)}
                      className="w-full text-left p-3 rounded-xl border border-[#E2E8F0] hover:bg-slate-50 flex items-start gap-3"
                    >
                      {s.completed ? (
                        <CheckSquare className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                      ) : (
                        <Square className="w-4 h-4 text-[#64748B] shrink-0 mt-0.5" />
                      )}
                      <div className="text-xs space-y-0.5">
                        <p className="text-sm font-medium text-[#111827]">{s.action}</p>
                        <p className="text-[#475569]">{s.reason}</p>
                        <p className="text-[#64748B]">Support: {s.observed_support}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* 12 Monthly Milestones */}
          <div className="card-surface p-5 space-y-3">
            <h2 className="text-base font-semibold text-[#111827]">
              {plan.target_year} Monthly Milestones
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {plan.monthly_milestones.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => togglePlanProgress('milestone', m.id, !m.completed)}
                  className="text-left p-3.5 rounded-xl border border-[#E2E8F0] hover:bg-slate-50 flex items-start gap-2.5"
                >
                  {m.completed ? (
                    <CheckSquare className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-4 h-4 text-[#64748B] shrink-0 mt-0.5" />
                  )}
                  <div className="text-xs space-y-1">
                    <div className="font-semibold text-[#2563EB]">{m.month_name}</div>
                    <p className="text-sm font-medium text-[#111827]">{m.milestone}</p>
                    <p className="text-[#64748B]">Linked: {m.linked_priority}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
