import { useEffect, useMemo, useState } from 'react';
import {
  Armchair,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Compass,
  Eye,
  Footprints,
  GitCompare,
  LayoutGrid,
  Maximize,
  RotateCcw,
  Ruler,
  Sun,
  SunMoon,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { calculateSeatScore } from '../../cinema/seatIntelligence';
import {
  computeSeatViewingMetrics,
  findAdjacentAvailableSeat,
  type AuditoriumAnchors,
  type SeatStepDirection,
} from '../../cinema/seatSystem';
import type {
  LightingConfig,
  ModelInspectionReport,
  NavigationMode,
  SeatTarget,
  TheatreDrawerTab,
} from '../../cinema/types';
import { QuickSeatPickerPanel } from './QuickSeatPickerPanel';
import { SeatComparisonPanel } from './SeatComparisonPanel';

interface AuditoriumHUDProps {
  report: ModelInspectionReport;
  anchors: AuditoriumAnchors;
  navigationMode: NavigationMode;
  previewSeat: SeatTarget | null;
  plannedSeats: SeatTarget[];
  lighting: LightingConfig;
  showBounds: boolean;
  showGrid: boolean;
  showViewingCone: boolean;
  zoomLevel: number;
  activeDrawer: TheatreDrawerTab;
  nearSeat?: SeatTarget | null;
  occupiedNotice?: string | null;
  onDismissOccupiedNotice?: () => void;
  onChangeDrawer: (drawer: TheatreDrawerTab) => void;
  onChangeNavigationMode: (mode: NavigationMode) => void;
  onSelectSeat: (seat: SeatTarget) => void;
  onPreviewSeatFromPicker?: (seat: SeatTarget) => void;
  onConfirmPreviewSeat?: (seat: SeatTarget) => void;
  onTryAnotherSeat?: () => void;
  onCancelPreview?: () => void;
  onTogglePlannedSeat: (seat: SeatTarget) => void;
  onClearPlannedSeats: () => void;
  onStandUp: () => void;
  onReturnToScreen: () => void;
  onResetView: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onChangeLighting: (next: LightingConfig) => void;
  onToggleBounds: () => void;
  onToggleGrid: () => void;
  onToggleViewingCone: () => void;
  onOpenPlanner: () => void;
  onOpenBookingModal?: () => void;
  onRequestFullscreen: () => void;
}

export function AuditoriumHUD({
  report,
  anchors,
  navigationMode,
  previewSeat,
  plannedSeats,
  lighting,
  showViewingCone,
  activeDrawer,
  nearSeat,
  occupiedNotice,
  onDismissOccupiedNotice,
  onChangeDrawer,
  onChangeNavigationMode,
  onSelectSeat,
  onPreviewSeatFromPicker,
  onConfirmPreviewSeat,
  onTryAnotherSeat,
  onCancelPreview,
  onTogglePlannedSeat,
  onClearPlannedSeats,
  onStandUp,
  onReturnToScreen,
  onResetView,
  onZoomIn,
  onZoomOut,
  onChangeLighting,
  onToggleViewingCone,
  onOpenPlanner,
  onOpenBookingModal,
  onRequestFullscreen,
}: AuditoriumHUDProps) {
  const [bookingSuccess, setBookingSuccess] = useState(false);

  useEffect(() => {
    setBookingSuccess(false);
  }, [plannedSeats]);

  const floorMinY = report.bounds.min[1];
  const activeMetrics = useMemo(() => {
    if (!previewSeat) return null;
    return computeSeatViewingMetrics(previewSeat, anchors.screenInfo, floorMinY);
  }, [previewSeat, anchors.screenInfo, floorMinY]);

  const activeScore = useMemo(() => {
    if (!previewSeat) return null;
    return calculateSeatScore(previewSeat, anchors.screenInfo, undefined, floorMinY);
  }, [previewSeat, anchors.screenInfo, floorMinY]);

  const isPreviewInCart = useMemo(() => {
    if (!previewSeat) return false;
    return plannedSeats.some((s) => s.id === previewSeat.id);
  }, [previewSeat, plannedSeats]);

  const totalPrice = useMemo(() => {
    return plannedSeats.reduce((acc, s) => acc + (s.price ?? 15), 0);
  }, [plannedSeats]);

  const adjacentSeats = useMemo(() => {
    if (!previewSeat) {
      return { left: null, right: null, closer: null, back: null };
    }
    return {
      left: findAdjacentAvailableSeat(anchors.seats, previewSeat, 'left'),
      right: findAdjacentAvailableSeat(anchors.seats, previewSeat, 'right'),
      closer: findAdjacentAvailableSeat(anchors.seats, previewSeat, 'closer'),
      back: findAdjacentAvailableSeat(anchors.seats, previewSeat, 'back'),
    };
  }, [anchors.seats, previewSeat]);

  const handleStepSeat = (dir: SeatStepDirection) => {
    const target = adjacentSeats[dir];
    if (!target) return;
    if (activeDrawer === 'picker' && onPreviewSeatFromPicker) {
      onPreviewSeatFromPicker(target);
    } else {
      onSelectSeat(target);
    }
  };

  // Keyboard support in Seated Preview: Arrow keys move seats, Escape exits or closes drawer
  useEffect(() => {
    if (navigationMode !== 'seated') return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.key === 'Escape') {
        if (activeDrawer !== 'none') {
          onChangeDrawer('none');
          return;
        }
        e.preventDefault();
        if (onTryAnotherSeat) {
          onTryAnotherSeat();
        } else {
          onStandUp();
        }
        return;
      }

      const dirMap: Record<string, SeatStepDirection> = {
        ArrowLeft: 'left',
        ArrowRight: 'right',
        ArrowUp: 'closer',
        ArrowDown: 'back',
      };
      const dir = dirMap[e.key];
      if (!dir) return;

      const nextSeat = adjacentSeats[dir];
      if (!nextSeat) return;

      e.preventDefault();
      if (activeDrawer === 'picker' && onPreviewSeatFromPicker) {
        onPreviewSeatFromPicker(nextSeat);
      } else {
        onSelectSeat(nextSeat);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    navigationMode,
    adjacentSeats,
    activeDrawer,
    onChangeDrawer,
    onSelectSeat,
    onPreviewSeatFromPicker,
    onTryAnotherSeat,
    onStandUp,
  ]);

  return (
    <>
      {/* Screen-Reader Live Region for Seat Preview Changes */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {navigationMode === 'seated' && previewSeat && activeMetrics
          ? `Now previewing ${previewSeat.name}, ${activeMetrics.distanceMeters} meters from screen${
              activeScore ? `, Grade ${activeScore.grade}` : ''
            }. Use arrow keys to switch seats.`
          : ''}
      </div>

      {/* Responsive Top HUD Strip (Context Badges + Quick Controls) */}
      <div className="absolute top-3 inset-x-3 sm:top-4 sm:inset-x-4 z-20 pointer-events-none flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
        {/* Top Left Context Badges */}
        <div className="flex flex-col items-start gap-2">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0D0E12]/90 border border-white/10 backdrop-blur-md shadow-2xl">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            <span className="text-xs font-semibold text-white tracking-wide">
              {navigationMode === 'orbit' && '3D Orbit Exploration'}
              {navigationMode === 'seated' && `Seat Preview · ${previewSeat?.name ?? 'Seat'}`}
              {navigationMode === 'walk' && 'First-Person Walkthrough'}
            </span>
            <span className="hidden sm:inline text-[10px] text-zinc-400 font-mono border-l border-white/10 pl-2">
              150 SEATS · 14m SCREEN
            </span>
          </div>

          {/* Orbit Mode Friendly Action Hint */}
          {navigationMode === 'orbit' && (
            <div className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0D0E12]/90 border border-white/12 backdrop-blur-md text-[11px] text-zinc-200 shadow-lg">
              <span>Click any seat in 3D, or</span>
              <button
                type="button"
                onClick={() => onChangeDrawer(activeDrawer === 'picker' ? 'none' : 'picker')}
                className="font-semibold text-red-400 hover:text-red-300 underline underline-offset-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded"
              >
                Pick Any Seat (A–J)
              </button>
            </div>
          )}

          {navigationMode === 'seated' && previewSeat && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0D0E12]/90 border border-amber-500/35 backdrop-blur-md text-[11px] shadow-lg">
              <Armchair className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-semibold text-white">Previewing {previewSeat.name}</span>
              <span className="text-zinc-400">·</span>
              <span className={isPreviewInCart ? 'text-emerald-400 font-semibold' : 'text-amber-300'}>
                {isPreviewInCart ? 'Confirmed in Cart' : 'Not Confirmed Yet'}
              </span>
            </div>
          )}
        </div>

        {/* Top Right Quick Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 flex-wrap justify-start md:justify-end">
          <button
            type="button"
            data-testid="hud-pick-seat-btn"
            onClick={() => onChangeDrawer(activeDrawer === 'picker' ? 'none' : 'picker')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold backdrop-blur-md border transition-all cursor-pointer shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
              activeDrawer === 'picker'
                ? 'bg-red-600 border-red-400 text-white'
                : 'bg-[#0D0E12]/95 border-red-500/50 text-red-200 hover:bg-red-600 hover:text-white'
            }`}
          >
            <Armchair className="w-3.5 h-3.5" />
            <span>Pick Any Seat</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeDrawer(activeDrawer === 'seats' ? 'none' : 'seats')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium backdrop-blur-md border transition-all cursor-pointer shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
              activeDrawer === 'seats'
                ? 'bg-red-600 border-red-500 text-white'
                : 'bg-[#0D0E12]/90 border-white/10 text-zinc-200 hover:text-white hover:bg-zinc-800'
            }`}
          >
            <Check className="w-3.5 h-3.5" />
            <span>Selected ({plannedSeats.length})</span>
            {plannedSeats.length > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded bg-black/40 font-mono text-[10px]">
                ${totalPrice.toFixed(2)}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onChangeDrawer(activeDrawer === 'compare' ? 'none' : 'compare')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium backdrop-blur-md border transition-all cursor-pointer shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
              activeDrawer === 'compare'
                ? 'bg-red-600 border-red-500 text-white'
                : 'bg-[#0D0E12]/90 border-white/10 text-zinc-200 hover:text-white hover:bg-zinc-800'
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span>Compare Sightlines</span>
          </button>

          <button
            type="button"
            onClick={onOpenPlanner}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[#0D0E12]/90 border border-white/10 hover:border-red-500/40 text-zinc-200 hover:text-white backdrop-blur-md shadow-lg transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-red-500" />
            <span>2D Map</span>
          </button>
        </div>
      </div>

      {/* Friendly Feedback Toast when clicking an occupied seat in 3D */}
      {occupiedNotice && (
        <div
          role="status"
          className="absolute top-16 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#18181f]/95 border border-amber-500/50 text-xs text-amber-100 shadow-2xl backdrop-blur-md"
        >
          <span>{occupiedNotice}</span>
          <button
            type="button"
            onClick={() => {
              onDismissOccupiedNotice?.();
              onChangeDrawer('picker');
            }}
            className="px-2 py-1 rounded-lg bg-amber-500 text-black font-semibold hover:bg-amber-400 cursor-pointer text-[11px]"
          >
            Pick Any Seat
          </button>
          <button
            type="button"
            onClick={onDismissOccupiedNotice}
            aria-label="Dismiss notice"
            className="p-1 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Walkthrough Live Interaction Prompt */}
      {navigationMode === 'walk' && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex flex-col items-center gap-2">
          <div className="px-4 py-2 rounded-xl bg-[#0D0E12]/95 border border-white/15 backdrop-blur-md text-xs text-white shadow-2xl flex items-center gap-3">
            <Footprints className="w-4 h-4 text-red-500" />
            <span className="font-mono text-zinc-300">
              <strong className="text-white">WASD / Arrow Keys</strong> to walk ·{' '}
              <strong className="text-white">Shift</strong> to sprint ·{' '}
              <strong className="text-white">Drag</strong> to look ·{' '}
              <strong className="text-white">ESC</strong> to exit
            </span>
          </div>

          {nearSeat && !nearSeat.isOccupied && (
            <div className="pointer-events-auto flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-red-600 border border-red-400 shadow-xl animate-bounce text-xs font-semibold text-white">
              <span>Approach {nearSeat.name}</span>
              <button
                type="button"
                onClick={() => {
                  onSelectSeat(nearSeat);
                  onChangeNavigationMode('seated');
                }}
                className="px-2 py-0.5 rounded bg-white text-red-600 font-bold hover:bg-zinc-100 cursor-pointer text-[11px]"
              >
                Press E / Sit Here
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Bottom Control Dock (centers within unobstructed 3D area when drawer is open) */}
      <div
        className={`absolute bottom-3 sm:bottom-4 inset-x-0 z-20 pointer-events-none flex justify-center px-2 transition-all duration-200 ${
          activeDrawer !== 'none' ? 'sm:pr-[412px] md:pr-[442px]' : ''
        }`}
      >
        <div className="pointer-events-auto flex flex-col items-center gap-2 max-w-full">
        {/* Active Preview & Seated Actions Card */}
        {navigationMode === 'seated' && previewSeat && activeMetrics && (
          <div
            data-testid="seat-preview-panel"
            className="max-w-[calc(100vw-1rem)] flex flex-col gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl bg-[#0D0E12]/95 border border-red-500/40 backdrop-blur-xl shadow-2xl text-xs"
          >
            {/* Top Row: Seat Info + Primary Actions */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <div>
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <Armchair className="w-3.5 h-3.5 text-red-400" />
                  <span>{previewSeat.name}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-600/20 text-red-200 font-mono uppercase">
                    {previewSeat.tier} · ${(previewSeat.price ?? 15).toFixed(2)}
                  </span>
                </span>
                <span className="text-[10px] text-zinc-400 font-mono block mt-0.5">
                  {activeMetrics.distanceMeters}m to screen · {activeMetrics.horizontalFovSpanDeg}° FOV
                  {activeScore ? ` · Grade ${activeScore.grade} (${activeScore.compositeScore}/100)` : ''}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap justify-center">
                <button
                  type="button"
                  data-testid="confirm-seat-btn"
                  onClick={() => {
                    if (isPreviewInCart) {
                      onTogglePlannedSeat(previewSeat);
                    } else {
                      onConfirmPreviewSeat?.(previewSeat);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-xl font-semibold text-xs transition-all cursor-pointer shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                    isPreviewInCart
                      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                      : 'bg-red-600 hover:bg-red-500 text-white shadow-red-600/20'
                  }`}
                  title={isPreviewInCart ? 'Click to unconfirm this seat' : 'Add this seat to confirmed selection'}
                >
                  {isPreviewInCart ? 'Confirmed ✓' : 'Confirm Seat'}
                </button>

                <button
                  type="button"
                  data-testid="try-another-seat-btn"
                  onClick={() => {
                    if (onTryAnotherSeat) {
                      onTryAnotherSeat();
                    } else {
                      onStandUp();
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 hover:text-white font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  title="Return to 3D Orbit view to pick another seat"
                >
                  Try Another Seat
                </button>

                <button
                  type="button"
                  data-testid="face-screen-btn"
                  onClick={onReturnToScreen}
                  className="px-2.5 py-1.5 rounded-xl bg-[#14151D] hover:bg-zinc-800 border border-white/10 text-zinc-300 hover:text-white font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  title="Re-center gaze directly at projection screen"
                >
                  Face Screen
                </button>

                <button
                  type="button"
                  data-testid="cancel-preview-btn"
                  onClick={() => {
                    if (onCancelPreview) {
                      onCancelPreview();
                    } else {
                      onStandUp();
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-[#14151D] hover:bg-zinc-800 border border-white/10 text-zinc-400 hover:text-white font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  title="Cancel preview and return to 3D overview"
                >
                  Cancel Preview
                </button>
              </div>
            </div>

            {/* Bottom Row: Easy 1-Click & Arrow-Key Seat Switcher */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-2 border-t border-white/[0.08] text-[11px]">
              <span className="text-zinc-400 mr-1 hidden sm:inline">Switch seat:</span>

              <button
                type="button"
                data-testid="prev-seat-btn"
                disabled={!adjacentSeats.left}
                onClick={() => handleStepSeat('left')}
                aria-label={
                  adjacentSeats.left ? `Move left to ${adjacentSeats.left.name}` : 'No seat to left'
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#14151D] hover:bg-zinc-800 disabled:opacity-35 disabled:cursor-not-allowed border border-white/10 text-zinc-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Left</span>
              </button>

              <button
                type="button"
                data-testid="closer-row-btn"
                disabled={!adjacentSeats.closer}
                onClick={() => handleStepSeat('closer')}
                aria-label={
                  adjacentSeats.closer
                    ? `Move closer to ${adjacentSeats.closer.name}`
                    : 'Already in front row'
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#14151D] hover:bg-zinc-800 disabled:opacity-35 disabled:cursor-not-allowed border border-white/10 text-zinc-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <ArrowUp className="w-3 h-3" />
                <span>Closer</span>
              </button>

              <button
                type="button"
                data-testid="back-row-btn"
                disabled={!adjacentSeats.back}
                onClick={() => handleStepSeat('back')}
                aria-label={
                  adjacentSeats.back ? `Move back to ${adjacentSeats.back.name}` : 'Already in back row'
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#14151D] hover:bg-zinc-800 disabled:opacity-35 disabled:cursor-not-allowed border border-white/10 text-zinc-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <ArrowDown className="w-3 h-3" />
                <span>Back</span>
              </button>

              <button
                type="button"
                data-testid="next-seat-btn"
                disabled={!adjacentSeats.right}
                onClick={() => handleStepSeat('right')}
                aria-label={
                  adjacentSeats.right
                    ? `Move right to ${adjacentSeats.right.name}`
                    : 'No seat to right'
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#14151D] hover:bg-zinc-800 disabled:opacity-35 disabled:cursor-not-allowed border border-white/10 text-zinc-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>Right</span>
                <ArrowRight className="w-3 h-3" />
              </button>

              <button
                type="button"
                data-testid="open-picker-from-seat-btn"
                onClick={() => onChangeDrawer(activeDrawer === 'picker' ? 'none' : 'picker')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  activeDrawer === 'picker'
                    ? 'bg-red-600 border-red-400 text-white font-semibold'
                    : 'bg-red-600/15 hover:bg-red-600 border-red-500/40 text-red-200 hover:text-white font-medium'
                }`}
              >
                <Armchair className="w-3 h-3" />
                <span>Pick Any Seat</span>
              </button>
            </div>
          </div>
        )}

        {/* Primary Multi-Mode Dock */}
        <div className="max-w-[calc(100vw-1rem)] overflow-x-auto scrollbar-none flex items-center gap-1 sm:gap-1.5 p-1 sm:p-1.5 rounded-2xl bg-[#0D0E12]/95 border border-white/15 backdrop-blur-xl shadow-2xl text-[11px] sm:text-xs">
          {/* Mode Switcher */}
          <div className="flex items-center gap-0.5 sm:gap-1 bg-[#14151D] p-0.5 sm:p-1 rounded-xl border border-white/[0.08] shrink-0">
            <button
              type="button"
              data-testid="mode-orbit-btn"
              onClick={() => onChangeNavigationMode('orbit')}
              className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                navigationMode === 'orbit'
                  ? 'bg-red-600 text-white font-semibold shadow-md'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Compass className="w-3.5 h-3.5 shrink-0" />
              <span>Orbit<span className="hidden sm:inline"> 360°</span></span>
            </button>

            <button
              type="button"
              data-testid="mode-seated-btn"
              onClick={() => {
                if (!previewSeat && anchors.seats.length > 0) {
                  const sweet =
                    anchors.seats.find((s) => s.id === 'seat-E-8' && !s.isOccupied) ??
                    anchors.seats.find((s) => !s.isOccupied) ??
                    anchors.seats[Math.floor(anchors.seats.length / 2)];
                  onSelectSeat(sweet);
                  return;
                }
                onChangeNavigationMode('seated');
              }}
              className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                navigationMode === 'seated'
                  ? 'bg-red-600 text-white font-semibold shadow-md'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span>Seated<span className="hidden sm:inline"> View</span></span>
            </button>

            <button
              type="button"
              data-testid="mode-walk-btn"
              onClick={() => onChangeNavigationMode('walk')}
              className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                navigationMode === 'walk'
                  ? 'bg-red-600 text-white font-semibold shadow-md'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Footprints className="w-3.5 h-3.5 shrink-0" />
              <span>Walk<span className="hidden sm:inline">through</span></span>
            </button>
          </div>

          <div className="w-px h-5 sm:h-6 bg-white/10 mx-0.5 sm:mx-1 shrink-0" />

          {/* Quick Camera & View Tools */}
          <button
            type="button"
            onClick={onResetView}
            className="p-1.5 sm:p-2 rounded-xl bg-[#14151D] hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/[0.08] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            title="Reset Camera Pose"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onZoomOut}
            className="p-1.5 sm:p-2 rounded-xl bg-[#14151D] hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/[0.08] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onZoomIn}
            className="p-1.5 sm:p-2 rounded-xl bg-[#14151D] hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/[0.08] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          {/* Sightline ray toggle */}
          <button
            type="button"
            onClick={onToggleViewingCone}
            className={`p-1.5 sm:p-2 rounded-xl border transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
              showViewingCone
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                : 'bg-[#14151D] border-white/[0.08] text-zinc-300 hover:text-white'
            }`}
            title={showViewingCone ? 'Hide 3D Sightlines' : 'Show 3D Sightlines'}
          >
            <Ruler className="w-3.5 h-3.5" />
          </button>

          {/* Lighting toggle */}
          <button
            type="button"
            onClick={() =>
              onChangeLighting({
                ...lighting,
                ambientEnabled: !lighting.ambientEnabled,
              })
            }
            className="p-1.5 sm:p-2 rounded-xl bg-[#14151D] hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/[0.08] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            title={lighting.ambientEnabled ? 'Dim Lights (Cinema Mode)' : 'Turn On Hall Lights'}
          >
            {lighting.ambientEnabled ? (
              <SunMoon className="w-3.5 h-3.5 text-amber-300" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-zinc-500" />
            )}
          </button>

          <button
            type="button"
            onClick={onRequestFullscreen}
            className="hidden sm:inline-flex p-2 rounded-xl bg-[#14151D] hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/[0.08] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            title="Fullscreen Cinema"
          >
            <Maximize className="w-3.5 h-3.5" />
          </button>
        </div>
        </div>
      </div>

      {/* Side Slide-Out Drawer (Quick Seat Picker / Seats / Compare) */}
      {activeDrawer !== 'none' && (
        <aside
          role="complementary"
          aria-label="Auditorium Studio Drawer"
          className="absolute top-0 sm:top-14 right-0 z-30 w-full sm:w-[400px] md:w-[430px] h-full sm:h-[calc(100%-3.5rem)] bg-[#0D0E12]/98 border-t border-l border-white/[0.08] shadow-2xl p-4 flex flex-col backdrop-blur-xl animate-in slide-in-from-right duration-200"
        >
          {activeDrawer === 'picker' && (
            <QuickSeatPickerPanel
              seats={anchors.seats}
              previewSeat={previewSeat}
              plannedSeats={plannedSeats}
              onPreviewSeatFromPicker={(seat) => {
                if (onPreviewSeatFromPicker) {
                  onPreviewSeatFromPicker(seat);
                } else {
                  onSelectSeat(seat);
                }
              }}
              onConfirmSeat={onConfirmPreviewSeat}
              onTogglePlannedSeat={onTogglePlannedSeat}
              onClose={() => onChangeDrawer('none')}
            />
          )}

          {activeDrawer === 'compare' && (
            <SeatComparisonPanel
              anchors={anchors}
              report={report}
              selectedSeat={previewSeat}
              plannedSeats={plannedSeats}
              showViewingCone={showViewingCone}
              onToggleViewingCone={onToggleViewingCone}
              onSelectSeat={onSelectSeat}
              onClose={() => onChangeDrawer('none')}
            />
          )}

          {activeDrawer === 'seats' && (
            <div className="flex flex-col h-full text-xs text-zinc-200">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/[0.08]">
                <div>
                  <h2 className="font-display text-sm font-semibold text-white flex items-center gap-2">
                    <Armchair className="w-4 h-4 text-red-500" />
                    <span>Selected Seats & Summary</span>
                  </h2>
                  <p className="text-[11px] text-zinc-400">
                    Review and confirm your virtual cinema seats
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onChangeDrawer('none')}
                  aria-label="Close selected seats drawer"
                  className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {plannedSeats.length > 0 ? (
                <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">Seats ({plannedSeats.length})</span>
                    <button
                      type="button"
                      onClick={onClearPlannedSeats}
                      className="inline-flex items-center gap-1 text-[11px] text-red-400 hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Clear All</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    {plannedSeats.map((seat) => (
                      <div
                        key={seat.id}
                        className="p-3 rounded-xl bg-[#14151D] border border-white/[0.06] flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-semibold text-white">{seat.name}</p>
                          <p className="text-[10px] text-zinc-400 font-mono">
                            {seat.tier?.toUpperCase()} TIER · ${(seat.price ?? 15).toFixed(2)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectSeat(seat);
                              onChangeNavigationMode('seated');
                              onChangeDrawer('none');
                            }}
                            className="px-2 py-1 rounded bg-zinc-800 hover:bg-red-600 text-[11px] text-zinc-200 hover:text-white font-medium cursor-pointer"
                          >
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => onTogglePlannedSeat(seat)}
                            className="p-1 text-zinc-400 hover:text-red-400 cursor-pointer"
                            title="Remove Seat"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Order Calculation */}
                  <div className="p-3.5 rounded-xl bg-[#070709] border border-white/[0.08] space-y-2 mt-4">
                    <div className="flex justify-between text-zinc-400">
                      <span>Total Tickets</span>
                      <span className="font-mono text-white">{plannedSeats.length}</span>
                    </div>
                    <div className="flex justify-between text-zinc-400">
                      <span>Service & Processing</span>
                      <span className="font-mono text-emerald-400">$0.00 (Demo)</span>
                    </div>
                    <div className="flex justify-between text-sm font-semibold text-white pt-2 border-t border-white/[0.08]">
                      <span>Estimated Total</span>
                      <span className="font-mono text-red-400">${totalPrice.toFixed(2)}</span>
                    </div>
                  </div>

                  {bookingSuccess ? (
                    <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-center font-medium flex items-center justify-center gap-2">
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span>Seats confirmed in your selection!</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenBookingModal) {
                          onChangeDrawer('none');
                          onOpenBookingModal();
                        } else {
                          setBookingSuccess(true);
                        }
                      }}
                      className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold text-sm transition-all cursor-pointer shadow-lg shadow-red-600/25"
                    >
                      Proceed to Digital Pass
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-zinc-500">
                  <Armchair className="w-10 h-10 mb-3 opacity-30" />
                  <p className="text-sm text-zinc-300 font-medium mb-1">No seats selected</p>
                  <p className="text-xs text-zinc-400 max-w-xs mb-4">
                    Use Pick Any Seat right here in 3D, click any chair, or open the 2D Seating Map.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onChangeDrawer('picker')}
                      className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Pick Any Seat
                    </button>
                    <button
                      type="button"
                      onClick={onOpenPlanner}
                      className="px-4 py-2 rounded-xl bg-[#14151D] hover:bg-zinc-800 border border-white/10 text-zinc-200 text-xs font-semibold cursor-pointer"
                    >
                      Open 2D Map
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>
      )}
    </>
  );
}
