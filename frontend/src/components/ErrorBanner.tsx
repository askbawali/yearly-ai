import { AlertTriangle, RefreshCw, X } from 'lucide-react';
import type { ApiErrorPayload } from '../types';

export function ErrorBanner({
  error,
  onDismiss,
  onRetry,
}: {
  error: ApiErrorPayload;
  onDismiss?: () => void;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-amber-200 bg-amber-50/90 p-4 flex items-start justify-between gap-4"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
        <div className="space-y-1 text-sm">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-[#111827]">{error.message}</span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-white border border-amber-200 text-[#92400E]">
              {error.code}
            </span>
          </div>
          {error.recovery_action && (
            <p className="text-xs text-[#78350F] leading-relaxed">{error.recovery_action}</p>
          )}
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] hover:underline"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Try again
            </button>
          )}
        </div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="p-1 rounded-lg text-[#78350F] hover:bg-amber-100"
          aria-label="Dismiss alert"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
