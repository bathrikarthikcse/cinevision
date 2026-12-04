import { useMemo, useState } from 'react';
import { Eye, GitCompare, Ruler, X } from 'lucide-react';
import { computeSeatViewingMetrics, type AuditoriumAnchors } from '../../cinema/seatSystem';
import type { ModelInspectionReport, SeatTarget } from '../../cinema/types';

interface SeatComparisonPanelProps {
  anchors: AuditoriumAnchors;
  report: ModelInspectionReport;
  selectedSeat: SeatTarget | null;
  plannedSeats: SeatTarget[];
  showViewingCone: boolean;
  onToggleViewingCone: () => void;
  onSelectSeat: (seat: SeatTarget) => void;
  onClose: () => void;
}

const PRESET_IDS = ['seat-A-8', 'seat-E-8', 'seat-J-8', 'seat-E-2', 'seat-E-14'];

export function SeatComparisonPanel({
  anchors,
  report,
  selectedSeat,
  plannedSeats,
  showViewingCone,
  onToggleViewingCone,
  onSelectSeat,
  onClose,
}: SeatComparisonPanelProps) {
  const [customId, setCustomId] = useState<string>('seat-C-8');
  const floorMinY = report.bounds.min[1];

  const seatMap = useMemo(() => {
    const map = new Map<string, SeatTarget>();
    anchors.seats.forEach((s) => map.set(s.id, s));
    return map;
  }, [anchors.seats]);

  const comparisonSeats = useMemo(() => {
    const orderedIds: string[] = [];
    if (selectedSeat) orderedIds.push(selectedSeat.id);
    plannedSeats.forEach((s) => {
      if (!orderedIds.includes(s.id)) orderedIds.push(s.id);
    });
    PRESET_IDS.forEach((id) => {
      if (!orderedIds.includes(id)) orderedIds.push(id);
    });
    if (customId && !orderedIds.includes(customId)) {
      orderedIds.push(customId);
    }

    return orderedIds
      .map((id) => seatMap.get(id))
      .filter((s): s is SeatTarget => Boolean(s));
  }, [selectedSeat, plannedSeats, seatMap, customId]);

  const activeMetrics = useMemo(() => {
    const target = selectedSeat ?? seatMap.get('seat-E-8') ?? anchors.seats[0] ?? null;
    if (!target) return null;
    return computeSeatViewingMetrics(target, anchors.screenInfo, floorMinY);
  }, [selectedSeat, seatMap, anchors.seats, anchors.screenInfo, floorMinY]);

  return (
    <section
      aria-label="Seat viewing angle comparison"
      data-testid="seat-comparison-panel"
      className="flex flex-col h-full text-xs text-zinc-200"
    >
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/[0.08]">
        <div>
          <h2 className="font-display text-sm font-semibold text-white flex items-center gap-2">
            <GitCompare className="w-4 h-4 text-red-500" />
            <span>Seat & Viewing Comparison</span>
          </h2>
          <p className="text-[11px] text-zinc-400">
            Compare viewing distances, sightline angles and FOV spans across all rows
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 hover:text-white cursor-pointer"
          aria-label="Close seat comparison"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Active Seat Metrics Summary */}
      {activeMetrics && (
        <div className="mb-3 p-3 rounded-xl bg-[#070709] border border-white/[0.08]">
          <div className="flex items-center justify-between mb-2">
            <span className="font-semibold text-white">{activeMetrics.seatName}</span>
            <span className="px-2 py-0.5 rounded bg-red-600/20 border border-red-500/40 font-mono text-[10px] text-red-200 uppercase">
              {activeMetrics.tier} · {activeMetrics.lateralZone}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
            <div>
              <span className="text-zinc-500 block text-[10px]">Distance</span>
              <span className="text-white font-semibold">{activeMetrics.distanceMeters} m</span>
            </div>
            <div>
              <span className="text-zinc-500 block text-[10px]">Screen FOV</span>
              <span className="text-white font-semibold">{activeMetrics.horizontalFovSpanDeg}°</span>
            </div>
            <div>
              <span className="text-zinc-500 block text-[10px]">Gaze / Horiz</span>
              <span className="text-white font-semibold">
                {activeMetrics.verticalAngleDeg > 0 ? '+' : ''}
                {activeMetrics.verticalAngleDeg}° / {activeMetrics.horizontalAngleDeg}°
              </span>
            </div>
          </div>
          <p className="text-[11px] text-zinc-400 mt-2">{activeMetrics.screenVisibility}</p>
        </div>
      )}

      {/* Sightline Cone Overlay + Custom Seat Picker */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <button
          type="button"
          onClick={onToggleViewingCone}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
            showViewingCone
              ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
              : 'bg-[#14151D] border-white/[0.08] text-zinc-300 hover:text-white'
          }`}
        >
          <Ruler className="w-3.5 h-3.5" />
          <span>{showViewingCone ? 'Hide 3D Sightlines' : 'Show 3D Sightlines'}</span>
        </button>

        <select
          aria-label="Inspect any seat"
          value={customId}
          onChange={(e) => {
            const id = e.target.value;
            setCustomId(id);
            const found = seatMap.get(id);
            if (found) onSelectSeat(found);
          }}
          className="px-2 py-1.5 rounded-lg bg-[#14151D] border border-white/[0.1] text-[11px] font-mono text-zinc-200 cursor-pointer"
        >
          {anchors.seats.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {/* Side-by-side Seat Cards */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-1">
        {comparisonSeats.map((seat) => {
          const metrics = computeSeatViewingMetrics(seat, anchors.screenInfo, floorMinY);
          const isCurrent = selectedSeat?.id === seat.id;
          const isSweet = seat.id === 'seat-E-8';

          return (
            <div
              key={seat.id}
              className={`p-3 rounded-xl border transition-colors ${
                isCurrent
                  ? 'bg-red-600/15 border-red-500/60'
                  : 'bg-[#14151D] border-white/[0.07] hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white">{seat.name}</span>
                  {isSweet && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-600/20 border border-emerald-500/40 text-[9px] font-mono text-emerald-300">
                      SWEET SPOT
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onSelectSeat(seat)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                    isCurrent
                      ? 'bg-red-600 text-white'
                      : 'bg-zinc-800 hover:bg-red-600 text-zinc-200 hover:text-white'
                  }`}
                >
                  <Eye className="w-3 h-3" />
                  <span>{isCurrent ? 'Seated' : 'Sit Here'}</span>
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5 text-[10px] font-mono text-zinc-400">
                <div>
                  <span className="block text-zinc-500">Dist</span>
                  <span className="text-zinc-200">{metrics.distanceMeters}m</span>
                </div>
                <div>
                  <span className="block text-zinc-500">FOV</span>
                  <span className="text-zinc-200">{metrics.horizontalFovSpanDeg}°</span>
                </div>
                <div>
                  <span className="block text-zinc-500">V-Gaze</span>
                  <span className="text-zinc-200">
                    {metrics.verticalAngleDeg > 0 ? '+' : ''}
                    {metrics.verticalAngleDeg}°
                  </span>
                </div>
                <div>
                  <span className="block text-zinc-500">Eye Y</span>
                  <span className="text-zinc-200">{metrics.eyeHeightMeters}m</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
