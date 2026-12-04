import { useMemo, useState } from 'react';
import {
  Accessibility,
  Armchair,
  ArrowLeft,
  Check,
  Compass,
  Footprints,
  GitCompare,
  RotateCcw,
  Sparkles,
  Trash2,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { calculateSeatScore, findContiguousGroups } from '../../cinema/seatIntelligence';
import { computeSeatViewingMetrics, type AuditoriumAnchors } from '../../cinema/seatSystem';
import type { SeatTarget } from '../../cinema/types';

interface CinemaPlannerProps {
  anchors: AuditoriumAnchors | null;
  selectedSeats: SeatTarget[];
  previewSeat?: SeatTarget | null;
  onToggleSeat: (seat: SeatTarget) => void;
  onSelectMultipleSeats?: (seats: SeatTarget[]) => void;
  onClearSeats: () => void;
  onExperienceSeat: (seat: SeatTarget) => void;
  onWalkToSeat?: (seat: SeatTarget) => void;
  onAddToCompare?: (seat: SeatTarget) => void;
  onBackToTheatre: () => void;
}

export function CinemaPlanner({
  anchors,
  selectedSeats,
  previewSeat = null,
  onToggleSeat,
  onSelectMultipleSeats,
  onClearSeats,
  onExperienceSeat,
  onWalkToSeat,
  onAddToCompare,
  onBackToTheatre,
}: CinemaPlannerProps) {
  const [zoom, setZoom] = useState(1.0);
  const [tierFilter, setTierFilter] = useState<'all' | 'standard' | 'prime' | 'vip' | 'accessible'>('all');
  const [groupSize, setGroupSize] = useState<number>(2);
  const [hoveredSeat, setHoveredSeat] = useState<SeatTarget | null>(null);

  // Deterministic pre-occupied seats set for consistency
  const OCCUPIED_SET = useMemo(
    () =>
      new Set([
        'C-7', 'C-8', 'D-6', 'D-7', 'D-8',
        'E-5', 'E-6', 'E-10', 'E-11',
        'F-8', 'F-9', 'G-7', 'G-8',
        'H-7', 'H-8', 'I-6', 'I-7',
      ]),
    [],
  );

  const screenInfo = useMemo(() => {
    return (
      anchors?.screenInfo ?? {
        meshName: 'Curved 14x6m Screen',
        center: [0, 4.3, -10.2] as [number, number, number],
        width: 14,
        height: 6,
        aspectRatio: 14 / 6,
        bounds: {
          min: [-7, 1.3, -10.63] as [number, number, number],
          max: [7, 7.3, -9.8] as [number, number, number],
        },
      }
    );
  }, [anchors]);

  const allSeats: SeatTarget[] = useMemo(() => {
    if (anchors && anchors.seats.length > 0) {
      return anchors.seats.map((s) => {
        const isAccessible = s.rowLetter === 'A' && (s.seatNumber <= 2 || s.seatNumber >= 14);
        const isAisleSeat = s.seatNumber === 1 || s.seatNumber === 15;
        const tier = ['I', 'J'].includes(s.rowLetter)
          ? ('vip' as const)
          : ['E', 'F', 'G', 'H'].includes(s.rowLetter)
          ? ('prime' as const)
          : ('standard' as const);

        return {
          ...s,
          tier,
          category: isAccessible ? 'accessible' : tier,
          price: isAccessible ? 15.0 : tier === 'vip' ? 22.0 : tier === 'prime' ? 18.5 : 15.0,
          isOccupied: s.isOccupied ?? OCCUPIED_SET.has(`${s.rowLetter}-${s.seatNumber}`),
          isAccessible,
          isAisleSeat,
          legroomRating: isAccessible ? 5 : tier === 'vip' ? 5 : 4,
        };
      });
    }

    const generated: SeatTarget[] = [];
    const rows = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
    rows.forEach((row, rIdx) => {
      const y = 0.5 + rIdx * 0.45;
      const z = -1.5 + rIdx * 0.95;
      const tier = ['I', 'J'].includes(row) ? 'vip' : ['E', 'F', 'G', 'H'].includes(row) ? 'prime' : 'standard';

      for (let s = 1; s <= 15; s++) {
        const x = (s - 8) * 0.55;
        const id = `seat-${row}-${s}`;
        const isOccupied = OCCUPIED_SET.has(`${row}-${s}`);
        const isAccessible = row === 'A' && (s <= 2 || s >= 14);
        const isAisleSeat = s === 1 || s === 15;
        const price = isAccessible ? 15.0 : tier === 'vip' ? 22.0 : tier === 'prime' ? 18.5 : 15.0;

        generated.push({
          id,
          name: `Row ${row} · Seat ${s}`,
          rowLetter: row,
          rowNumber: rIdx + 1,
          seatNumber: s,
          meshUuid: '',
          seatCenter: [x, y, z],
          eyePosition: [x, y + 0.65, z + 0.2],
          lookTarget: [0, y + 0.45, -10.2],
          bounds: {
            min: [x - 0.25, y, z - 0.25],
            max: [x + 0.25, y + 0.8, z + 0.25],
          },
          tier,
          category: isAccessible ? 'accessible' : tier,
          price,
          isOccupied,
          isAisleSeat,
          isAccessible,
          legroomRating: isAccessible ? 5 : tier === 'vip' ? 5 : 4,
        });
      }
    });
    return generated;
  }, [anchors, OCCUPIED_SET]);

  const seatsByRow = useMemo(() => {
    const map = new Map<string, SeatTarget[]>();
    allSeats.forEach((seat) => {
      const row = seat.rowLetter || 'A';
      const list = map.get(row) ?? [];
      list.push(seat);
      map.set(row, list);
    });
    return map;
  }, [allSeats]);

  const rowLetters = useMemo(() => Array.from(seatsByRow.keys()).sort(), [seatsByRow]);

  const primarySeat = hoveredSeat ?? selectedSeats[selectedSeats.length - 1] ?? previewSeat ?? null;

  const primaryMetrics = useMemo(() => {
    if (!primarySeat) return null;
    return computeSeatViewingMetrics(primarySeat, screenInfo, 0.15);
  }, [primarySeat, screenInfo]);

  const primaryScore = useMemo(() => {
    if (!primarySeat) return null;
    return calculateSeatScore(primarySeat, screenInfo);
  }, [primarySeat, screenInfo]);

  const totalPrice = useMemo(() => {
    return selectedSeats.reduce((acc, s) => acc + (s.price ?? 15), 0);
  }, [selectedSeats]);

  // Handle Quick Pick Best Contiguous Group
  const handleAutoSelectGroup = () => {
    const candidates = findContiguousGroups(allSeats, screenInfo, groupSize, 1);
    if (candidates.length > 0 && onSelectMultipleSeats) {
      onSelectMultipleSeats(candidates[0].seats);
    }
  };

  return (
    <div
      data-testid="cinema-planner-view"
      className="relative w-full h-full bg-[#070709] text-white p-4 sm:p-6 overflow-y-auto"
    >
      <div className="max-w-6xl mx-auto">
        {/* Top Header & Navigation Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <button
                type="button"
                onClick={onBackToTheatre}
                data-testid="planner-back-btn"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#14151D] hover:bg-zinc-800 border border-white/[0.12] text-xs font-medium text-zinc-200 hover:text-white cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to 3D Auditorium</span>
              </button>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-600/10 border border-red-500/20 text-xs font-medium text-red-400">
                <Armchair className="w-3.5 h-3.5" />
                <span>Auditorium 1 · 150 Seats</span>
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Interactive 2D Cinema Seat Selection
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              Select individual seats or reserve contiguous group seating. Click any seat to inspect its sightline score.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Contiguous Group Quick Selector */}
            <div className="flex items-center gap-1 bg-[#14151D] p-1 rounded-lg border border-white/[0.08]">
              <span className="text-[11px] font-medium text-zinc-400 px-2 flex items-center gap-1">
                <Users className="w-3 h-3 text-emerald-400" />
                <span>Party:</span>
              </span>
              {[1, 2, 3, 4, 5, 6].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setGroupSize(num)}
                  className={`w-6 h-6 text-xs font-mono rounded cursor-pointer transition-colors ${
                    groupSize === num
                      ? 'bg-emerald-600 text-white font-semibold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {num}
                </button>
              ))}
              {groupSize > 1 && (
                <button
                  type="button"
                  onClick={handleAutoSelectGroup}
                  className="px-2 py-1 text-[11px] font-semibold bg-emerald-950/60 hover:bg-emerald-600 border border-emerald-500/40 text-emerald-300 hover:text-white rounded ml-1 cursor-pointer transition-colors"
                  title="Automatically finds and selects the best contiguous seat block"
                >
                  Auto-Pick {groupSize}
                </button>
              )}
            </div>

            {/* Zoom Controls */}
            <div className="flex items-center gap-1 bg-[#14151D] p-1 rounded-lg border border-white/[0.08]">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, Math.round((z - 0.15) * 100) / 100))}
                className="p-1.5 text-zinc-300 hover:text-white hover:bg-zinc-800 rounded cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="font-mono text-xs text-zinc-400 px-1">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.35, Math.round((z + 0.15) * 100) / 100))}
                className="p-1.5 text-zinc-300 hover:text-white hover:bg-zinc-800 rounded cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1.0)}
                className="p-1.5 text-zinc-300 hover:text-white hover:bg-zinc-800 rounded cursor-pointer"
                title="Reset Zoom"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Tier Filter Toolbar */}
        <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-1">
          <span className="text-xs text-zinc-400 font-medium">Filter Tiers:</span>
          {(['all', 'standard', 'prime', 'vip', 'accessible'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTierFilter(t)}
              className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tierFilter === t
                  ? 'bg-red-600 text-white font-semibold shadow-md'
                  : 'bg-[#14151D] border border-white/[0.08] text-zinc-400 hover:text-white'
              }`}
            >
              {t === 'all'
                ? 'All Seats (150)'
                : t === 'standard'
                ? 'Standard ($15.00)'
                : t === 'prime'
                ? 'Prime ($18.50)'
                : t === 'vip'
                ? 'VIP Recliner ($22.00)'
                : 'Accessible Bays'}
            </button>
          ))}
        </div>

        {/* Main Grid: 2D Seating Layout + Right Booking Summary Tray */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Top-down 2D Auditorium Floorplan */}
          <div className="lg:col-span-2 rounded-2xl bg-[#0E0F14] border border-white/[0.08] p-5 sm:p-6 shadow-2xl flex flex-col items-center overflow-x-auto">
            {/* Curved Cinema Screen Graphic */}
            <div className="w-full max-w-xl mb-6 flex flex-col items-center">
              <div className="w-full py-3.5 rounded-t-2xl rounded-b-sm bg-gradient-to-r from-red-950/70 via-red-600/50 to-red-950/70 border border-red-500/50 text-center shadow-lg relative overflow-hidden">
                <span className="font-display text-xs font-bold tracking-widest text-red-100 uppercase">
                  14m × 6m Curved Projection Screen · Optical Center Axis
                </span>
                <div className="absolute inset-0 bg-gradient-to-b from-white/10 to-transparent pointer-events-none" />
              </div>
              <div className="w-3/4 h-3 bg-gradient-to-b from-red-500/30 to-transparent blur-sm" />
            </div>

            {/* Seating Matrix */}
            <div className="w-full flex items-center justify-center gap-3">
              <span className="hidden sm:block text-[10px] font-mono text-zinc-500 uppercase tracking-widest [writing-mode:vertical-rl] rotate-180">
                Left Aisle
              </span>

              <div
                className="flex flex-col gap-2 transition-transform origin-top py-2"
                style={{ transform: `scale(${zoom})` }}
              >
                {rowLetters.map((rowLetter) => {
                  const seats = seatsByRow.get(rowLetter) ?? [];
                  const rowTier = ['I', 'J'].includes(rowLetter)
                    ? 'vip'
                    : ['E', 'F', 'G', 'H'].includes(rowLetter)
                    ? 'prime'
                    : 'standard';
                  const isFilteredOut =
                    tierFilter !== 'all' &&
                    (tierFilter === 'accessible'
                      ? rowLetter !== 'A'
                      : rowTier !== tierFilter);

                  return (
                    <div
                      key={rowLetter}
                      className={`flex items-center gap-2 transition-opacity ${
                        isFilteredOut ? 'opacity-20' : 'opacity-100'
                      }`}
                    >
                      <span className="font-mono text-xs font-semibold text-zinc-400 w-5 text-right">
                        {rowLetter}
                      </span>

                      <div className="flex items-center gap-1 sm:gap-1.5">
                        {seats.map((seat) => {
                          const isSelected = selectedSeats.some((s) => s.id === seat.id);
                          const isPreviewing = previewSeat?.id === seat.id && !isSelected;
                          const isOccupied = seat.isOccupied;
                          const isSweetSpot = seat.rowLetter === 'E' && [7, 8, 9].includes(seat.seatNumber);
                          const isVip = seat.tier === 'vip';
                          const isAccessible = seat.isAccessible;

                          return (
                            <button
                              key={seat.id}
                              type="button"
                              data-testid={`planner-seat-${seat.rowLetter}${seat.seatNumber}`}
                              aria-pressed={isSelected}
                              disabled={isOccupied}
                              onMouseEnter={() => setHoveredSeat(seat)}
                              onMouseLeave={() => setHoveredSeat(null)}
                              onClick={() => onToggleSeat(seat)}
                              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg font-mono text-[11px] font-semibold transition-all flex items-center justify-center cursor-pointer relative ${
                                isOccupied
                                  ? 'bg-[#18181c] border border-white/[0.04] text-zinc-600 cursor-not-allowed opacity-60 line-through'
                                  : isSelected
                                  ? 'bg-red-600 text-white ring-2 ring-red-300 shadow-lg scale-105 z-10'
                                  : isPreviewing
                                  ? 'bg-amber-500/30 border-2 border-amber-400 text-amber-100 ring-2 ring-amber-400/50 scale-105 z-10'
                                  : isAccessible
                                  ? 'bg-sky-950/70 border border-sky-500/60 text-sky-200 hover:bg-sky-500 hover:text-white'
                                  : isSweetSpot
                                  ? 'bg-amber-950/70 border border-amber-500/60 text-amber-200 hover:bg-amber-500 hover:text-black'
                                  : isVip
                                  ? 'bg-purple-950/60 border border-purple-500/40 text-purple-200 hover:bg-purple-600 hover:text-white'
                                  : 'bg-[#171822] border border-white/[0.08] text-zinc-300 hover:bg-red-600 hover:text-white'
                              }`}
                              title={
                                isOccupied
                                  ? `${seat.name} (Reserved / Occupied)`
                                  : isAccessible
                                  ? `${seat.name} · Accessible Wheelchair Bay ($${seat.price?.toFixed(2)})`
                                  : isSelected
                                  ? `${seat.name} · Confirmed · Click to deselect ($${seat.price?.toFixed(2)})`
                                  : isPreviewing
                                  ? `${seat.name} · Previewing in 3D · Click to confirm ($${seat.price?.toFixed(2)})`
                                  : `${seat.name} · ${seat.tier?.toUpperCase()} tier ($${seat.price?.toFixed(2)})`
                              }
                            >
                              {isAccessible ? (
                                <Accessibility className="w-3.5 h-3.5" />
                              ) : (
                                seat.seatNumber
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <span className="font-mono text-xs font-semibold text-zinc-400 w-5 text-left">
                        {rowLetter}
                      </span>
                    </div>
                  );
                })}
              </div>

              <span className="hidden sm:block text-[10px] font-mono text-zinc-500 uppercase tracking-widest [writing-mode:vertical-rl]">
                Right Aisle
              </span>
            </div>

            {/* Clear Legends */}
            <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 mt-6 pt-4 border-t border-white/[0.08] text-xs text-zinc-400">
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded bg-[#171822] border border-white/[0.08]" />
                <span>Standard ($15.00)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded bg-amber-950/70 border border-amber-500/60" />
                <span>Prime / Sweet Spot ($18.50)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded bg-purple-950/60 border border-purple-500/40" />
                <span>VIP Recliner ($22.00)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded bg-sky-950/70 border border-sky-500/60 flex items-center justify-center text-sky-300">
                  <Accessibility className="w-2.5 h-2.5" />
                </span>
                <span>Accessible Bay</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded bg-amber-500/30 border-2 border-amber-400" />
                <span className="text-amber-200 font-medium">3D Preview</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded bg-red-600 ring-2 ring-red-300" />
                <span className="text-white font-medium">Confirmed</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded bg-[#18181c] border border-white/[0.04] text-zinc-600" />
                <span>Occupied</span>
              </div>
            </div>
          </div>

          {/* Right Panel: Selected Seats Tray & Viewing Perspective */}
          <div
            data-testid="planner-selected-panel"
            className="rounded-2xl bg-[#0E0F14] border border-white/[0.08] p-5 sm:p-6 shadow-2xl flex flex-col justify-between"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                <h2 className="font-display text-sm font-semibold text-white flex items-center gap-2">
                  <Armchair className="w-4 h-4 text-red-500" />
                  <span>Selected Seats ({selectedSeats.length})</span>
                </h2>
                {selectedSeats.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearSeats}
                    data-testid="planner-clear-all"
                    className="inline-flex items-center gap-1 text-xs text-red-400 hover:text-red-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              {selectedSeats.length > 0 ? (
                <div className="space-y-3.5">
                  {/* Chips Container */}
                  <div className="flex flex-wrap gap-2 max-h-[120px] overflow-y-auto p-2.5 bg-[#070709] rounded-xl border border-white/[0.06]">
                    {selectedSeats.map((s) => {
                      const code = `${s.rowLetter}${s.seatNumber}`;
                      return (
                        <div
                          key={s.id}
                          data-testid={`selected-seat-chip-${code}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-600/20 border border-red-500/50 font-mono text-xs text-red-100"
                        >
                          <span className="font-semibold">{code}</span>
                          <span className="text-[10px] text-zinc-400">· ${(s.price ?? 15).toFixed(0)}</span>
                          <button
                            type="button"
                            onClick={() => onToggleSeat(s)}
                            data-testid={`cancel-seat-${code}`}
                            aria-label={`Cancel seat ${code}`}
                            className="inline-flex items-center gap-0.5 text-red-300 hover:text-white cursor-pointer ml-1"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Pricing Breakdown Summary */}
                  <div className="p-3.5 rounded-xl bg-[#070709] border border-white/[0.08] space-y-1.5 text-xs">
                    <div className="flex justify-between text-zinc-400">
                      <span>Selected Tickets</span>
                      <span className="font-mono text-white">{selectedSeats.length}</span>
                    </div>
                    <div className="flex justify-between text-zinc-400">
                      <span>Total Ticket Price</span>
                      <span className="font-mono text-white">${totalPrice.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-zinc-400">
                      <span>Auditorium Access</span>
                      <span className="font-mono text-emerald-400">Confirmed Available</span>
                    </div>
                    <div className="flex justify-between text-sm font-semibold text-white pt-2 border-t border-white/[0.08]">
                      <span>Total</span>
                      <span className="font-mono text-red-400">${totalPrice.toFixed(2)}</span>
                    </div>
                  </div>

                </div>
              ) : (
                <div className="py-6 text-center text-zinc-500">
                  <Armchair className="w-9 h-9 mx-auto mb-2.5 opacity-30" />
                  <p className="text-xs text-zinc-400 font-medium">
                    No confirmed seats yet. Click any seat on the map or use Auto-Pick to add a group.
                  </p>
                </div>
              )}

              {/* Inspected Seat Metrics & Quality Grade (shown for hovered, confirmed, or 3D previewed seat) */}
              {primarySeat && primaryMetrics && primaryScore && (
                <div
                  data-testid="planner-inspected-seat-card"
                  className="p-3.5 rounded-xl bg-[#070709] border border-white/[0.08] space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 font-semibold text-white">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="truncate">{primarySeat.name}</span>
                      {previewSeat?.id === primarySeat.id && !selectedSeats.some((s) => s.id === primarySeat.id) && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 font-mono text-amber-300 shrink-0">
                          PREVIEW
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/40 font-mono text-emerald-300 font-bold">
                        Grade {primaryScore.grade} ({primaryScore.compositeScore}/100)
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 uppercase font-mono text-zinc-300">
                        {primarySeat.tier}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 font-mono text-[10px] pt-1">
                    <div>
                      <span className="text-zinc-500 block">Distance</span>
                      <span className="text-white font-semibold">{primaryMetrics.distanceMeters} m</span>
                    </div>
                    <div>
                      <span className="text-zinc-500 block">Screen FOV</span>
                      <span className="text-white font-semibold">{primaryMetrics.horizontalFovSpanDeg}°</span>
                    </div>
                    <div>
                      <span className="text-zinc-500 block">Gaze Elevation</span>
                      <span className="text-white font-semibold">
                        {primaryMetrics.verticalAngleDeg > 0 ? '+' : ''}
                        {primaryMetrics.verticalAngleDeg}°
                      </span>
                    </div>
                  </div>

                  <p className="text-[10px] text-zinc-400 pt-1 border-t border-white/[0.06]">
                    {primaryMetrics.screenVisibility}
                  </p>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            {primarySeat && (
              <div className="pt-4 mt-4 border-t border-white/[0.08] space-y-2">
                <button
                  type="button"
                  data-testid="experience-seat-3d-btn"
                  onClick={() => onExperienceSeat(primarySeat)}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-sm font-semibold text-white shadow-lg shadow-red-600/25 transition-all cursor-pointer"
                >
                  <Compass className="w-4 h-4" />
                  <span>Preview {primarySeat.rowLetter}{primarySeat.seatNumber} in 3D</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  {onWalkToSeat && (
                    <button
                      type="button"
                      onClick={() => onWalkToSeat(primarySeat)}
                      className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#14151D] hover:bg-zinc-800 border border-white/[0.1] text-xs font-medium text-zinc-200 transition-all cursor-pointer"
                    >
                      <Footprints className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Walk to Row</span>
                    </button>
                  )}

                  {onAddToCompare && (
                    <button
                      type="button"
                      onClick={() => onAddToCompare(primarySeat)}
                      className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#14151D] hover:bg-zinc-800 border border-white/[0.1] text-xs font-medium text-zinc-200 transition-all cursor-pointer"
                    >
                      <GitCompare className="w-3.5 h-3.5 text-red-400" />
                      <span>Compare</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
