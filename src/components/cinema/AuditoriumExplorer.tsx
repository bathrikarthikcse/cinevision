import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  loadDefaultAuditorium,
  type LoadedAuditoriumAsset,
} from '../../cinema/gltfModelLoader';
import { isSoftwareGl } from '../../cinema/webglCapabilities';
import type {
  LightingConfig,
  ModelLoadError,
  ModelLoadProgress,
  ModelLoadStatus,
  NavigationMode,
  SeatTarget,
  TheatreDrawerTab,
} from '../../cinema/types';
import { AuditoriumHUD } from './AuditoriumHUD';
import { LoadingScreen } from './LoadingScreen';
import { ModelErrorOverlay } from './ModelErrorOverlay';
import { TheatreScene } from './TheatreScene';

const INITIAL_PROGRESS: ModelLoadProgress = {
  loadedBytes: 0,
  totalBytes: null,
  percent: null,
  stage: 'fetching',
};

const DEFAULT_LIGHTING: LightingConfig = {
  ambientEnabled: true,
  screenAccentIntensity: 1.0,
};

interface AuditoriumExplorerProps {
  preloadedAsset?: LoadedAuditoriumAsset | null;
  isViewportActive?: boolean;
  navigationMode: NavigationMode;
  previewSeat: SeatTarget | null;
  plannedSeats: SeatTarget[];
  activeDrawer: TheatreDrawerTab;
  onChangeNavigationMode: (mode: NavigationMode) => void;
  onChangeDrawer: (drawer: TheatreDrawerTab) => void;
  onPreviewSeat: (seat: SeatTarget, options?: { keepDrawer?: boolean }) => void;
  onConfirmPreviewSeat: (seat: SeatTarget) => void;
  onTryAnotherSeat: () => void;
  onCancelPreview: () => void;
  onTogglePlannedSeat: (seat: SeatTarget) => void;
  onClearPlannedSeats: () => void;
  onOpenPlanner: () => void;
  onOpenBookingModal?: () => void;
}

