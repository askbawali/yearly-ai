import { FileText, Loader2, Printer, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { InsightCard } from '../components/InsightCard';
import { useYearly } from '../context/YearlyContext';

export function ReportPage() {
  const { workspace, loading, busyAction, generateReport } = useYearly();

  if (loading || !workspace) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-[#64748B] gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
        <span>Loading report preview...</span>
      </div>
    );
  }

  if (workspace.dashboard.uploaded_files_count === 0) {
    return <EmptyState />;
  }

  const report = workspace.cached_report;

  const handlePrintPdf = () => {
    window.print();
  };

  const handleDownloadMarkdown = () => {
    if (!report) return;
    const lines = [
      `# ${report.title}`,
      `_${report.subtitle}_`,
      '',
      `> ${report.data_disclaimer}`,
      `> Privacy Notice: Excluded ${report.privacy_excluded_files_count} private file(s) and ${report.privacy_excluded_records_count} private record(s).`,
      '',
      '## Year Overview',
      report.year_overview,
      '',
      '## Key Achievements',
      ...report.key_achievements.map((a) => `- **${a.title}**: ${a.explanation}`),
      '',
      '## Important Turning Points',
      ...report.important_turning_points.map((t) => `- **${t.title}**: ${t.explanation}`),
      '',
      '## Monthly Highlights',
      ...report.monthly_highlights.map(
        (m) => `- **${m.month_name}**: ${m.has_data ? m.highlight : 'No data recorded for this month.'}`
      ),
      '',
      '## Lessons Learned',
      ...report.lessons_learned.map((l) => `- ${l}`),
      '',
      '## Next-Year Priorities',
      ...report.next_year_priorities.map((p, idx) => `${idx + 1}. ${p}`),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `YEARLY_${report.year}_Report.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold text-[#111827]">Shareable Year Report</h1>
          <p className="text-sm text-[#64748B] mt-1">
            Preview your privacy-filtered executive report and export as PDF or Markdown.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={busyAction === 'report'}
            onClick={() => generateReport(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60"
          >
            {busyAction === 'report' ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generating Report...</span>
              </>
            ) : report ? (
              <>
                <RefreshCw className="w-4 h-4" />
                <span>Regenerate Preview</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Generate Shareable Report</span>
              </>
            )}
          </button>

          {report && (
            <>
              <button
                type="button"
                onClick={handlePrintPdf}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#E2E8F0] bg-white text-sm font-semibold text-[#111827] hover:bg-slate-50"
              >
                <Printer className="w-4 h-4 text-[#2563EB]" />
                <span>Print / Export PDF</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadMarkdown}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#E2E8F0] bg-white text-sm font-medium text-[#111827] hover:bg-slate-50"
              >
                <FileText className="w-4 h-4 text-[#64748B]" />
                <span>Export .md</span>
              </button>
            </>
          )}
        </div>
      </div>

      {!report ? (
        <div className="card-surface p-8 text-center space-y-4">
          <FileText className="w-8 h-8 text-[#2563EB] mx-auto" />
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-[#111827]">
              Preview your {workspace.selected_year} Shareable Report
            </h2>
            <p className="text-sm text-[#64748B] max-w-xl mx-auto">
              Private files ({workspace.dashboard.private_files_count}) and private records (
              {workspace.dashboard.private_records_count}) will be strictly omitted before
              generation.
            </p>
          </div>
          <button
            type="button"
            disabled={busyAction === 'report'}
            onClick={() => generateReport(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700"
          >
            <Sparkles className="w-4 h-4" />
            <span>Generate Report Preview</span>
          </button>
        </div>
      ) : (
        <article className="card-surface p-6 sm:p-10 space-y-8 print-container">
          {/* Report Header */}
          <header className="border-b border-[#E2E8F0] pb-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold tracking-wider uppercase text-[#2563EB]">
                YEARLY — {report.year} EXECUTIVE REPORT
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16A34A] bg-green-50 border border-green-200 px-2.5 py-1 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5" />
                {report.privacy_excluded_files_count} private file(s) &{' '}
                {report.privacy_excluded_records_count} private note(s) excluded
              </span>
            </div>
            <h2 className="text-3xl font-bold text-[#111827]">{report.title}</h2>
            <p className="text-base text-[#64748B]">{report.subtitle}</p>
            <p className="text-xs text-[#64748B] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2">
              {report.data_disclaimer}
            </p>
          </header>

          {/* Year Overview */}
          <section className="space-y-2 print-break-inside-avoid">
            <h3 className="text-lg font-bold text-[#111827]">Year Overview</h3>
            <p className="text-sm text-[#334155] leading-relaxed">{report.year_overview}</p>
          </section>

          {/* Key Achievements */}
          <section className="space-y-3">
            <h3 className="text-lg font-bold text-[#111827]">Key Achievements</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {report.key_achievements.map((item, idx) => (
                <InsightCard key={idx} insight={item} />
              ))}
            </div>
          </section>

          {/* Important Turning Points */}
          <section className="space-y-3">
            <h3 className="text-lg font-bold text-[#111827]">Important Turning Points</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {report.important_turning_points.map((item, idx) => (
                <InsightCard key={idx} insight={item} />
              ))}
            </div>
          </section>

          {/* Monthly Highlights */}
          <section className="space-y-3">
            <h3 className="text-lg font-bold text-[#111827]">12-Month Highlights</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {report.monthly_highlights.map((mh) => (
                <div
                  key={mh.month}
                  className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] space-y-1 print-break-inside-avoid"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#111827]">{mh.month_name}</span>
                    <span className="text-[#64748B]">
                      {mh.has_data && mh.activity_count !== null
                        ? `${mh.activity_count} records`
                        : 'No data'}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569] leading-relaxed">{mh.highlight}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Evidence-Backed Insights */}
          <section className="space-y-3">
            <h3 className="text-lg font-bold text-[#111827]">Evidence-Backed Insights</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {report.evidence_backed_insights.map((item, idx) => (
                <InsightCard key={idx} insight={item} />
              ))}
            </div>
          </section>

          {/* Lessons Learned & Next-Year Priorities */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print-break-inside-avoid">
            <section className="p-5 rounded-xl border border-[#E2E8F0] space-y-2.5">
              <h3 className="text-base font-bold text-[#111827]">Lessons Learned</h3>
              <ul className="list-disc list-inside text-sm text-[#334155] space-y-1.5">
                {report.lessons_learned.map((lesson, i) => (
                  <li key={i}>{lesson}</li>
                ))}
              </ul>
            </section>
            <section className="p-5 rounded-xl border border-[#E2E8F0] space-y-2.5">
              <h3 className="text-base font-bold text-[#111827]">
                {report.year + 1} Priorities
              </h3>
              <ol className="list-decimal list-inside text-sm text-[#334155] space-y-1.5">
                {report.next_year_priorities.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ol>
            </section>
          </div>
        </article>
      )}
    </div>
  );
}
