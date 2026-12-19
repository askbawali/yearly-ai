import { useState } from 'react';
import { AlertCircle, ChevronDown, ChevronUp, FileText } from 'lucide-react';
import type { ConfidenceLevel, EvidenceBackedInsight } from '../types';

const CONFIDENCE_STYLES: Record<ConfidenceLevel, { label: string; classes: string }> = {
  high: {
    label: 'High Confidence',
    classes: 'bg-green-50 text-[#16A34A] border-green-200',
  },
  medium: {
    label: 'Medium Confidence',
    classes: 'bg-blue-50 text-[#2563EB] border-blue-200',
  },
  low: {
    label: 'Low Confidence',
    classes: 'bg-amber-50 text-[#F59E0B] border-amber-200',
  },
  insufficient: {
    label: 'Insufficient Evidence',
    classes: 'bg-slate-100 text-[#64748B] border-slate-200',
  },
};

export function ConfidenceBadge({ level }: { level: ConfidenceLevel }) {
  const cfg = CONFIDENCE_STYLES[level] || CONFIDENCE_STYLES.medium;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cfg.classes}`}>
      {cfg.label}
    </span>
  );
}

export function InsightCard({
  insight,
  defaultExpanded = false,
}: {
  insight: EvidenceBackedInsight;
  defaultExpanded?: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <div className="card-surface card-hover p-5 space-y-3 print-break-inside-avoid">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="text-base font-semibold text-[#111827] leading-snug">{insight.title}</h3>
        <ConfidenceBadge level={insight.confidence} />
      </div>

      <p className="text-sm text-[#334155] leading-relaxed">{insight.explanation}</p>

      {/* Evidence Toggle */}
      <div className="pt-1">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] hover:text-blue-700 no-print"
        >
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {expanded ? 'Hide Supporting Evidence' : 'View Supporting Evidence & Limitations'}
        </button>

        {(expanded || defaultExpanded) && (
          <div className="mt-3 pt-3 border-t border-[#E2E8F0] space-y-3 text-xs">
            {insight.supporting_excerpts_or_calculations.length > 0 && (
              <div>
                <p className="font-semibold text-[#111827] mb-1">Supporting Excerpts & Calculations</p>
                <ul className="space-y-1 text-[#475569] list-disc list-inside">
                  {insight.supporting_excerpts_or_calculations.map((ex, i) => (
                    <li key={i}>{ex}</li>
                  ))}
                </ul>
              </div>
            )}

            {insight.supporting_sources.length > 0 && (
              <div>
                <p className="font-semibold text-[#111827] mb-1.5">Source References</p>
                <div className="flex flex-wrap gap-2">
                  {insight.supporting_sources.map((src, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569]"
                    >
                      <FileText className="w-3 h-3 text-[#2563EB]" />
                      <span className="font-medium text-[#111827]">{src.file_name}</span>
                      {src.location && <span>({src.location})</span>}
                      {src.record_ids.length > 0 && (
                        <span className="text-[#64748B]">[{src.record_ids.join(', ')}]</span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50/70 border border-amber-200/80 text-[#92400E]">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#F59E0B]" />
              <div>
                <span className="font-semibold">Evidence Limitations: </span>
                <span>{insight.evidence_limitations}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
