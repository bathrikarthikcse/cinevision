import { Loader2 } from 'lucide-react';
import { DEFAULT_MODEL_PATH } from '../../cinema/modelInspector';
import type { ModelLoadProgress } from '../../cinema/types';

interface LoadingScreenProps {
  progress: ModelLoadProgress;
}

const STAGE_LABELS: Record<ModelLoadProgress['stage'], string> = {
  fetching: 'Streaming auditorium geometry...',
  validating: 'Validating theatre asset...',
  parsing: 'Decoding meshes and PBR materials...',
  inspecting: 'Calibrating lighting and seat anchors...',
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function LoadingScreen({ progress }: LoadingScreenProps) {
  const barPercent =
    progress.percent !== null
      ? progress.percent
      : progress.stage === 'fetching'
        ? 35
        : progress.stage === 'validating'
          ? 70
          : 90;

  return (
    <div
      role="status"
      aria-live="polite"
      className="absolute inset-0 z-20 flex items-center justify-center bg-[#070709] px-6"
    >
      <div className="w-full max-w-md rounded-xl border border-white/[0.09] bg-[#101116] p-7">
        <p className="text-xs font-medium tracking-[0.14em] uppercase text-red-400 mb-3">
          CineVision Virtual Cinema
        </p>

        <div className="flex items-center gap-3 mb-4">
          <Loader2 className="w-5 h-5 text-red-500 animate-spin shrink-0" aria-hidden="true" />
          <h1 className="font-display text-lg font-semibold text-white">
            Entering Main Auditorium
          </h1>
        </div>

        <p className="text-sm text-zinc-300 mb-3">
          {STAGE_LABELS[progress.stage]}
        </p>

        <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden mb-3">
          <div
            className="h-full bg-red-600 transition-[width] duration-150"
            style={{ width: `${barPercent}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-xs text-zinc-400 font-mono tabular-nums">
          <span>{DEFAULT_MODEL_PATH}</span>
          <span>
            {progress.totalBytes
              ? `${formatBytes(progress.loadedBytes)} / ${formatBytes(progress.totalBytes)}`
              : progress.loadedBytes > 0
                ? formatBytes(progress.loadedBytes)
                : 'Connecting'}
          </span>
        </div>
      </div>
    </div>
  );
}
