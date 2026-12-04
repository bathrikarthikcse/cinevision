import { Armchair, Compass, Film, Footprints, GitCompare, LayoutGrid, Sparkles } from 'lucide-react';
import type { NavigationMode, TheatreDrawerTab } from '../../cinema/types';

export type AppView = 'home' | 'planner' | 'theatre' | 'walkthrough' | 'recommendations' | 'compare';

interface NavbarProps {
  activeView: AppView;
  navigationMode: NavigationMode;
  selectedSeatsCount: number;
  totalPrice: number;
  onSelectAuditorium: () => void;
  onSelect2DPlanner: () => void;
  onSelect3DExperience: () => void;
  onSelectWalkthrough: () => void;
  onSelectRecommendations: () => void;
  onSelectCompare: () => void;
  onOpenSeatCart: () => void;
}

export function Navbar({
  activeView,
  navigationMode,
  selectedSeatsCount,
  totalPrice,
  onSelectAuditorium,
  onSelect2DPlanner,
  onSelect3DExperience,
  onSelectWalkthrough,
  onSelectRecommendations,
  onSelectCompare,
  onOpenSeatCart,
}: NavbarProps) {
  const is3DActive = activeView === 'theatre' && navigationMode !== 'walk';
  const isWalkActive = activeView === 'theatre' && navigationMode === 'walk';

  return (
    <header className="relative shrink-0 z-40 flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 py-2.5 bg-[#0D0E12] border-b border-white/[0.08] shadow-lg">
      {/* Brand Identity */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onSelectAuditorium}
          className="flex items-center gap-2 text-left group cursor-pointer"
        >
          <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center text-white shadow-md group-hover:bg-red-500 transition-colors shrink-0">
            <Film className="w-4 h-4" />
          </div>
          <div className="whitespace-nowrap">
            <span className="font-display text-sm font-bold text-white tracking-wide block leading-none">
              CineVision
            </span>
            <span className="hidden sm:block text-[10px] text-zinc-400 font-mono tracking-wider mt-0.5">
              SEAT INTELLIGENCE
            </span>
          </div>
        </button>
      </div>

      {/* Main 6-Way Commercial Navigation */}
      <nav className="flex-1 min-w-0 flex items-center justify-start lg:justify-center gap-1 sm:gap-1.5 overflow-x-auto py-0.5 scrollbar-none">
        <button
          type="button"
          data-testid="nav-auditorium"
          onClick={onSelectAuditorium}
          className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
            activeView === 'home'
              ? 'bg-red-600 text-white shadow-md font-semibold'
              : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <Film className="w-3.5 h-3.5" />
          <span>Overview</span>
        </button>

        <button
          type="button"
          data-testid="nav-planner"
          onClick={onSelect2DPlanner}
          className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
            activeView === 'planner'
              ? 'bg-red-600 text-white shadow-md font-semibold'
              : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>2D Seats</span>
        </button>

        <button
          type="button"
          data-testid="nav-3d-experience"
          onClick={onSelect3DExperience}
          className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
            is3DActive
              ? 'bg-red-600 text-white shadow-md font-semibold'
              : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          <span>3D Auditorium</span>
        </button>

        <button
          type="button"
          data-testid="nav-walkthrough"
          onClick={onSelectWalkthrough}
          className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
            isWalkActive
              ? 'bg-red-600 text-white shadow-md font-semibold'
              : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <Footprints className="w-3.5 h-3.5" />
          <span>Walkthrough</span>
        </button>

        <button
          type="button"
          data-testid="nav-recommendations"
          onClick={onSelectRecommendations}
          className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
            activeView === 'recommendations'
              ? 'bg-red-600 text-white shadow-md font-semibold'
              : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          <span>Seat Intelligence</span>
        </button>

        <button
          type="button"
          data-testid="nav-compare"
          onClick={onSelectCompare}
          className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
            activeView === 'compare'
              ? 'bg-red-600 text-white shadow-md font-semibold'
              : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <GitCompare className="w-3.5 h-3.5" />
          <span>Compare</span>
        </button>
      </nav>

      {/* Right Cart Pill */}
      <div className="flex items-center gap-2 shrink-0">
        {selectedSeatsCount > 0 ? (
          <button
            type="button"
            data-testid="navbar-seat-cart-btn"
            onClick={onOpenSeatCart}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-xs font-medium text-red-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Armchair className="w-3.5 h-3.5 text-red-400 shrink-0" />
            <span className="font-semibold">{selectedSeatsCount} Selected</span>
            <span className="hidden sm:inline font-mono text-[10px] text-zinc-300 ml-0.5">· ${totalPrice.toFixed(2)}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onSelect2DPlanner}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#14151D] hover:bg-zinc-800 border border-white/[0.08] text-xs font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer"
          >
            <Armchair className="w-3.5 h-3.5 text-zinc-400" />
            <span>Select Seats</span>
          </button>
        )}
      </div>
    </header>
  );
}
