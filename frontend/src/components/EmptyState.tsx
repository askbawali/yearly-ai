import { Link } from 'react-router-dom';
import { Database, Sparkles, Upload } from 'lucide-react';
import { useYearly } from '../context/YearlyContext';

export function EmptyState({
  title = 'No year data uploaded yet',
  description = 'Upload your CSV, JSON, TXT, or Markdown records—or explore YEARLY immediately with our 12-month fictional demonstration dataset.',
}: {
  title?: string;
  description?: string;
}) {
  const { loadSampleData, busyAction } = useYearly();

  return (
    <div className="card-surface p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-5">
      <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center mx-auto">
        <Database className="w-6 h-6" />
      </div>
      <div className="space-y-2">
        <h2 className="text-xl font-semibold text-[#111827]">{title}</h2>
        <p className="text-sm text-[#64748B] leading-relaxed">{description}</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link
          to="/upload"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-blue-700 transition-colors"
        >
          <Upload className="w-4 h-4" />
          Upload Your Files
        </Link>
        <button
          type="button"
          disabled={busyAction === 'sample'}
          onClick={() => loadSampleData()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-[#111827] text-sm font-medium hover:bg-slate-50 transition-colors disabled:opacity-60"
        >
          <Sparkles className="w-4 h-4 text-[#2563EB]" />
          {busyAction === 'sample' ? 'Loading Sample Data...' : 'Explore Fictional Sample Data'}
        </button>
      </div>
    </div>
  );
}
