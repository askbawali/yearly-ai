import { Loader2 } from 'lucide-react';

export function LoadingState({ message = 'Loading workspace...' }: { message?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center py-24 text-sm text-[#475569] gap-2"
    >
      <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
