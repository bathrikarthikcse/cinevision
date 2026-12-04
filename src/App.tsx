/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadDefaultAuditorium, type LoadedAuditoriumAsset } from './cinema/gltfModelLoader';
import type { NavigationMode, SeatTarget, TheatreDrawerTab } from './cinema/types';
import { isSoftwareGl } from './cinema/webglCapabilities';
import { AuditoriumExplorer } from './components/cinema/AuditoriumExplorer';
import { SeatComparisonStudio } from './components/cinema/SeatComparisonStudio';
import { SeatIntelligenceLab } from './components/intelligence/SeatIntelligenceLab';
import { LandingPage } from './components/landing/LandingPage';
import { Navbar, type AppView } from './components/navigation/Navbar';
import { BookingModal } from './components/planner/BookingModal';
import { CinemaPlanner } from './components/planner/CinemaPlanner';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('home');
  const [navigationMode, setNavigationMode] = useState<NavigationMode>('orbit');
  const [activeDrawer, setActiveDrawer] = useState<TheatreDrawerTab>('none');

  // Shared 2D Planner <-> 3D Theatre seat selection state
  const [plannedSeats, setPlannedSeats] = useState<SeatTarget[]>([]);
  const [comparisonSeats, setComparisonSeats] = useState<SeatTarget[]>([]);
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [previewSeat, setPreviewSeat] = useState<SeatTarget | null>(null);

  // Preloaded theatre GLB asset shared across all views
  const [preloadedAsset, setPreloadedAsset] = useState<LoadedAuditoriumAsset | null>(null);
  const preloadedAssetRef = useRef<LoadedAuditoriumAsset | null>(null);

  // Preload /models/theatre.glb once at startup
  useEffect(() => {
    const controller = new AbortController();
    const softwareGl = isSoftwareGl();

    loadDefaultAuditorium({
      signal: controller.signal,
      enableShadows: !softwareGl,
      onProgress: () => {},
    })
      .then((loaded) => {
        if (!controller.signal.aborted) {
          preloadedAssetRef.current = loaded;
          setPreloadedAsset(loaded);
        } else {
          loaded.dispose();
        }
      })
      .catch((err) => {
        console.warn('Auditorium preload notice:', err);
      });

    return () => {
      controller.abort();
      preloadedAssetRef.current?.dispose();
      preloadedAssetRef.current = null;
    };
  }, []);

  const handleToggleSeat = useCallback((seat: SeatTarget) => {
    if (seat.isOccupied) return;
    setPlannedSeats((prev) => {
      const exists = prev.some((s) => s.id === seat.id);
      if (exists) {
        return prev.filter((s) => s.id !== seat.id);
      }
      return [...prev, seat];
    });
  }, []);

  const handleSelectMultipleSeats = useCallback((seats: SeatTarget[]) => {
    setPlannedSeats((prev) => {
      const newItems = seats.filter((s) => !prev.some((p) => p.id === s.id) && !s.isOccupied);
      return [...prev, ...newItems];
    });
  }, []);

  const handleClearSeats = useCallback(() => {
    setPlannedSeats([]);
  }, []);

  const handlePreviewSeat = useCallback((seat: SeatTarget, options?: { keepDrawer?: boolean }) => {
    if (seat.isOccupied) return;
    setPreviewSeat(seat);
    setNavigationMode('seated');
    if (!options?.keepDrawer) {
      setActiveDrawer('none');
    }
    setActiveView('theatre');
  }, []);

  const handleConfirmPreviewSeat = useCallback((seat: SeatTarget) => {
    if (seat.isOccupied) return;
    setPlannedSeats((prev) => (prev.some((s) => s.id === seat.id) ? prev : [...prev, seat]));
  }, []);

  const handleTryAnotherSeat = useCallback(() => {
    setPreviewSeat(null);
    setNavigationMode('orbit');
  }, []);

  const handleCancelPreview = useCallback(() => {
    setPreviewSeat(null);
    setNavigationMode('orbit');
  }, []);

  const handleWalkToSeat = useCallback((seat: SeatTarget) => {
    if (seat.isOccupied) return;
    setPreviewSeat(seat);
    setNavigationMode('walk');
    setActiveDrawer('none');
    setActiveView('theatre');
  }, []);

  const handleAddToCompare = useCallback((seat: SeatTarget) => {
    setComparisonSeats((prev) => {
      if (prev.some((s) => s.id === seat.id)) return prev;
      return [...prev, seat];
    });
    setActiveView('compare');
  }, []);

  const handleRemoveFromCompare = useCallback((seatId: string) => {
    setComparisonSeats((prev) => prev.filter((s) => s.id !== seatId));
  }, []);

  const handleClearCompare = useCallback(() => {
    setComparisonSeats([]);
  }, []);

  const handleSelectAuditorium = useCallback(() => {
    setActiveView('home');
  }, []);

  const handleSelect2DPlanner = useCallback(() => {
    setActiveView('planner');
  }, []);

  const handleSelect3DExperience = useCallback(() => {
    setActiveView('theatre');
    setNavigationMode('orbit');
    setActiveDrawer('none');
  }, []);

  const handleSelectWalkthrough = useCallback(() => {
    setActiveView('theatre');
    setNavigationMode('walk');
    setActiveDrawer('none');
  }, []);

  const handleSelectRecommendations = useCallback(() => {
    setActiveView('recommendations');
  }, []);

  const handleSelectCompare = useCallback(() => {
    setActiveView('compare');
  }, []);

  const totalPrice = useMemo(() => {
    return plannedSeats.reduce((acc, s) => acc + (s.price ?? 15), 0);
  }, [plannedSeats]);

  return (
    <div className="flex flex-col w-screen h-screen overflow-hidden bg-[#070709] text-white">
      <Navbar
        activeView={activeView}
        navigationMode={navigationMode}
        selectedSeatsCount={plannedSeats.length}
        totalPrice={totalPrice}
        onSelectAuditorium={handleSelectAuditorium}
        onSelect2DPlanner={handleSelect2DPlanner}
        onSelect3DExperience={handleSelect3DExperience}
        onSelectWalkthrough={handleSelectWalkthrough}
        onSelectRecommendations={handleSelectRecommendations}
        onSelectCompare={handleSelectCompare}
        onOpenSeatCart={() => setIsBookingModalOpen(true)}
      />

      <div className="relative flex-1 min-h-0 overflow-hidden">
        {activeView === 'home' && (
          <LandingPage
            onOpenPlanner={handleSelect2DPlanner}
            onEnter3D={handleSelect3DExperience}
            onStartWalkthrough={handleSelectWalkthrough}
            onOpenRecommendations={handleSelectRecommendations}
            onOpenCompare={handleSelectCompare}
          />
        )}

        {activeView === 'planner' && (
          <CinemaPlanner
            anchors={preloadedAsset?.anchors ?? null}
            selectedSeats={plannedSeats}
            previewSeat={previewSeat}
            onToggleSeat={handleToggleSeat}
            onSelectMultipleSeats={handleSelectMultipleSeats}
            onClearSeats={handleClearSeats}
            onExperienceSeat={handlePreviewSeat}
            onWalkToSeat={handleWalkToSeat}
            onAddToCompare={handleAddToCompare}
            onBackToTheatre={handleSelect3DExperience}
          />
        )}

        {activeView === 'recommendations' && (
          <SeatIntelligenceLab
            anchors={preloadedAsset?.anchors ?? null}
            selectedSeats={plannedSeats}
            onToggleSeat={handleToggleSeat}
            onSelectGroup={handleSelectMultipleSeats}
            onExperienceSeat={handlePreviewSeat}
            onAddToCompare={handleAddToCompare}
            onOpen2DMap={handleSelect2DPlanner}
          />
        )}

        {activeView === 'compare' && (
          <SeatComparisonStudio
            anchors={preloadedAsset?.anchors ?? null}
            selectedSeats={plannedSeats}
            comparisonSeats={comparisonSeats}
            onToggleSeat={handleToggleSeat}
            onRemoveFromCompare={handleRemoveFromCompare}
            onAddSeatToCompare={handleAddToCompare}
            onSetComparisonSeats={setComparisonSeats}
            onClearCompare={handleClearCompare}
            onExperienceSeat={handlePreviewSeat}
            onOpenPlanner={handleSelect2DPlanner}
          />
        )}

        {/* 3D Auditorium Viewport — keeps WebGL context alive when navigating */}
        <div
          className={`absolute inset-0 transition-opacity duration-200 ${
            activeView === 'theatre' ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none -z-10'
          }`}
        >
          <AuditoriumExplorer
            preloadedAsset={preloadedAsset}
            isViewportActive={activeView === 'theatre'}
            navigationMode={navigationMode}
            previewSeat={previewSeat}
            plannedSeats={plannedSeats}
            activeDrawer={activeDrawer}
            onChangeNavigationMode={setNavigationMode}
            onChangeDrawer={setActiveDrawer}
            onPreviewSeat={handlePreviewSeat}
            onConfirmPreviewSeat={handleConfirmPreviewSeat}
            onTryAnotherSeat={handleTryAnotherSeat}
            onCancelPreview={handleCancelPreview}
            onTogglePlannedSeat={handleToggleSeat}
            onClearPlannedSeats={handleClearSeats}
            onOpenPlanner={handleSelect2DPlanner}
            onOpenBookingModal={() => setIsBookingModalOpen(true)}
          />
        </div>
      </div>

      {/* Commercial Booking & Checkout Simulation Modal */}
      <BookingModal
        isOpen={isBookingModalOpen}
        selectedSeats={plannedSeats}
        totalPrice={totalPrice}
        onClose={() => setIsBookingModalOpen(false)}
        onExperienceSeat={handlePreviewSeat}
        onWalkToSeat={handleWalkToSeat}
        onClearSeats={handleClearSeats}
      />
    </div>
  );
}
