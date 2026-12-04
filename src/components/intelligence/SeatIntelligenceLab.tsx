import { useMemo, useState } from 'react';
import {
  Accessibility,
  ArrowRight,
  Check,
  Compass,
  Crown,
  Eye,
  GitCompare,
  Layers,
  Maximize2,
  Minimize2,
  Sliders,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  DEFAULT_USER_PREFERENCES,
  findContiguousGroups,
  getSeatRecommendations,
} from '../../cinema/seatIntelligence';
import type { AuditoriumAnchors } from '../../cinema/seatSystem';
import type {
  ContiguousSeatGroup,
  RecommendationObjective,
  ScreenInfo,
  SeatRecommendation,
  SeatTarget,
  UserSeatPreferences,
} from '../../cinema/types';

interface SeatIntelligenceLabProps {
  anchors: AuditoriumAnchors | null;
  selectedSeats: SeatTarget[];
  onToggleSeat: (seat: SeatTarget) => void;
  onSelectGroup: (seats: SeatTarget[]) => void;
  onExperienceSeat: (seat: SeatTarget) => void;
  onAddToCompare: (seat: SeatTarget) => void;
  onOpen2DMap: () => void;
}

const OBJECTIVE_TABS: Array<{
  id: RecommendationObjective;
  label: string;
  shortDesc: string;
  icon: typeof Sparkles;
}> = [
  { id: 'best_overall', label: 'Best Overall', shortDesc: 'THX Reference Sweet Spot', icon: Sparkles },
  { id: 'best_center', label: 'Optical Center', shortDesc: 'Zero Lateral Skew', icon: Layers },
  { id: 'best_distance', label: 'Sweet Distance', shortDesc: '13.5m Optimal Throw', icon: Minimize2 },
  { id: 'best_front', label: 'Front Immersion', shortDesc: 'Expansive 48°+ Field of View', icon: Maximize2 },
  { id: 'best_rear', label: 'Rear Overview', shortDesc: 'Elevated Sightlines & Flat Gaze', icon: Crown },
  { id: 'best_aisle', label: 'Aisle Access', shortDesc: 'Effortless Entry & Exit', icon: ArrowRight },
  { id: 'best_accessible', label: 'Accessible Bays', shortDesc: 'Step-Free Wheelchair Slots', icon: Accessibility },
  { id: 'best_group', label: 'Contiguous Group', shortDesc: 'Adjacent Seating for Parties', icon: Users },
];

