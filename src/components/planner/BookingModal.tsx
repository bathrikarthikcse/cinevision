import { useEffect, useState } from 'react';
import {
  Armchair,
  Check,
  Compass,
  CreditCard,
  Download,
  Footprints,
  QrCode,
  ShieldCheck,
  Ticket,
  X,
} from 'lucide-react';
import type { SeatTarget } from '../../cinema/types';

interface BookingModalProps {
  isOpen: boolean;
  selectedSeats: SeatTarget[];
  totalPrice: number;
  onClose: () => void;
  onExperienceSeat: (seat: SeatTarget) => void;
  onWalkToSeat: (seat: SeatTarget) => void;
  onClearSeats: () => void;
}

export function BookingModal({
  isOpen,
  selectedSeats,
  totalPrice,
  onClose,
  onExperienceSeat,
  onWalkToSeat,
  onClearSeats,
}: BookingModalProps) {
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [bookingCode, setBookingCode] = useState<string>('CV-8942');

  useEffect(() => {
    if (isOpen) {
      setIsConfirmed(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleConfirm = () => {
    setBookingCode(`CV-${Math.floor(1000 + Math.random() * 9000)}`);
    setIsConfirmed(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-lg bg-[#0E0F14] border border-white/[0.12] rounded-2xl shadow-2xl p-6 text-white space-y-5">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close booking modal"
          className="absolute top-4 right-4 p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {isConfirmed ? (
          /* Booking Confirmation State */
          <div className="text-center space-y-4 py-2">
            <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Check className="w-8 h-8" />
            </div>

            <div>
              <span className="text-xs font-mono text-emerald-400 uppercase tracking-widest font-semibold">
                Reservation Confirmed
              </span>
              <h2 id="booking-modal-title" className="font-display text-2xl font-bold text-white mt-1">
                Your Digital Cinema Pass
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                Booking reference: <span className="font-mono text-white font-semibold">{bookingCode}</span> · Auditorium 1
              </p>
            </div>

            {/* Ticket Card with Simulated QR */}
            <div className="p-4 rounded-xl bg-[#070709] border border-white/[0.08] flex items-center justify-between text-left">
              <div className="space-y-1">
                <span className="text-[10px] font-mono text-zinc-500 uppercase">Selected Seats</span>
                <div className="flex flex-wrap gap-1">
                  {selectedSeats.map((s) => (
                    <span
                      key={s.id}
                      className="px-2 py-0.5 rounded bg-red-600/20 border border-red-500/40 font-mono text-xs text-red-200 font-semibold"
                    >
                      {s.rowLetter}{s.seatNumber}
                    </span>
                  ))}
                </div>
                <div className="text-xs text-zinc-400 pt-1">
                  <span>Total Paid: </span>
                  <span className="font-mono text-white font-semibold">${totalPrice.toFixed(2)}</span>
                </div>
              </div>

              <div className="w-20 h-20 bg-white rounded-lg p-1.5 flex flex-col items-center justify-center shrink-0">
                <QrCode className="w-14 h-14 text-black" />
                <span className="text-[8px] font-mono text-black font-bold uppercase">{bookingCode}</span>
              </div>
            </div>

            {/* Post-booking Actions */}
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (selectedSeats[0]) onExperienceSeat(selectedSeats[0]);
                }}
                className="py-2.5 px-3 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white shadow-lg cursor-pointer transition-colors flex items-center justify-center gap-1.5"
              >
                <Compass className="w-4 h-4" />
                <span>View from Seat in 3D</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (selectedSeats[0]) onWalkToSeat(selectedSeats[0]);
                }}
                className="py-2.5 px-3 rounded-xl bg-[#14151D] hover:bg-zinc-800 border border-white/[0.1] text-xs font-medium text-zinc-200 hover:text-white cursor-pointer transition-colors flex items-center justify-center gap-1.5"
              >
                <Footprints className="w-4 h-4 text-emerald-400" />
                <span>Walk to Seats</span>
              </button>
            </div>
          </div>
        ) : (
          /* Order Summary State */
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-600/15 border border-red-500/30 flex items-center justify-center text-red-400">
                <Ticket className="w-5 h-5" />
              </div>
              <div>
                <h2 id="booking-modal-title" className="font-display text-lg font-bold text-white">
                  Reservation Checkout
                </h2>
                <p className="text-xs text-zinc-400">
                  Auditorium 1 · 14m × 6m Curved Screen
                </p>
              </div>
            </div>

            {selectedSeats.length > 0 ? (
              <div className="space-y-3">
                {/* Seat list */}
                <div className="max-h-[160px] overflow-y-auto space-y-2 p-2 rounded-xl bg-[#070709] border border-white/[0.06]">
                  {selectedSeats.map((seat) => (
                    <div
                      key={seat.id}
                      className="flex items-center justify-between p-2 rounded-lg bg-[#14151D] text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <Armchair className="w-4 h-4 text-red-500" />
                        <div>
                          <span className="font-semibold text-white">{seat.name}</span>
                          <span className="block text-[10px] text-zinc-400 uppercase font-mono">
                            {seat.tier} Tier {seat.isAccessible ? '· Accessible Bay' : ''}
                          </span>
                        </div>
                      </div>
                      <span className="font-mono text-zinc-200">${(seat.price ?? 15).toFixed(2)}</span>
                    </div>
                  ))}
                </div>

                {/* Price Breakdown */}
                <div className="p-3 rounded-xl bg-[#070709] border border-white/[0.06] text-xs space-y-1.5">
                  <div className="flex justify-between text-zinc-400">
                    <span>Tickets ({selectedSeats.length})</span>
                    <span className="font-mono text-white">${totalPrice.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-zinc-400">
                    <span>Booking & Facility Fee</span>
                    <span className="font-mono text-emerald-400">$0.00 (Waived)</span>
                  </div>
                  <div className="flex justify-between text-sm font-semibold text-white pt-2 border-t border-white/[0.08]">
                    <span>Total Due</span>
                    <span className="font-mono text-red-400 font-bold">${totalPrice.toFixed(2)}</span>
                  </div>
                </div>

                {/* Simulation Notice */}
                <div className="flex items-center gap-2 text-[11px] text-zinc-400 bg-white/[0.03] p-2.5 rounded-lg border border-white/[0.04]">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Interactive demonstration mode. No payment will be charged.</span>
                </div>

                {/* Actions */}
                <div className="pt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleConfirm}
                    className="flex-1 py-3 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-sm font-semibold text-white shadow-lg shadow-red-600/25 cursor-pointer transition-colors flex items-center justify-center gap-2"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>Confirm Reservation</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="py-3 px-4 rounded-xl bg-[#14151D] hover:bg-zinc-800 text-xs font-medium text-zinc-300 hover:text-white cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-zinc-500">
                <Armchair className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="text-xs">No seats selected yet. Please select your seats from the 2D map or recommendations.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
