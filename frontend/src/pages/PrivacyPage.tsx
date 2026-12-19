import { useMemo, useState } from 'react';
import { Lock, Search, Shield, ShieldCheck, Unlock } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { useYearly } from '../context/YearlyContext';

export function PrivacyPage() {
  const { workspace, loading, toggleFilePrivacy, toggleRecordPrivacy } = useYearly();
  const [query, setQuery] = useState('');
  const [onlyPrivate, setOnlyPrivate] = useState(false);

  const files = workspace?.files || [];
  const records = workspace?.records || [];

  const filteredRecords = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (onlyPrivate && !r.is_private) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.content.toLowerCase().includes(q) ||
        r.source_file_name.toLowerCase().includes(q)
      );
    });
  }, [records, query, onlyPrivate]);

  if (loading || !workspace) return null;

  const privateFileIds = new Set(files.filter((f) => f.is_private).map((f) => f.file_id));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111827]">Privacy & Security Controls</h1>
        <p className="text-sm text-[#64748B] mt-1">
          Files and individual notes marked private are strictly excluded from Gemini prompts, AI
          analysis, chat answers, future planning, and shareable PDF reports.
        </p>
      </div>

      {/* Security Posture Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card-surface p-5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#16A34A]">
            <ShieldCheck className="w-4 h-4" />
            <span>Backend-Only API Key</span>
          </div>
          <p className="text-xs text-[#475569] leading-relaxed">
            Gemini credentials are read exclusively from backend environment variables and are never
            included in frontend bundles or Git commits.
          </p>
        </div>
        <div className="card-surface p-5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#2563EB]">
            <Lock className="w-4 h-4" />
            <span>Private Files Excluded</span>
          </div>
          <p className="text-2xl font-bold text-[#111827]">
            {workspace.dashboard.private_files_count}
          </p>
          <p className="text-xs text-[#64748B]">Entire files hidden from AI & reports</p>
        </div>
        <div className="card-surface p-5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#F59E0B]">
            <Shield className="w-4 h-4" />
            <span>Private Notes Excluded</span>
          </div>
          <p className="text-2xl font-bold text-[#111827]">
            {workspace.dashboard.private_records_count}
          </p>
          <p className="text-xs text-[#64748B]">Records omitted before prompt assembly</p>
        </div>
      </div>

      {files.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          {/* File-level Privacy Controls */}
          <div className="card-surface p-5 space-y-3">
            <h2 className="text-base font-semibold text-[#111827]">File-Level Privacy</h2>
            <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl overflow-hidden">
              {files.map((f) => (
                <div
                  key={f.file_id}
                  className="p-3.5 bg-white flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#111827]">{f.file_name}</span>
                      {f.is_private ? (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-[#92400E] border border-amber-200">
                          Private (Excluded)
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-green-50 text-[#15803D] border border-green-200">
                          Included
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#64748B]">
                      {f.total_records} records · {f.file_type.toUpperCase()}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleFilePrivacy(f.file_id, !f.is_private)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      f.is_private
                        ? 'bg-white border-[#E2E8F0] text-[#111827] hover:bg-slate-50'
                        : 'bg-amber-50 border-amber-200 text-[#92400E] hover:bg-amber-100'
                    }`}
                  >
                    {f.is_private ? (
                      <>
                        <Unlock className="w-3.5 h-3.5" />
                        Include in Analysis
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        Mark File Private
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Note / Record-level Privacy Controls */}
          <div className="card-surface p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-[#111827]">
                Individual Note & Record Privacy ({filteredRecords.length})
              </h2>
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filter notes..."
                    className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs text-[#475569] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyPrivate}
                    onChange={(e) => setOnlyPrivate(e.target.checked)}
                    className="rounded border-[#CBD5E1]"
                  />
                  <span>Show private only</span>
                </label>
              </div>
            </div>

            <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl max-h-[440px] overflow-y-auto">
              {filteredRecords.map((rec) => {
                const fileLocked = privateFileIds.has(rec.source_file_id);
                const effectivelyPrivate = rec.is_private || fileLocked;
                return (
                  <div
                    key={rec.record_id}
                    className={`p-3.5 flex flex-wrap items-start justify-between gap-3 ${
                      effectivelyPrivate ? 'bg-amber-50/40' : 'bg-white'
                    }`}
                  >
                    <div className="space-y-1 max-w-2xl">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-[#111827]">{rec.title}</span>
                        {effectivelyPrivate && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-[#92400E]">
                            <Lock className="w-3 h-3" />
                            {fileLocked ? 'Excluded via Private File' : 'Private Note'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#475569]">{rec.content}</p>
                      <p className="text-[11px] text-[#64748B]">
                        {rec.source_file_name} ({rec.location}) · {rec.date || 'Undated'}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={fileLocked}
                      onClick={() => toggleRecordPrivacy(rec.record_id, !rec.is_private)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[#E2E8F0] bg-white hover:bg-slate-50 disabled:opacity-50"
                    >
                      {rec.is_private ? 'Unmark Private' : 'Mark Note Private'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
