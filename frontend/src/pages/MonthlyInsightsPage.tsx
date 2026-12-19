import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, Calendar, FileText } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { LoadingState } from '../components/LoadingState';
import { useYearly } from '../context/YearlyContext';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function MonthlyInsightsPage() {
  const { workspace, loading } = useYearly();
  const [selectedMonth, setSelectedMonth] = useState<number>(1);

  const dashboard = workspace?.dashboard;
  const cachedAnalysis = workspace?.cached_analysis;

  const numericKeys = useMemo(() => {
    if (!dashboard) return [];
    const keys = new Set<string>();
    for (const m of dashboard.monthly_metrics) {
      Object.keys(m.numeric_totals).forEach((k) => keys.add(k));
    }
    return Array.from(keys).slice(0, 3);
  }, [dashboard]);

  if (loading || !workspace || !dashboard) {
    return <LoadingState message="Loading monthly insights..." />;
  }

  if (dashboard.uploaded_files_count === 0) {
    return <EmptyState />;
  }

  const chartData = dashboard.monthly_metrics.map((m) => ({
    month: m.month,
    shortName: SHORT_MONTHS[m.month - 1],
    monthName: m.month_name,
    hasData: m.has_data,
    // Missing months are plotted as null so Recharts distinguishes missing data from 0 activity
    activities: m.has_data ? m.record_count : null,
    plotHeight: m.has_data ? m.record_count : 0,
    ...(numericKeys[0] ? { primaryMetric: m.has_data ? m.numeric_totals[numericKeys[0]] ?? null : null } : {}),
  }));

  const activeMonthData = dashboard.monthly_metrics.find((m) => m.month === selectedMonth) || dashboard.monthly_metrics[0];
  const activeMonthAi = cachedAnalysis?.monthly_patterns.monthly_breakdown.find(
    (m) => m.month === selectedMonth
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111827]">
          {dashboard.selected_year} Monthly Analytical Insights
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Calculated metrics from Pandas across 12 months. Months with no uploaded records are
          marked <span className="font-semibold text-[#111827]">No Data</span> rather than zero.
        </p>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-surface p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111827]">Monthly Recorded Activity</h2>
            <div className="flex items-center gap-3 text-[11px] text-[#64748B]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#2563EB]" /> Data Present
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#E2E8F0]" /> Missing Data
              </span>
            </div>
          </div>
          <div
            className="h-64 w-full"
            role="img"
            aria-label={`Bar chart showing monthly recorded activity counts across January to December ${dashboard.selected_year}`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="shortName" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(_val, _name, props) => {
                    const p = props?.payload;
                    if (!p?.hasData) return ['No Data Uploaded', 'Status'];
                    return [`${p.activities} record(s)`, 'Recorded Activities'];
                  }}
                  labelFormatter={(_label, payload) => payload?.[0]?.payload?.monthName || ''}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="plotHeight"
                  radius={[6, 6, 0, 0]}
                  onClick={(_entry, index) => {
                    const m = chartData[index]?.month;
                    if (m) setSelectedMonth(m);
                  }}
                  className="cursor-pointer"
                >
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.month}
                      fill={
                        !entry.hasData
                          ? '#E2E8F0'
                          : entry.month === selectedMonth
                            ? '#1D4ED8'
                            : '#2563EB'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111827]">
              {numericKeys[0]
                ? `Monthly ${numericKeys[0].replace(/_/g, ' ')} Trend`
                : 'Quantitative Metric Trend'}
            </h2>
            <span className="text-xs text-[#64748B]">Gaps indicate missing month data</span>
          </div>
          {numericKeys[0] ? (
            <div
              className="h-64 w-full"
              role="img"
              aria-label={`Line chart showing monthly ${numericKeys[0].replace(/_/g, ' ')} trend across ${dashboard.selected_year}`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="shortName" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="primaryMetric"
                    name={numericKeys[0].replace(/_/g, ' ')}
                    stroke="#2563EB"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#2563EB' }}
                    connectNulls={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-xs text-[#64748B] text-center px-6">
              No numeric metric columns were detected in your uploaded files. Only measurable
              metrics are charted.
            </div>
          )}
        </div>
      </div>

      {/* 12-Month Selector Strip */}
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-12 gap-2">
        {dashboard.monthly_metrics.map((m) => {
          const active = m.month === selectedMonth;
          return (
            <button
              key={m.month}
              type="button"
              onClick={() => setSelectedMonth(m.month)}
              className={`p-3 rounded-xl border text-left transition-all ${
                active
                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                  : 'bg-white border-[#E2E8F0] hover:border-slate-300 text-[#111827]'
              }`}
            >
              <div className="text-xs font-semibold">{SHORT_MONTHS[m.month - 1]}</div>
              <div
                className={`text-[11px] mt-1 ${
                  active ? 'text-blue-100' : m.has_data ? 'text-[#15803D]' : 'text-[#475569]'
                }`}
              >
                {m.has_data ? `${m.record_count} rec` : 'No data'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Month Detail Panel */}
      <div className="card-surface p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Calendar className="w-5 h-5 text-[#2563EB]" />
            <h2 className="text-lg font-bold text-[#111827]">
              {activeMonthData.month_name} {dashboard.selected_year}
            </h2>
          </div>
          {activeMonthData.has_data ? (
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-green-50 text-[#16A34A] border border-green-200">
              {activeMonthData.record_count} Recorded {activeMonthData.record_count === 1 ? 'Activity' : 'Activities'}
            </span>
          ) : (
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-[#64748B] border border-slate-200">
              No Data Uploaded for {activeMonthData.month_name}
            </span>
          )}
        </div>

        {!activeMonthData.has_data ? (
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-start gap-2.5 text-sm text-[#64748B]">
            <AlertCircle className="w-4 h-4 text-[#64748B] shrink-0 mt-0.5" />
            <span>
              No non-private records matched {activeMonthData.month_name} {dashboard.selected_year}.
              YEARLY distinguishes missing months from zero activity so gaps are never misrepresented.
            </span>
          </div>
        ) : (
          <>
            {/* Calculated Month Metrics */}
            {Object.keys(activeMonthData.numeric_totals).length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Object.entries(activeMonthData.numeric_totals).map(([k, total]) => (
                  <div key={k} className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <p className="text-[11px] font-medium text-[#64748B] uppercase">
                      {k.replace(/_/g, ' ')}
                    </p>
                    <p className="text-base font-bold text-[#111827] mt-0.5">{total}</p>
                    {activeMonthData.numeric_averages[k] !== undefined && (
                      <p className="text-[11px] text-[#64748B]">
                        Avg: {activeMonthData.numeric_averages[k]}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Gemini Pattern Summary for this Month */}
            {activeMonthAi && (
              <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-200/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#2563EB]">
                    Gemini Monthly Pattern Analysis
                  </span>
                  <span className="text-[11px] text-[#64748B] capitalize">
                    Confidence: {activeMonthAi.confidence}
                  </span>
                </div>
                <p className="text-sm text-[#111827] leading-relaxed">{activeMonthAi.summary}</p>
                {activeMonthAi.notable_shifts && (
                  <p className="text-xs text-[#475569]">
                    <strong>Pattern shift:</strong> {activeMonthAi.notable_shifts}
                  </p>
                )}
              </div>
            )}

            {/* Supporting Records */}
            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold text-[#111827]">
                Supporting Records ({activeMonthData.sample_records.length})
              </h3>
              <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl overflow-hidden">
                {activeMonthData.sample_records.map((rec) => (
                  <div key={rec.record_id} className="p-3.5 bg-white hover:bg-slate-50/60 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#111827]">{rec.title}</span>
                      <div className="flex items-center gap-2 text-[11px] text-[#64748B]">
                        <span className="px-2 py-0.5 rounded bg-slate-100 capitalize">
                          {rec.category}
                        </span>
                        {rec.date && <span>{rec.date}</span>}
                      </div>
                    </div>
                    {rec.content !== rec.title && (
                      <p className="text-xs text-[#475569]">{rec.content}</p>
                    )}
                    <div className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
                      <FileText className="w-3 h-3 text-[#2563EB]" />
                      <span>
                        {rec.source_file_name} ({rec.location}) · ID: {rec.record_id}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
