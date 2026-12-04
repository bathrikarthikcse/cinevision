import {
  ArrowRight,
  Compass,
  Footprints,
  GitCompare,
  LayoutGrid,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';

interface LandingPageProps {
  onOpenPlanner: () => void;
  onEnter3D: () => void;
  onStartWalkthrough: () => void;
  onOpenRecommendations: () => void;
  onOpenCompare: () => void;
}

export function LandingPage({
  onOpenPlanner,
  onEnter3D,
  onStartWalkthrough,
  onOpenRecommendations,
  onOpenCompare,
}: LandingPageProps) {
  return (
    <div className="relative h-full bg-[#070709] text-white pt-6 px-4 sm:px-8 pb-14 overflow-y-auto">
      {/* Background Ambient Glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[300px] bg-red-600/10 blur-[140px] pointer-events-none rounded-full" />

      <div className="max-w-6xl mx-auto">
        {/* Hero Section */}
        <div className="text-center py-6 sm:py-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-red-600/15 border border-red-500/30 text-xs font-semibold text-red-300 mb-5 shadow-lg">
            <Sparkles className="w-3.5 h-3.5 text-red-400" />
            <span>Virtual Cinema Seat Intelligence & Architectural Exploration</span>
          </div>

          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight text-white mb-5 leading-tight">
            Don't Just Book a Seat. <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-500 via-rose-400 to-amber-300">
              Experience It First.
            </span>
          </h1>

          <p className="max-w-2xl mx-auto text-base sm:text-lg text-zinc-400 mb-8 leading-relaxed">
            Explore auditorium architecture in full 3D, walk down the stepped aisles in first-person, analyze sub-millimeter sightline metrics, and pick the perfect seats for you and your group with total confidence.
          </p>

          {/* Quick CTA Actions */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              data-testid="landing-open-planner"
              onClick={onOpenPlanner}
              className="flex items-center gap-2 px-5 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-sm font-semibold text-white shadow-xl shadow-red-600/25 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <LayoutGrid className="w-4 h-4" />
              <span>Pick Seats (2D Map)</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              data-testid="landing-enter-theatre"
              onClick={onEnter3D}
              className="flex items-center gap-2 px-5 py-3 rounded-xl bg-[#14151D] hover:bg-zinc-800 border border-white/[0.12] text-sm font-medium text-zinc-100 hover:text-white transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Compass className="w-4 h-4 text-red-500" />
              <span>Explore & Sit in 3D</span>
            </button>

            <button
              type="button"
              data-testid="landing-open-intelligence"
              onClick={onOpenRecommendations}
              className="flex items-center gap-2 px-5 py-3 rounded-xl bg-[#14151D] hover:bg-zinc-800 border border-amber-500/30 text-sm font-medium text-amber-200 hover:text-white transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Best Seat Finder</span>
            </button>

            <button
              type="button"
              data-testid="landing-start-walkthrough"
              onClick={onStartWalkthrough}
              className="flex items-center gap-2 px-5 py-3 rounded-xl bg-[#14151D] hover:bg-zinc-800 border border-white/[0.12] text-sm font-medium text-zinc-200 hover:text-white transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Footprints className="w-4 h-4 text-emerald-400" />
              <span>Walkthrough</span>
            </button>

            <button
              type="button"
              data-testid="landing-open-compare"
              onClick={onOpenCompare}
              className="flex items-center gap-2 px-5 py-3 rounded-xl bg-[#14151D] hover:bg-zinc-800 border border-white/[0.12] text-sm font-medium text-zinc-200 hover:text-white transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <GitCompare className="w-4 h-4 text-sky-400" />
              <span>Compare Seats</span>
            </button>
          </div>

          <p className="mt-4 text-xs text-zinc-400">
            Easy everywhere: click any seat in 2D or 3D, open <strong className="text-zinc-200">Pick Any Seat</strong> inside the 3D view, or use arrow keys to hop between seats.
          </p>
        </div>

        {/* 5 Core Feature Showcase Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pt-4">
          {/* Card 1: 2D Seats & Group Finder */}
          <button
            type="button"
            onClick={onOpenPlanner}
            className="text-left group p-6 rounded-2xl bg-[#0E0F14] hover:bg-[#12131A] border border-white/[0.08] hover:border-red-500/40 transition-all cursor-pointer shadow-lg flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-red-600/10 border border-red-500/20 flex items-center justify-center text-red-500 mb-4 group-hover:scale-105 transition-transform">
                <LayoutGrid className="w-6 h-6" />
              </div>
              <h2 className="font-display text-lg font-semibold text-white mb-2">
                2D Seating & Group Finder
              </h2>
              <p className="text-xs text-zinc-400 leading-relaxed mb-4">
                Interactive top-down floorplan across 10 stepped rows (A–J) with tier filtering, accessible bays, and 1-click contiguous group auto-booking for 1–6 people.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-400">
              Open 2D Seat Map <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>

          {/* Card 2: Multi-Objective Seat Intelligence */}
          <button
            type="button"
            onClick={onOpenRecommendations}
            className="text-left group p-6 rounded-2xl bg-[#0E0F14] hover:bg-[#12131A] border border-white/[0.08] hover:border-amber-500/40 transition-all cursor-pointer shadow-lg flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-4 group-hover:scale-105 transition-transform">
                <Sparkles className="w-6 h-6" />
              </div>
              <h2 className="font-display text-lg font-semibold text-white mb-2">
                Seat Intelligence Engine
              </h2>
              <p className="text-xs text-zinc-400 leading-relaxed mb-4">
                Transparent 0–100 scoring based on THX/SMPTE standards across 8 objectives: Best Overall, Optical Center, Distance, Front, Rear, Aisle, Accessible, and Group.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400">
              Explore Seat Intelligence <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>

          {/* Card 3: 3D Auditorium */}
          <button
            type="button"
            onClick={onEnter3D}
            className="text-left group p-6 rounded-2xl bg-[#0E0F14] hover:bg-[#12131A] border border-white/[0.08] hover:border-red-500/40 transition-all cursor-pointer shadow-lg flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-red-600/10 border border-red-500/20 flex items-center justify-center text-red-500 mb-4 group-hover:scale-105 transition-transform">
                <Compass className="w-6 h-6" />
              </div>
              <h2 className="font-display text-lg font-semibold text-white mb-2">
                3D Auditorium Simulation
              </h2>
              <p className="text-xs text-zinc-400 leading-relaxed mb-4">
                Inspect authentic 3D theatre architecture, curved screen projection, stadium riser steps, and 360° orbit view. Click any seat to sit down at exact eye level.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-400">
              Enter 3D Experience <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>

          {/* Card 4: First-Person Walkthrough */}
          <button
            type="button"
            onClick={onStartWalkthrough}
            className="text-left group p-6 rounded-2xl bg-[#0E0F14] hover:bg-[#12131A] border border-white/[0.08] hover:border-emerald-500/40 transition-all cursor-pointer shadow-lg flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-4 group-hover:scale-105 transition-transform">
                <Footprints className="w-6 h-6" />
              </div>
              <h2 className="font-display text-lg font-semibold text-white mb-2">
                First-Person Walkthrough
              </h2>
              <p className="text-xs text-zinc-400 leading-relaxed mb-4">
                Walk down the aisles and stadium stairs using WASD keys and mouse look. Physical bounding collisions prevent wall clipping and allow stepping into rows.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
              Start Walkthrough <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>

          {/* Card 5: Sightline Comparison Studio */}
          <button
            type="button"
            onClick={onOpenCompare}
            className="text-left group p-6 rounded-2xl bg-[#0E0F14] hover:bg-[#12131A] border border-white/[0.08] hover:border-sky-500/40 transition-all cursor-pointer shadow-lg flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 mb-4 group-hover:scale-105 transition-transform">
                <GitCompare className="w-6 h-6" />
              </div>
              <h2 className="font-display text-lg font-semibold text-white mb-2">
                Sightline Comparison Studio
              </h2>
              <p className="text-xs text-zinc-400 leading-relaxed mb-4">
                Compare up to 4 seats side-by-side with quantitative metrics: screen distance, FOV span, gaze tilt, and optical alignment with instant 3D view switching.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400">
              Open Comparison Studio <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>
        </div>

        {/* Commercial Highlights Bar */}
        <div className="mt-10 p-6 rounded-2xl bg-[#0E0F14] border border-white/[0.08] grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs text-zinc-400">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white block text-sm font-semibold mb-1">Authentic 3D Architecture</strong>
              <span>Real 150-seat stadium geometry preserving original model scale, proportions, and materials.</span>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <GitCompare className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white block text-sm font-semibold mb-1">Sub-Millimeter Sightlines</strong>
              <span>Accurate distance to screen, horizontal FOV span, and vertical eye angles from every seat.</span>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white block text-sm font-semibold mb-1">Instant Synchronized State</strong>
              <span>Seats chosen in 2D or Recommendations highlight in 3D and update your cart across all views.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
