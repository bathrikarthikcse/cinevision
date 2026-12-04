import { AlertTriangle, RefreshCw } from 'lucide-react';
import type { ModelLoadError } from '../../cinema/types';

interface ModelErrorOverlayProps {
  error: ModelLoadError;
  onRetry: () => void;
}

export function ModelErrorOverlay({ error, onRetry }: ModelErrorOverlayProps) {
  return (
    <div
      role="alert"
      className="absolute inset-0 z-20 flex items-center justify-center bg-[#070709] px-6 py-10 overflow-y-auto"
    >
      <div className="w-full max-w-lg rounded-xl border border-white/[0.1] bg-[#101116] p-7 sm:p-8">
        <div className="flex items-start gap-3.5 mb-5">
          <div className="w-10 h-10 rounded-lg bg-red-600/15 border border-red-500/30 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-red-400" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-medium text-red-400 mb-1">
              CineVision Auditorium
            </p>
            <h1 className="font-display text-xl font-semibold text-white">
              {error.title}
            </h1>
          </div>
        </div>

        <p className="text-sm text-zinc-300 leading-relaxed mb-4">
          {error.message}
        </p>

        <div className="rounded-lg border border-white/[0.08] bg-[#070709] p-4 mb-6 text-xs text-zinc-400 space-y-1.5">
          <p>
            Asset endpoint:{' '}
            <code className="font-mono text-zinc-200">{error.url}</code>
          </p>
          {error.details && (
            <p className="text-zinc-400 pt-1">{error.details}</p>
          )}
        </div>

        <div className="flex items-center justify-between pt-5 border-t border-white/[0.08]">
          <span className="text-xs text-zinc-500">
            Fixed developer auditorium asset
          </span>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retry Loading</span>
          </button>
        </div>
      </div>
    </div>
  );
}