export function AuditoriumExplorer({
  preloadedAsset,
  isViewportActive = true,
  navigationMode,
  previewSeat,
  plannedSeats,
  activeDrawer,
  onChangeNavigationMode,
  onChangeDrawer,
  onPreviewSeat,
  onConfirmPreviewSeat,
  onTryAnotherSeat,
  onCancelPreview,
  onTogglePlannedSeat,
  onClearPlannedSeats,
  onOpenPlanner,
  onOpenBookingModal,
}: AuditoriumExplorerProps) {
  const softwareGl = useMemo(() => isSoftwareGl(), []);

  const [status, setStatus] = useState<ModelLoadStatus>(preloadedAsset ? 'loaded' : 'loading');
  const [progress, setProgress] = useState<ModelLoadProgress>(INITIAL_PROGRESS);
  const [error, setError] = useState<ModelLoadError | null>(null);
  const [asset, setAsset] = useState<LoadedAuditoriumAsset | null>(preloadedAsset ?? null);

  const [nearSeat, setNearSeat] = useState<SeatTarget | null>(null);
  const [lighting, setLighting] = useState<LightingConfig>(DEFAULT_LIGHTING);
  const [zoomLevel, setZoomLevel] = useState(1.0);
  const [showBounds, setShowBounds] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [showViewingCone, setShowViewingCone] = useState(false);
  const [resetNonce, setResetNonce] = useState(0);
  const [returnToScreenNonce, setReturnToScreenNonce] = useState(0);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [contextLost, setContextLost] = useState(false);
  const [occupiedNotice, setOccupiedNotice] = useState<string | null>(null);

  const containerRef = useRef<HTMLElement | null>(null);
  const ownedAssetRef = useRef<LoadedAuditoriumAsset | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  // Adopt preloaded asset cleanly if provided
  useEffect(() => {
    if (preloadedAsset) {
      setAsset(preloadedAsset);
      setStatus('loaded');
      setError(null);
    }
  }, [preloadedAsset]);

  // Clear nearSeat prompt whenever leaving walk mode
  useEffect(() => {
    if (navigationMode !== 'walk') {
      setNearSeat(null);
    }
  }, [navigationMode]);

  // Fallback load only if no preloaded asset was provided (or user pressed Retry)
  useEffect(() => {
    if (preloadedAsset && reloadNonce === 0) return;

    const controller = new AbortController();
    setStatus('loading');
    setError(null);
    setProgress(INITIAL_PROGRESS);

    loadDefaultAuditorium({
      signal: controller.signal,
      enableShadows: !softwareGl,
      onProgress: (p) => {
        if (!controller.signal.aborted) {
          setProgress(p);
        }
      },
    })
      .then((loaded) => {
        if (controller.signal.aborted) {
          loaded.dispose();
          return;
        }
        ownedAssetRef.current?.dispose();
        ownedAssetRef.current = loaded;
        setAsset(loaded);
        setStatus('loaded');
        setResetNonce((n) => n + 1);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        const normalized: ModelLoadError =
          err && typeof err === 'object' && 'kind' in err
            ? (err as ModelLoadError)
            : {
                kind: 'parse_error',
                title: 'Auditorium model unavailable',
                message: err instanceof Error ? err.message : String(err),
                url: '/models/theatre.glb',
              };
        setError(normalized);
        setStatus('error');
      });

    return () => {
      controller.abort();
    };
  }, [preloadedAsset, reloadNonce, softwareGl]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      ownedAssetRef.current?.dispose();
      ownedAssetRef.current = null;
    };
  }, []);

  const handleSelectSeat = useCallback(
    (seat: SeatTarget) => {
      setOccupiedNotice(null);
      onPreviewSeat(seat);
    },
    [onPreviewSeat],
  );

  const handlePreviewSeatFromPicker = useCallback(
    (seat: SeatTarget) => {
      setOccupiedNotice(null);
      onPreviewSeat(seat, { keepDrawer: true });
    },
    [onPreviewSeat],
  );

  const handleOccupiedSeatClick = useCallback((seat: SeatTarget) => {
    setOccupiedNotice(`${seat.name} is already taken. Try any other seat or use Pick Any Seat.`);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setOccupiedNotice(null);
    }, 3500);
  }, []);

  const handleStandUp = useCallback(() => {
    onTryAnotherSeat();
  }, [onTryAnotherSeat]);

  const handleReturnToScreen = useCallback(() => {
    setReturnToScreenNonce((n) => n + 1);
  }, []);

  const handleResetView = useCallback(() => {
    if (navigationMode === 'seated') {
      setReturnToScreenNonce((n) => n + 1);
    } else {
      setResetNonce((n) => n + 1);
      setZoomLevel(1.0);
    }
  }, [navigationMode]);

  const handleZoomIn = useCallback(() => {
    setZoomLevel((z) => Math.min(1.4, Math.round((z + 0.1) * 10) / 10));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoomLevel((z) => Math.max(0.7, Math.round((z - 0.1) * 10) / 10));
  }, []);

  const handleRequestFullscreen = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void el.requestFullscreen?.().catch(() => {});
    }
  }, []);

  const plannedSeatIds = useMemo(() => plannedSeats.map((s) => s.id), [plannedSeats]);

  return (
    <main
      ref={containerRef}
      data-testid="auditorium-explorer"
      data-load-status={status}
      className="relative w-full h-full overflow-hidden bg-[#070709]"
    >
      {status === 'loaded' && asset && (
        <>
          <TheatreScene
            model={asset.scene}
            report={asset.report}
            anchors={asset.anchors}
            navigationMode={navigationMode}
            selectedSeat={previewSeat}
            plannedSeatIds={plannedSeatIds}
            lighting={lighting}
            showBounds={showBounds}
            showGrid={showGrid}
            showViewingCone={showViewingCone}
            resetNonce={resetNonce}
            returnToScreenNonce={returnToScreenNonce}
            zoomLevel={zoomLevel}
            softwareGl={softwareGl}
            isViewportActive={isViewportActive}
            onSelectSeat={handleSelectSeat}
            onOccupiedSeatClick={handleOccupiedSeatClick}
            onChangeNavigationMode={onChangeNavigationMode}
            onNearSeatChange={setNearSeat}
            onContextLostChange={setContextLost}
          />
          <AuditoriumHUD
            report={asset.report}
            anchors={asset.anchors}
            navigationMode={navigationMode}
            previewSeat={previewSeat}
            plannedSeats={plannedSeats}
            lighting={lighting}
            showBounds={showBounds}
            showGrid={showGrid}
            showViewingCone={showViewingCone}
            zoomLevel={zoomLevel}
            activeDrawer={activeDrawer}
            nearSeat={nearSeat}
            occupiedNotice={occupiedNotice}
            onDismissOccupiedNotice={() => setOccupiedNotice(null)}
            onChangeDrawer={onChangeDrawer}
            onChangeNavigationMode={(mode) => {
              if (mode === 'seated' && !previewSeat && asset.anchors.seats.length > 0) {
                const sweet =
                  asset.anchors.seats.find((s) => s.id === 'seat-E-8' && !s.isOccupied) ??
                  asset.anchors.seats.find((s) => !s.isOccupied) ??
                  asset.anchors.seats[Math.floor(asset.anchors.seats.length / 2)];
                onPreviewSeat(sweet);
                return;
              }
              onChangeNavigationMode(mode);
            }}
            onSelectSeat={handleSelectSeat}
            onPreviewSeatFromPicker={handlePreviewSeatFromPicker}
            onConfirmPreviewSeat={onConfirmPreviewSeat}
            onTryAnotherSeat={onTryAnotherSeat}
            onCancelPreview={onCancelPreview}
            onTogglePlannedSeat={onTogglePlannedSeat}
            onClearPlannedSeats={onClearPlannedSeats}
            onStandUp={handleStandUp}
            onReturnToScreen={handleReturnToScreen}
            onResetView={handleResetView}
            onZoomIn={handleZoomIn}
            onZoomOut={handleZoomOut}
            onChangeLighting={setLighting}
            onToggleBounds={() => setShowBounds((prev) => !prev)}
            onToggleGrid={() => setShowGrid((prev) => !prev)}
            onToggleViewingCone={() => setShowViewingCone((prev) => !prev)}
            onOpenPlanner={onOpenPlanner}
            onOpenBookingModal={onOpenBookingModal}
            onRequestFullscreen={handleRequestFullscreen}
          />
        </>
      )}

      {status === 'loading' && <LoadingScreen progress={progress} />}

      {status === 'error' && error && (
        <ModelErrorOverlay
          error={error}
          onRetry={() => setReloadNonce((n) => n + 1)}
        />
      )}

      {contextLost && (
        <div
          role="alert"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#070709]/95 px-6"
        >
          <div className="max-w-md rounded-xl border border-white/10 bg-[#101116] p-6 text-center">
            <h2 className="font-display text-lg font-semibold text-white mb-2">
              WebGL Context Interrupted
            </h2>
            <p className="text-sm text-zinc-400 mb-4">
              Your graphics driver reset the 3D viewport. Reload the page to restore the
              auditorium.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-500 rounded-lg transition-colors cursor-pointer"
            >
              Reload Viewport
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
