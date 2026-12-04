import { useMemo, useState } from 'react';
import {
  Accessibility,
  Check,
  Compass,
  Crown,
  Eye,
  GitCompare,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  calculateSeatScore,
  generateSeatInsights,
} from '../../cinema/seatIntelligence';
import { computeSeatViewingMetrics, type AuditoriumAnchors } from '../../cinema/seatSystem';
import type { SeatTarget } from '../../cinema/types';

interface SeatComparisonStudioProps {
  anchors: AuditoriumAnchors | null;
  selectedSeats: SeatTarget[];
  comparisonSeats: SeatTarget[];
  onToggleSeat: (seat: SeatTarget) => void;
  onRemoveFromCompare: (seatId: string) => void;
  onAddSeatToCompare: (seat: SeatTarget) => void;
  onSetComparisonSeats?: (seats: SeatTarget[]) => void;
  onClearCompare: () => void;
  onExperienceSeat: (seat: SeatTarget) => void;
  onOpenPlanner: () => void;
}

export function SeatComparisonStudio({
  anchors,
  selectedSeats,
  comparisonSeats,
  onToggleSeat,
  onRemoveFromCompare,
  onAddSeatToCompare,
  onSetComparisonSeats,
  onClearCompare,
  onExperienceSeat,
  onOpenPlanner,
}: SeatComparisonStudioProps) {
  const [dropdownSeatId, setDropdownSeatId] = useState<string>('');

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
      return anchors.seats;
    }
    const generated: SeatTarget[] = [];
    const rows = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
    rows.forEach((row, rIdx) => {
      const y = 0.5 + rIdx * 0.45;
      const z = -1.5 + rIdx * 0.95;
      const tier = ['I', 'J'].includes(row) ? 'vip' : ['E', 'F', 'G', 'H'].includes(row) ? 'prime' : 'standard';

      for (let s = 1; s <= 15; s++) {
        const x = (s - 8) * 0.55;
        const isAccessible = row === 'A' && (s <= 2 || s >= 14);
        const isAisleSeat = s === 1 || s === 15;
        generated.push({
          id: `seat-${row}-${s}`,
          name: `Row ${row} · Seat ${s}`,
          rowLetter: row,
          rowNumber: rIdx + 1,
          seatNumber: s,
          meshUuid: '',
          seatCenter: [x, y, z],
          eyePosition: [x, y + 0.65, z + 0.2],
          lookTarget: [0, 4.3, -10.2],
          bounds: {
            min: [x - 0.25, y, z - 0.25],
            max: [x + 0.25, y + 0.8, z + 0.25],
          },
          tier,
          category: isAccessible ? 'accessible' : tier,
          price: isAccessible ? 15.0 : tier === 'vip' ? 22.0 : tier === 'prime' ? 18.5 : 15.0,
          isOccupied: false,
          isAisleSeat,
          isAccessible,
          legroomRating: isAccessible ? 5 : tier === 'vip' ? 5 : 4,
        });
      }
    });
    return generated;
  }, [anchors]);

  const seatMap = useMemo(() => {
    const map = new Map<string, SeatTarget>();
    allSeats.forEach((s) => map.set(s.id, s));
    return map;
  }, [allSeats]);

  // If comparison list is empty, default to standard presets: Sweet Spot (E-8), Front (B-8), Rear VIP (J-8), Aisle (E-1)
  const activeComparisonSeats = useMemo(() => {
    if (comparisonSeats.length > 0) {
      return comparisonSeats;
    }
    const defaultIds = ['seat-E-8', 'seat-B-8', 'seat-J-8', 'seat-E-1'];
    return defaultIds.map((id) => seatMap.get(id)).filter((s): s is SeatTarget => Boolean(s));
  }, [comparisonSeats, seatMap]);

  // Load preset comparison combinations
  const handleLoadPreset = (preset: 'sweet_vs_extreme' | 'center_vs_aisle' | 'vip_vs_standard') => {
    onClearCompare();
    let ids: string[] = [];
    if (preset === 'sweet_vs_extreme') {
      ids = ['seat-E-8', 'seat-A-8', 'seat-J-8'];
    } else if (preset === 'center_vs_aisle') {
      ids = ['seat-E-8', 'seat-E-1', 'seat-E-15'];
    } else {
      ids = ['seat-J-8', 'seat-F-8', 'seat-C-8'];
    }
    ids.forEach((id) => {
      const seat = seatMap.get(id);
      if (seat) onAddSeatToCompare(seat);
    });
  };

  return (
    <div
      data-testid="seat-comparison-studio"
      className="relative w-full h-full bg-[#070709] text-white p-4 sm:p-6 overflow-y-auto"
    >
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header & Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-600/15 border border-red-500/30 text-xs font-semibold text-red-300">
                <GitCompare className="w-3.5 h-3.5 text-red-400" />
                <span>Sightline & Viewing Metrics Matrix</span>
              </span>
              <span className="text-xs text-zinc-500 font-mono">
                Comparing {activeComparisonSeats.length} Seats
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Side-by-Side Seat Comparison
            </h1>
            <p className="text-sm text-zinc-400 mt-1 max-w-2xl">
              Evaluate differences in distance, field-of-view immersion, neck tilt elevation, and optical axis alignment before finalizing your booking.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Add Custom Seat Dropdown */}
            <div className="flex items-center gap-1 bg-[#14151D] p-1 rounded-xl border border-white/[0.1]">
              <select
                aria-label="Add seat to comparison"
                value={dropdownSeatId}
                onChange={(e) => {
                  const id = e.target.value;
                  setDropdownSeatId('');
                  const seat = seatMap.get(id);
                  if (!seat) return;
                  if (comparisonSeats.length === 0 && onSetComparisonSeats) {
                    const next = activeComparisonSeats.some((s) => s.id === seat.id)
                      ? activeComparisonSeats
                      : [...activeComparisonSeats, seat];
                    onSetComparisonSeats(next);
                  } else {
                    onAddSeatToCompare(seat);
                  }
                }}
                className="px-2.5 py-1.5 rounded-lg bg-transparent text-xs font-mono text-zinc-300 cursor-pointer focus:outline-none"
              >
                <option value="" disabled className="bg-[#14151D] text-zinc-400">
                  + Add Seat...
                </option>
                {allSeats.map((s) => (
                  <option key={s.id} value={s.id} className="bg-[#14151D] text-white">
                    {s.name} ({s.tier?.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>

            {/* Clear All Comparison */}
            {comparisonSeats.length > 0 && (
              <button
                type="button"
                onClick={onClearCompare}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-950/30 hover:bg-red-900/50 border border-red-500/30 text-xs font-medium text-red-300 hover:text-white cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Quick Comparison Presets Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <span className="text-zinc-500 font-medium">Quick Presets:</span>
          <button
            type="button"
            onClick={() => handleLoadPreset('sweet_vs_extreme')}
            className="px-3 py-1.5 rounded-lg bg-[#14151D] hover:bg-zinc-800 border border-white/[0.08] text-zinc-300 hover:text-white cursor-pointer transition-colors"
          >
            Sweet Spot vs Front vs Rear
          </button>
          <button
            type="button"
            onClick={() => handleLoadPreset('center_vs_aisle')}
            className="px-3 py-1.5 rounded-lg bg-[#14151D] hover:bg-zinc-800 border border-white/[0.08] text-zinc-300 hover:text-white cursor-pointer transition-colors"
          >
            Center vs Left/Right Aisles
          </button>
          <button
            type="button"
            onClick={() => handleLoadPreset('vip_vs_standard')}
            className="px-3 py-1.5 rounded-lg bg-[#14151D] hover:bg-zinc-800 border border-white/[0.08] text-zinc-300 hover:text-white cursor-pointer transition-colors"
          >
            VIP Recliners vs Prime vs Standard
          </button>
        </div>

        {/* Comparison Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {activeComparisonSeats.map((seat) => {
            const metrics = computeSeatViewingMetrics(seat, screenInfo, 0.15);
            const score = calculateSeatScore(seat, screenInfo);
            const insights = generateSeatInsights(seat, metrics, score);
            const isSelected = selectedSeats.some((s) => s.id === seat.id);
            const isSweet = seat.id === 'seat-E-8';

            return (
              <div
                key={seat.id}
                data-testid={`compare-card-${seat.rowLetter}${seat.seatNumber}`}
                className={`p-5 rounded-2xl bg-[#0E0F14] border flex flex-col justify-between space-y-4 shadow-2xl relative transition-all ${
                  isSelected ? 'border-red-500 ring-1 ring-red-500/50' : 'border-white/[0.08]'
                }`}
              >
                {/* Remove Seat X Button */}
                {activeComparisonSeats.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (comparisonSeats.length === 0 && onSetComparisonSeats) {
                        onSetComparisonSeats(activeComparisonSeats.filter((s) => s.id !== seat.id));
                      } else {
                        onRemoveFromCompare(seat.id);
                      }
                    }}
                    aria-label={`Remove ${seat.name} from comparison`}
                    className="absolute top-3.5 right-3.5 p-1 rounded-lg text-zinc-500 hover:text-white hover:bg-zinc-800 cursor-pointer transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}

                <div className="space-y-4">
                  {/* Seat Title and Badges */}
                  <div>
                    <div className="flex items-center gap-2 mb-1.5">
                      <h3 className="font-display text-base font-bold text-white">{seat.name}</h3>
                      {isSweet && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-[9px] font-mono text-amber-300 font-bold">
                          SWEET SPOT
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded bg-white/[0.06] text-[10px] font-mono text-zinc-300 uppercase">
                        {seat.tier} Tier
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/40 text-[10px] font-mono text-emerald-300 font-bold">
                        Grade {score.grade} ({score.compositeScore}/100)
                      </span>
                      <span className="text-xs font-mono text-zinc-400 ml-auto">
                        ${(seat.price ?? 15).toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Quantitative Metrics Matrix */}
                  <div className="space-y-2 p-3 rounded-xl bg-[#070709] border border-white/[0.06] text-xs font-mono">
                    <div className="flex justify-between items-center text-zinc-400">
                      <span>Screen Distance</span>
                      <span className="text-white font-semibold">{metrics.distanceMeters} m</span>
                    </div>
                    <div className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-red-500 h-full rounded-full"
                        style={{ width: `${Math.min(100, (metrics.distanceMeters / 22) * 100)}%` }}
                      />
                    </div>

                    <div className="flex justify-between items-center text-zinc-400 pt-1">
                      <span>Field of View</span>
                      <span className="text-white font-semibold">{metrics.horizontalFovSpanDeg}°</span>
                    </div>
                    <div className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-amber-500 h-full rounded-full"
                        style={{ width: `${Math.min(100, (metrics.horizontalFovSpanDeg / 60) * 100)}%` }}
                      />
                    </div>

                    <div className="flex justify-between items-center text-zinc-400 pt-1">
                      <span>Gaze Elevation</span>
                      <span className="text-white font-semibold">
                        {metrics.verticalAngleDeg > 0 ? '+' : ''}
                        {metrics.verticalAngleDeg}°
                      </span>
                    </div>

                    <div className="flex justify-between items-center text-zinc-400 pt-1">
                      <span>Axis Offset</span>
                      <span className="text-white font-semibold">{metrics.horizontalAngleDeg}°</span>
                    </div>
                  </div>

                  {/* Advantages & Trade-offs */}
                  <div className="space-y-2 text-xs">
                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider block">
                      Architectural Evaluation
                    </span>
                    {insights.advantages.slice(0, 2).map((adv, idx) => (
                      <div key={idx} className="flex items-start gap-1.5 text-emerald-400 text-[11px]">
                        <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span className="text-zinc-300 leading-tight">{adv}</span>
                      </div>
                    ))}
                    {insights.limitations.slice(0, 1).map((lim, idx) => (
                      <div key={idx} className="flex items-start gap-1.5 text-amber-400 text-[11px]">
                        <span className="w-3.5 text-center shrink-0 leading-none">·</span>
                        <span className="text-zinc-400 leading-tight">{lim}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Card Actions */}
                <div className="pt-3 border-t border-white/[0.08] space-y-2">
                  <button
                    type="button"
                    onClick={() => onToggleSeat(seat)}
                    className={`w-full py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
                      isSelected
                        ? 'bg-red-600 text-white shadow-md'
                        : 'bg-white/[0.08] hover:bg-red-600 hover:text-white text-zinc-200'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{isSelected ? 'Seat Selected' : 'Select This Seat'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onExperienceSeat(seat)}
                    className="w-full py-2 px-3 rounded-xl bg-[#14151D] hover:bg-zinc-800 border border-white/[0.1] text-xs font-medium text-zinc-200 hover:text-white cursor-pointer transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5 text-red-400" />
                    <span>Sit in {seat.rowLetter}{seat.seatNumber} (3D)</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
