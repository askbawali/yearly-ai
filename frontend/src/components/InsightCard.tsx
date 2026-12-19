import { useId, useState } from 'react';
import { AlertCircle, ChevronDown, ChevronUp, FileText } from 'lucide-react';
import type { ConfidenceLevel, EvidenceBackedInsight } from '../types';

const CONFIDENCE_STYLES: Record<ConfidenceLevel, { label: string; classes: string }> = {
  high: {
    label: 'High Confidence',
    classes: 'bg-green-50 text-[#15803D] border-green-200',
  },
  medium: {
    label: 'Medium Confidence',
    classes: 'bg-blue-50 text-[#1D4ED8] border-blue-200',
  },
  low: {
    label: 'Low Confidence',
    classes: 'bg-amber-50 text-[#92400E] border-amber-200',
  },
  insufficient: {
    label: 'Insufficient Evidence',
    classes: 'bg-slate-100 text-[#475569] border-slate-200',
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
  const panelId = useId();
  const isOpen = expanded || defaultExpanded;

  return (
    <article className="card-surface card-hover p-5 space-y-3 print-break-inside-avoid">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="text-base font-semibold text-[#111827] leading-snug">{insight.title}</h3>
        <ConfidenceBadge level={insight.confidence} />
      </div>

      <p className="text-sm text-[#334155] leading-relaxed">{insight.explanation}</p>

      <div className="pt-1">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:text-blue-800 no-print focus:outline-none focus:ring-2 focus:ring-[#2563EB] rounded px-1 py-0.5"
        >
          {isOpen ? (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          {isOpen ? 'Hide Supporting Evidence' : 'View Supporting Evidence & Limitations'}
        </button>

        {isOpen && (
          <div id={panelId} className="mt-3 pt-3 border-t border-[#E2E8F0] space-y-3 text-xs">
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
                      <FileText className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
                      <span className="font-medium text-[#111827]">{src.file_name}</span>
                      {src.location && <span>({src.location})</span>}
                      {src.record_ids.length > 0 && (
                        <span className="text-[#475569]">[{src.record_ids.join(', ')}]</span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50/70 border border-amber-200/80 text-[#92400E]">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#D97706]" aria-hidden="true" />
              <div>
                <span className="font-semibold">Evidence Limitations: </span>
                <span>{insight.evidence_limitations}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
