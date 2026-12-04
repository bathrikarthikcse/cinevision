import { useMemo, useState } from 'react';
import { Accessibility, Armchair, Check, Sparkles, X } from 'lucide-react';
import type { SeatTarget } from '../../cinema/types';

interface QuickSeatPickerPanelProps {
  seats: SeatTarget[];
  previewSeat: SeatTarget | null;
  plannedSeats: SeatTarget[];
  onPreviewSeatFromPicker: (seat: SeatTarget) => void;
  onConfirmSeat?: (seat: SeatTarget) => void;
  onTogglePlannedSeat?: (seat: SeatTarget) => void;
  onClose: () => void;
}

export function QuickSeatPickerPanel({
  seats,
  previewSeat,
  plannedSeats,
  onPreviewSeatFromPicker,
  onConfirmSeat,
  onTogglePlannedSeat,
  onClose,
}: QuickSeatPickerPanelProps) {
  const [filter, setFilter] = useState<'all' | 'prime' | 'vip' | 'accessible'>('all');

  const seatMap = useMemo(() => {
    const map = new Map<string, SeatTarget>();
    seats.forEach((s) => map.set(s.id, s));
    return map;
  }, [seats]);

  const seatsByRow = useMemo(() => {
    const map = new Map<string, SeatTarget[]>();
    seats.forEach((seat) => {
      const row = seat.rowLetter || 'A';
      const list = map.get(row) ?? [];
      list.push(seat);
      map.set(row, list);
    });
    map.forEach((rowList) => rowList.sort((a, b) => a.seatNumber - b.seatNumber));
    return map;
  }, [seats]);

  const rowLetters = useMemo(() => Array.from(seatsByRow.keys()).sort(), [seatsByRow]);

  const quickPresets = useMemo(() => {
    const candidates = [
      { id: 'seat-E-8', label: 'Sweet Spot (E8)' },
      { id: 'seat-B-8', label: 'Front Center (B8)' },
      { id: 'seat-J-8', label: 'VIP Rear (J8)' },
      { id: 'seat-A-1', label: 'Accessible (A1)' },
    ];
    return candidates
      .map((item) => ({ ...item, seat: seatMap.get(item.id) }))
      .filter((item): item is { id: string; label: string; seat: SeatTarget } =>
        Boolean(item.seat && !item.seat.isOccupied),
      );
  }, [seatMap]);

  const isPreviewConfirmed = Boolean(
    previewSeat && plannedSeats.some((s) => s.id === previewSeat.id),
  );

  return (
    <section
      aria-label="Quick 3D Seat Picker"
      data-testid="quick-seat-picker-panel"
      className="flex flex-col h-full text-xs text-zinc-200"
    >
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/[0.08]">
        <div>
          <h2 className="font-display text-sm font-semibold text-white flex items-center gap-2">
            <Armchair className="w-4 h-4 text-red-500" />
            <span>Quick Seat Picker</span>
          </h2>
          <p className="text-[11px] text-zinc-400">
            Click any seat below to sit there in 3D immediately
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick seat picker"
          className="p-2 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 1-Click Popular Seats */}
      {quickPresets.length > 0 && (
        <div className="mb-3">
          <span className="text-[10px] font-medium text-zinc-400 block mb-1.5">
            One-click popular spots
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {quickPresets.map(({ id, label, seat }) => {
              const active = previewSeat?.id === seat.id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onPreviewSeatFromPicker(seat)}
                  className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                    active
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-semibold'
                      : 'bg-[#14151D] hover:bg-zinc-800 border-white/[0.08] text-zinc-200'
                  }`}
                >
                  {seat.isAccessible ? (
                    <Accessibility className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  ) : (
                    <Sparkles className="w-3 h-3 text-amber-400 shrink-0" />
                  )}
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Interactive Filter Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#14151D] rounded-lg border border-white/[0.08] mb-3">
        {(['all', 'prime', 'vip', 'accessible'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`flex-1 py-1.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
              filter === tab
                ? 'bg-red-600 text-white font-semibold'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            {tab === 'all'
              ? 'All'
              : tab === 'prime'
              ? 'Prime'
              : tab === 'vip'
              ? 'VIP'
              : 'Accessible'}
          </button>
        ))}
      </div>

      {/* Screen Direction Indicator */}
      <div className="w-full py-1.5 mb-2.5 rounded-t-xl bg-gradient-to-r from-red-950/60 via-red-600/35 to-red-950/60 border border-red-500/35 text-center text-[10px] font-semibold tracking-wider text-red-100 uppercase">
        Screen This Way (Front Rows Closest)
      </div>

      {/* Scrollable 10x15 Accessible Matrix */}
      <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
        {rowLetters.map((rowLetter) => {
          const rowSeats = seatsByRow.get(rowLetter) ?? [];
          const rowTier = ['I', 'J'].includes(rowLetter)
            ? 'vip'
            : ['E', 'F', 'G', 'H'].includes(rowLetter)
            ? 'prime'
            : 'standard';
          const isDimmed =
            filter !== 'all' &&
            (filter === 'accessible' ? rowLetter !== 'A' : rowTier !== filter);

          return (
            <div
              key={rowLetter}
              className={`flex items-center gap-1.5 transition-opacity ${
                isDimmed ? 'opacity-25' : 'opacity-100'
              }`}
            >
              <span className="font-mono text-[11px] font-semibold text-zinc-400 w-4 text-right shrink-0">
                {rowLetter}
              </span>

              <div className="grid grid-cols-15 gap-0.5 flex-1">
                {rowSeats.map((seat) => {
                  const isPreview = previewSeat?.id === seat.id;
                  const isConfirmed = plannedSeats.some((s) => s.id === seat.id);
                  const isOccupied = Boolean(seat.isOccupied);
                  const isAccessible = Boolean(seat.isAccessible);

                  return (
                    <button
                      key={seat.id}
                      type="button"
                      data-testid={`picker-seat-${seat.rowLetter}${seat.seatNumber}`}
                      disabled={isOccupied}
                      aria-pressed={isPreview}
                      aria-label={`${seat.name}, ${seat.tier ?? 'standard'} tier, $${(seat.price ?? 15).toFixed(2)}, ${
                        isOccupied
                          ? 'Occupied'
                          : isConfirmed
                          ? 'Confirmed in cart'
                          : isPreview
                          ? 'Currently previewing'
                          : 'Available'
                      }`}
                      title={
                        isOccupied
                          ? `${seat.name} (Occupied)`
                          : `${seat.name} · $${(seat.price ?? 15).toFixed(2)}`
                      }
                      onClick={() => onPreviewSeatFromPicker(seat)}
                      className={`h-7 rounded text-[10px] font-mono font-semibold flex items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                        isOccupied
                          ? 'bg-[#18181c] text-zinc-600 cursor-not-allowed line-through'
                          : isPreview
                          ? 'bg-amber-500 text-black font-bold ring-2 ring-amber-200 cursor-pointer'
                          : isConfirmed
                          ? 'bg-emerald-600 text-white font-bold cursor-pointer hover:bg-emerald-500'
                          : isAccessible
                          ? 'bg-sky-950/80 border border-sky-500/50 text-sky-200 hover:bg-sky-600 hover:text-white cursor-pointer'
                          : 'bg-[#171822] border border-white/[0.08] text-zinc-200 hover:bg-red-600 hover:text-white cursor-pointer'
                      }`}
                    >
                      {isAccessible ? (
                        <Accessibility className="w-3 h-3" />
                      ) : (
                        seat.seatNumber
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend & Quick Confirm Footer */}
      <div className="pt-3 mt-3 border-t border-white/[0.08] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-zinc-400">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-amber-500 inline-block" /> Previewing
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-emerald-600 inline-block" /> Confirmed
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-sky-900 border border-sky-500 inline-block" /> Accessible
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-[#18181c] inline-block" /> Taken
          </span>
        </div>

        {previewSeat && (
          <button
            type="button"
            data-testid="picker-confirm-preview-btn"
            onClick={() => {
              if (isPreviewConfirmed) {
                onTogglePlannedSeat?.(previewSeat);
              } else {
                onConfirmSeat?.(previewSeat);
              }
            }}
            className={`w-full py-2.5 px-3 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
              isPreviewConfirmed
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-red-600 hover:bg-red-500 text-white'
            }`}
          >
            <Check className="w-4 h-4" />
            <span>
              {isPreviewConfirmed
                ? `${previewSeat.rowLetter}${previewSeat.seatNumber} Confirmed (Click to Remove)`
                : `Confirm ${previewSeat.name} ($${(previewSeat.price ?? 15).toFixed(2)})`}
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