export function SeatIntelligenceLab({
  anchors,
  selectedSeats,
  onToggleSeat,
  onSelectGroup,
  onExperienceSeat,
  onAddToCompare,
  onOpen2DMap,
}: SeatIntelligenceLabProps) {
  const [activeObjective, setActiveObjective] = useState<RecommendationObjective>('best_overall');
  const [preferences, setPreferences] = useState<UserSeatPreferences>(DEFAULT_USER_PREFERENCES);
  const [showTuner, setShowTuner] = useState(false);

  // Fallback screen geometry if asset is still loading
  const screenInfo: ScreenInfo = useMemo(() => {
    return (
      anchors?.screenInfo ?? {
        meshName: 'Curved Screen',
        center: [0, 4.3, -10.2],
        width: 14,
        height: 6,
        aspectRatio: 14 / 6,
        bounds: {
          min: [-7, 1.3, -10.63],
          max: [7, 7.3, -9.8],
        },
      }
    );
  }, [anchors]);

  // Deterministic 150-seat layout fallback if GLB is loading
  const seats: SeatTarget[] = useMemo(() => {
    if (anchors && anchors.seats.length > 0) {
      return anchors.seats;
    }
    const generated: SeatTarget[] = [];
    const rows = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
    const OCCUPIED_SET = new Set([
      'C-7', 'C-8', 'D-6', 'D-7', 'D-8',
      'E-5', 'E-6', 'E-10', 'E-11',
      'F-8', 'F-9', 'G-7', 'G-8',
      'H-7', 'H-8', 'I-6', 'I-7'
    ]);

    rows.forEach((row, rIdx) => {
      const y = 0.5 + rIdx * 0.45;
      const z = -1.5 + rIdx * 0.95;
      const tier: 'vip' | 'prime' | 'standard' =
        ['I', 'J'].includes(row) ? 'vip' : ['E', 'F', 'G', 'H'].includes(row) ? 'prime' : 'standard';

      for (let s = 1; s <= 15; s++) {
        const x = (s - 8) * 0.6;
        const isOccupied = OCCUPIED_SET.has(`${row}-${s}`);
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
          isOccupied,
          isAisleSeat,
          isAccessible,
          legroomRating: isAccessible ? 5 : tier === 'vip' ? 5 : 4,
        });
      }
    });
    return generated;
  }, [anchors]);

  // Ranked individual recommendations
  const recommendations: SeatRecommendation[] = useMemo(() => {
    return getSeatRecommendations(seats, screenInfo, activeObjective, preferences, 8);
  }, [seats, screenInfo, activeObjective, preferences]);

  // Contiguous group recommendations
  const groupRecommendations: ContiguousSeatGroup[] = useMemo(() => {
    return findContiguousGroups(seats, screenInfo, preferences.groupSize, 6);
  }, [seats, screenInfo, preferences.groupSize]);

  return (
    <div
      data-testid="seat-intelligence-lab"
      className="relative w-full h-full bg-[#070709] text-white p-4 sm:p-6 overflow-y-auto"
    >
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header Banner */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-600/15 border border-red-500/30 text-xs font-semibold text-red-300">
                <Sparkles className="w-3.5 h-3.5 text-red-400" />
                <span>Auditorium Intelligence Engine</span>
              </span>
              <span className="text-xs text-zinc-500 font-mono">150 Seats · THX / SMPTE Standards</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Seat Intelligence & Recommendations
            </h1>
            <p className="text-sm text-zinc-400 mt-1 max-w-2xl">
              Don't guess where to sit. Our multi-objective recommendation engine computes sub-millimeter sightline metrics, optical alignment, and comfort scores for every seat in the hall.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowTuner(!showTuner)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                showTuner
                  ? 'bg-red-600 border-red-500 text-white'
                  : 'bg-[#14151D] border-white/[0.1] text-zinc-300 hover:text-white hover:bg-zinc-800'
              }`}
            >
              <Sliders className="w-4 h-4" />
              <span>{showTuner ? 'Close Customizer' : 'Customize Preferences'}</span>
            </button>

            <button
              type="button"
              onClick={onOpen2DMap}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#14151D] hover:bg-zinc-800 border border-white/[0.1] text-xs font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer"
            >
              <span>View 2D Map</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* User Preferences Tuner Drawer */}
        {showTuner && (
          <div className="p-5 rounded-2xl bg-[#0E0F14] border border-white/[0.1] space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
              <span className="font-display text-sm font-semibold text-white flex items-center gap-2">
                <Sliders className="w-4 h-4 text-red-500" />
                <span>Fine-Tune Personalized Weighting</span>
              </span>
              <button
                type="button"
                onClick={() => setPreferences(DEFAULT_USER_PREFERENCES)}
                className="text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                Reset Defaults
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              {/* Center Bias Slider */}
              <div className="p-3 rounded-xl bg-[#070709] border border-white/[0.06] space-y-2">
                <div className="flex justify-between text-zinc-300">
                  <span>Center Optical Bias</span>
                  <span className="font-mono text-red-400 font-semibold">
                    {Math.round(preferences.centerWeight * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={preferences.centerWeight}
                  onChange={(e) =>
                    setPreferences((p) => ({ ...p, centerWeight: Number.parseFloat(e.target.value) }))
                  }
                  className="w-full accent-red-600 cursor-pointer"
                />
              </div>

              {/* Distance Preference Buttons */}
              <div className="p-3 rounded-xl bg-[#070709] border border-white/[0.06] space-y-2">
                <span className="text-zinc-300 block">Distance Stance</span>
                <div className="grid grid-cols-3 gap-1">
                  {(['front', 'balanced', 'rear'] as const).map((dist) => (
                    <button
                      key={dist}
                      type="button"
                      onClick={() => setPreferences((p) => ({ ...p, distancePreference: dist }))}
                      className={`py-1 rounded text-[11px] font-medium capitalize cursor-pointer transition-colors ${
                        preferences.distancePreference === dist
                          ? 'bg-red-600 text-white font-semibold'
                          : 'bg-zinc-800 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {dist}
                    </button>
                  ))}
                </div>
              </div>

              {/* Aisle Proximity Bias Slider */}
              <div className="p-3 rounded-xl bg-[#070709] border border-white/[0.06] space-y-2">
                <div className="flex justify-between text-zinc-300">
                  <span>Aisle Access Priority</span>
                  <span className="font-mono text-amber-400 font-semibold">
                    {Math.round(preferences.aisleWeight * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={preferences.aisleWeight}
                  onChange={(e) =>
                    setPreferences((p) => ({ ...p, aisleWeight: Number.parseFloat(e.target.value) }))
                  }
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>

              {/* Group Size & Accessibility */}
              <div className="p-3 rounded-xl bg-[#070709] border border-white/[0.06] space-y-2">
                <div className="flex justify-between text-zinc-300">
                  <span>Party / Group Size</span>
                  <span className="font-mono text-emerald-400 font-semibold">
                    {preferences.groupSize} {preferences.groupSize === 1 ? 'person' : 'people'}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5, 6].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setPreferences((p) => ({ ...p, groupSize: num }))}
                      className={`flex-1 py-1 rounded text-[11px] font-mono font-medium cursor-pointer transition-colors ${
                        preferences.groupSize === num
                          ? 'bg-emerald-600 text-white font-semibold'
                          : 'bg-zinc-800 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 8 Objective Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {OBJECTIVE_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeObjective === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`objective-${tab.id}`}
                onClick={() => setActiveObjective(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-left shrink-0 cursor-pointer transition-all ${
                  isActive
                    ? 'bg-red-600 border-red-500 text-white shadow-lg shadow-red-600/20'
                    : 'bg-[#0E0F14] border-white/[0.08] text-zinc-300 hover:text-white hover:bg-[#14151D]'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    isActive ? 'bg-white/20 text-white' : 'bg-white/[0.06] text-zinc-400'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <span className="block text-xs font-semibold leading-tight">{tab.label}</span>
                  <span
                    className={`block text-[10px] leading-tight ${
                      isActive ? 'text-red-100' : 'text-zinc-500'
                    }`}
                  >
                    {tab.shortDesc}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Mode 1: Contiguous Group Finder Mode */}
        {activeObjective === 'best_group' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 rounded-xl bg-[#0E0F14] border border-white/[0.08]">
              <div className="flex items-center gap-3">
                <Users className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="font-display text-sm font-semibold text-white">
                    Adjacent Seating for {preferences.groupSize} {preferences.groupSize === 1 ? 'Person' : 'People'}
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Showing best contiguous available seat blocks in the same row, ranked by average viewing score.
                  </p>
                </div>
              </div>

              {/* Group Size Selector Quick Toggle */}
              <div className="flex items-center gap-1 bg-[#070709] p-1 rounded-lg border border-white/[0.06]">
                {[2, 3, 4, 5, 6].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setPreferences((p) => ({ ...p, groupSize: sz }))}
                    className={`px-2.5 py-1 rounded text-xs font-mono font-medium cursor-pointer transition-colors ${
                      preferences.groupSize === sz
                        ? 'bg-emerald-600 text-white font-semibold'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {sz} Seats
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {groupRecommendations.map((group, idx) => {
                const isGroupSelected = group.seats.every((s) =>
                  selectedSeats.some((sel) => sel.id === s.id),
                );

                return (
                  <div
                    key={group.id}
                    data-testid={`group-card-${group.rowLetter}`}
                    className="p-5 rounded-2xl bg-[#0E0F14] border border-white/[0.08] hover:border-emerald-500/40 transition-all flex flex-col justify-between space-y-4 shadow-xl"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 font-semibold">
                            Rank #{idx + 1}
                          </span>
                          <span className="font-display text-sm font-bold text-white">
                            Row {group.rowLetter} · Seats {group.startSeat}–{group.endSeat}
                          </span>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-white/[0.08] font-mono text-xs text-emerald-400 font-bold">
                          {group.grade} ({group.averageScore}/100)
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap mb-3">
                        {group.seats.map((seat) => (
                          <span
                            key={seat.id}
                            className="px-2 py-1 rounded-md bg-[#070709] border border-white/[0.06] font-mono text-xs text-zinc-300"
                          >
                            {seat.rowLetter}{seat.seatNumber}
                          </span>
                        ))}
                      </div>

                      <div className="flex items-center justify-between text-xs text-zinc-400 pt-2 border-t border-white/[0.06]">
                        <span>Total ({group.seats.length} Tickets)</span>
                        <span className="font-mono text-white font-semibold">
                          ${group.totalPrice.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.08]">
                      <button
                        type="button"
                        onClick={() => onSelectGroup(group.seats)}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
                          isGroupSelected
                            ? 'bg-emerald-600 text-white'
                            : 'bg-emerald-950/50 hover:bg-emerald-600 border border-emerald-500/40 text-emerald-200 hover:text-white'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{isGroupSelected ? 'Group Selected' : 'Select Group'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onExperienceSeat(group.seats[Math.floor(group.seats.length / 2)])}
                        className="py-2 px-3 rounded-xl bg-[#14151D] hover:bg-zinc-800 border border-white/[0.1] text-xs font-medium text-zinc-200 hover:text-white cursor-pointer transition-colors flex items-center justify-center gap-1.5"
                      >
                        <Compass className="w-3.5 h-3.5 text-red-400" />
                        <span>Preview in 3D</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Mode 2: Multi-Objective Individual Seat Recommendations */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {recommendations.map((rec) => {
              const isSelected = selectedSeats.some((s) => s.id === rec.seat.id);

              return (
                <div
                  key={rec.seat.id}
                  data-testid={`rec-card-${rec.seat.rowLetter}${rec.seat.seatNumber}`}
                  className={`p-4 rounded-2xl bg-[#0E0F14] border transition-all flex flex-col justify-between space-y-3.5 shadow-xl ${
                    isSelected ? 'border-red-500 ring-1 ring-red-500/50' : 'border-white/[0.08] hover:border-white/20'
                  }`}
                >
                  <div>
                    {/* Header: Rank, Seat Name, Grade */}
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-red-600/20 border border-red-500/30 text-red-300 font-semibold">
                          #{rec.rank}
                        </span>
                        <h3 className="font-display text-sm font-bold text-white">
                          {rec.seat.name}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`font-mono text-xs px-2 py-0.5 rounded font-bold ${
                            rec.score.grade === 'A+'
                              ? 'bg-emerald-950/70 border border-emerald-500/50 text-emerald-300'
                              : rec.score.grade === 'A'
                              ? 'bg-blue-950/70 border border-blue-500/50 text-blue-300'
                              : 'bg-zinc-800 text-zinc-300'
                          }`}
                        >
                          {rec.score.grade} ({rec.score.compositeScore})
                        </span>
                      </div>
                    </div>

                    {/* Tier and Attributes */}
                    <div className="flex items-center gap-1.5 mb-3">
                      <span className="px-2 py-0.5 rounded bg-white/[0.06] text-[10px] font-mono text-zinc-300 uppercase">
                        {rec.seat.tier} Tier · ${(rec.seat.price ?? 15).toFixed(0)}
                      </span>
                      {rec.seat.isAisleSeat && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-[10px] font-mono text-amber-300">
                          Aisle
                        </span>
                      )}
                      {rec.seat.isAccessible && (
                        <span className="px-2 py-0.5 rounded bg-sky-500/10 border border-sky-500/20 text-[10px] font-mono text-sky-300">
                          Accessible
                        </span>
                      )}
                    </div>

                    {/* Key Metrics Grid */}
                    <div className="grid grid-cols-3 gap-1.5 p-2 rounded-xl bg-[#070709] border border-white/[0.06] text-[10px] font-mono mb-3">
                      <div>
                        <span className="text-zinc-500 block">Distance</span>
                        <span className="text-white font-semibold">{rec.metrics.distanceMeters}m</span>
                      </div>
                      <div>
                        <span className="text-zinc-500 block">FOV Span</span>
                        <span className="text-white font-semibold">{rec.metrics.horizontalFovSpanDeg}°</span>
                      </div>
                      <div>
                        <span className="text-zinc-500 block">Gaze Tilt</span>
                        <span className="text-white font-semibold">
                          {rec.metrics.verticalAngleDeg > 0 ? '+' : ''}
                          {rec.metrics.verticalAngleDeg}°
                        </span>
                      </div>
                    </div>

                    {/* Architectural Insights */}
                    <div className="space-y-1.5 text-[11px] text-zinc-300">
                      {rec.advantages.slice(0, 2).map((adv, i) => (
                        <div key={i} className="flex items-start gap-1.5 text-emerald-400">
                          <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span className="text-zinc-300 leading-tight">{adv}</span>
                        </div>
                      ))}
                      {rec.limitations.slice(0, 1).map((lim, i) => (
                        <div key={i} className="flex items-start gap-1.5 text-amber-400">
                          <span className="w-3.5 text-center shrink-0 leading-none">·</span>
                          <span className="text-zinc-400 leading-tight">{lim}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Actions Grid */}
                  <div className="space-y-1.5 pt-2 border-t border-white/[0.08]">
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        data-testid={`select-seat-btn-${rec.seat.rowLetter}${rec.seat.seatNumber}`}
                        onClick={() => onToggleSeat(rec.seat)}
                        className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors flex items-center justify-center gap-1 ${
                          isSelected
                            ? 'bg-red-600 text-white shadow-md'
                            : 'bg-white/[0.08] hover:bg-red-600 hover:text-white text-zinc-200'
                        }`}
                      >
                        <Check className="w-3 h-3" />
                        <span>{isSelected ? 'Selected' : 'Select'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onExperienceSeat(rec.seat)}
                        className="py-1.5 px-2.5 rounded-lg bg-[#14151D] hover:bg-zinc-800 border border-white/[0.1] text-xs font-medium text-zinc-200 hover:text-white cursor-pointer transition-colors flex items-center justify-center gap-1"
                      >
                        <Eye className="w-3 h-3 text-red-400" />
                        <span>3D View</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onAddToCompare(rec.seat)}
                      className="w-full py-1 px-2 rounded-lg bg-[#070709] hover:bg-zinc-800 text-[11px] text-zinc-400 hover:text-zinc-200 cursor-pointer transition-colors flex items-center justify-center gap-1"
                    >
                      <GitCompare className="w-3 h-3" />
                      <span>Compare Sightline</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
