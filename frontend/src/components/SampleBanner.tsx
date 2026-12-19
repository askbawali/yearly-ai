import { FlaskConical, Trash2 } from 'lucide-react';
import { useYearly } from '../context/YearlyContext';

export function SampleBanner() {
  const { workspace, clearWorkspace, busyAction } = useYearly();
  if (!workspace?.is_sample_mode) return null;

  return (
    <div className="rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 text-sm">
        <FlaskConical className="w-4 h-4 text-[#2563EB] shrink-0" />
        <div>
          <span className="font-semibold text-[#111827]">FICTIONAL DEMONSTRATION DATA ACTIVE</span>
          <span className="text-[#475569] ml-2">
            All records, metrics, and private notes currently displayed belong to a fictional 2026 sample profile.
          </span>
        </div>
      </div>
      <button
        type="button"
        disabled={busyAction === 'clear'}
        onClick={() => clearWorkspace()}
        className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-white border border-blue-200 text-[#111827] hover:bg-slate-50 transition-colors"
      >
        <Trash2 className="w-3.5 h-3.5 text-[#64748B]" />
        Clear Sample Data
      </button>
    </div>
  );
}
