/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import type { NavigationMode, SeatTarget } from '../../cinema/types';

interface SeatManagerProps {
  seats: SeatTarget[];
  selectedSeat: SeatTarget | null;
  plannedSeatIds?: string[];
  navigationMode: NavigationMode;
  onSelectSeat: (seat: SeatTarget) => void;
  onOccupiedSeatClick?: (seat: SeatTarget) => void;
}

export function SeatManager({
  seats,
  selectedSeat,
  plannedSeatIds = [],
  navigationMode,
  onSelectSeat,
  onOccupiedSeatClick,
}: SeatManagerProps) {
  const { gl, invalidate } = useThree();
  const [hoveredSeatId, setHoveredSeatId] = useState<string | null>(null);
  const instancedRef = useRef<THREE.InstancedMesh | null>(null);
  const occupiedInstancedRef = useRef<THREE.InstancedMesh | null>(null);

  // Canvas-level pointer & wheel state to strictly separate orbit/zoom from genuine seat clicks
  const pointerStateRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    startTime: 0,
    isDragging: false,
    lastDragEndTime: 0,
    lastWheelTime: 0,
  });

  // Clear hover immediately whenever entering seated mode
  useEffect(() => {
    if (navigationMode === 'seated') {
      setHoveredSeatId(null);
      document.body.style.cursor = 'default';
    }
  }, [navigationMode]);

  // Listen to raw canvas pointer & wheel events so dragging/zooming anywhere never triggers seat hover/click
  useEffect(() => {
    const dom = gl.domElement;

    const onWheel = () => {
      pointerStateRef.current.lastWheelTime = performance.now();
      setHoveredSeatId(null);
      document.body.style.cursor = 'default';
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerStateRef.current.active = true;
      pointerStateRef.current.startX = e.clientX;
      pointerStateRef.current.startY = e.clientY;
      pointerStateRef.current.startTime = performance.now();
      pointerStateRef.current.isDragging = false;
    };

    const onPointerMove = (e: PointerEvent) => {
      const st = pointerStateRef.current;
      if (!st.active) return;
      const dist = Math.hypot(e.clientX - st.startX, e.clientY - st.startY);
      if (dist > 10) {
        if (!st.isDragging) {
          st.isDragging = true;
          setHoveredSeatId(null);
          document.body.style.cursor = 'grabbing';
        }
      }
    };

    const onPointerUp = () => {
      const st = pointerStateRef.current;
      if (st.isDragging) {
        st.lastDragEndTime = performance.now();
      }
      st.active = false;
      document.body.style.cursor = 'default';
    };

    const onPointerCancel = () => {
      pointerStateRef.current.active = false;
      pointerStateRef.current.isDragging = false;
      document.body.style.cursor = 'default';
    };

    dom.addEventListener('wheel', onWheel, { passive: true });
    dom.addEventListener('pointerdown', onPointerDown, { capture: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerCancel, { passive: true });

    return () => {
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('pointerdown', onPointerDown, { capture: true });
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      document.body.style.cursor = 'default';
    };
  }, [gl]);

  const hoveredSeat = useMemo(() => {
    if (navigationMode === 'seated' || !hoveredSeatId) return null;
    return seats.find((s) => s.id === hoveredSeatId) ?? null;
  }, [seats, hoveredSeatId, navigationMode]);

  const plannedSeats = useMemo(() => {
    if (plannedSeatIds.length === 0) return [];
    const set = new Set(plannedSeatIds);
    return seats.filter((s) => set.has(s.id) && s.id !== selectedSeat?.id);
  }, [seats, plannedSeatIds, selectedSeat]);

  const occupiedSeats = useMemo(() => seats.filter((s) => Boolean(s.isOccupied)), [seats]);

  // Forgiving hitbox so users never miss between cushion seams
  const boxGeo = useMemo(() => new THREE.BoxGeometry(0.56, 0.88, 0.64), []);
  const occupiedMarkerGeo = useMemo(() => new THREE.BoxGeometry(0.46, 0.14, 0.48), []);

  const transparentMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    [],
  );

  const occupiedMarkerMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#52525b',
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      boxGeo.dispose();
      occupiedMarkerGeo.dispose();
      transparentMaterial.dispose();
      occupiedMarkerMaterial.dispose();
    };
  }, [boxGeo, occupiedMarkerGeo, transparentMaterial, occupiedMarkerMaterial]);

  // Position the 150 instance hitboxes in one batch
  useEffect(() => {
    if (!instancedRef.current || seats.length === 0) return;
    const mesh = instancedRef.current;
    const dummy = new THREE.Object3D();

    seats.forEach((seat, idx) => {
      dummy.position.set(seat.seatCenter[0], seat.seatCenter[1], seat.seatCenter[2]);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
    });

    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    invalidate();
  }, [seats, invalidate]);

  // Position muted markers on occupied seats so taken seats are clear in 3D Orbit view
  useEffect(() => {
    if (!occupiedInstancedRef.current || occupiedSeats.length === 0) return;
    const mesh = occupiedInstancedRef.current;
    const dummy = new THREE.Object3D();

    occupiedSeats.forEach((seat, idx) => {
      dummy.position.set(seat.seatCenter[0], seat.seatCenter[1] + 0.42, seat.seatCenter[2]);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
    });

    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    invalidate();
  }, [occupiedSeats, invalidate]);

  useEffect(() => {
    invalidate();
  }, [selectedSeat, plannedSeatIds, hoveredSeatId, navigationMode, invalidate]);

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (navigationMode === 'seated') return;
    e.stopPropagation();

    const st = pointerStateRef.current;
    const now = performance.now();

    // Suppress hover popups during drags or active wheel zoom
    if (
      e.buttons !== 0 ||
      st.active ||
      st.isDragging ||
      now - st.lastWheelTime < 150 ||
      now - st.lastDragEndTime < 80
    ) {
      if (hoveredSeatId !== null) {
        setHoveredSeatId(null);
      }
      return;
    }

    const instanceId = e.instanceId;
    if (instanceId !== undefined && instanceId >= 0 && instanceId < seats.length) {
      const seat = seats[instanceId];
      if (hoveredSeatId !== seat.id) {
        setHoveredSeatId(seat.id);
        document.body.style.cursor = seat.isOccupied ? 'not-allowed' : 'pointer';
        invalidate();
      }
    }
  };

  const handlePointerOut = () => {
    if (hoveredSeatId !== null) {
      setHoveredSeatId(null);
      document.body.style.cursor = 'default';
      invalidate();
    }
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (navigationMode === 'seated') return;
    e.stopPropagation();

    const st = pointerStateRef.current;
    const now = performance.now();
    const dist = Math.hypot(e.clientX - st.startX, e.clientY - st.startY);
    const elapsed = now - st.startTime;

    // Forgiving click threshold (< 12px drag, < 800ms tap) for mice, trackpads, and touchscreens
    if (
      e.nativeEvent.button !== 0 ||
      st.isDragging ||
      dist >= 12 ||
      elapsed > 800 ||
      now - st.lastDragEndTime < 80 ||
      now - st.lastWheelTime < 150
    ) {
      return;
    }

    const instanceId = e.instanceId;
    if (instanceId !== undefined && instanceId >= 0 && instanceId < seats.length) {
      const seat = seats[instanceId];
      if (seat.isOccupied) {
        onOccupiedSeatClick?.(seat);
        return;
      }
      setHoveredSeatId(null);
      document.body.style.cursor = 'default';
      onSelectSeat(seat);
    }
  };

  // Disable raycasting and hover prompts entirely while seated
  if (seats.length === 0 || navigationMode === 'seated') return null;

  const isHoveredConfirmed = Boolean(
    hoveredSeat && plannedSeatIds.includes(hoveredSeat.id),
  );

  return (
    <group name="SeatHitboxManager">
      <instancedMesh
        ref={instancedRef}
        args={[boxGeo, transparentMaterial, seats.length]}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      />

      {occupiedSeats.length > 0 && (
        <instancedMesh
          ref={occupiedInstancedRef}
          args={[occupiedMarkerGeo, occupiedMarkerMaterial, occupiedSeats.length]}
          raycast={() => null}
        />
      )}

      {/* Hovered Seat Highlight Frame & Floating Tooltip */}
      {hoveredSeat && (
        <group position={hoveredSeat.seatCenter}>
          <lineSegments raycast={() => null}>
            <edgesGeometry args={[boxGeo]} />
            <lineBasicMaterial
              color={
                hoveredSeat.isOccupied
                  ? '#71717a'
                  : isHoveredConfirmed
                  ? '#10b981'
                  : '#ef4444'
              }
              linewidth={2}
            />
          </lineSegments>
          <mesh raycast={() => null}>
            <boxGeometry args={[0.58, 0.90, 0.66]} />
            <meshBasicMaterial
              color={
                hoveredSeat.isOccupied
                  ? '#52525b'
                  : isHoveredConfirmed
                  ? '#10b981'
                  : '#ef4444'
              }
              transparent
              opacity={0.25}
              depthWrite={false}
            />
          </mesh>
          <Html
            position={[0, 0.68, 0]}
            center
            distanceFactor={18}
            style={{ pointerEvents: 'none' }}
            className="pointer-events-none select-none"
          >
            <div
              className={`flex flex-col items-center whitespace-nowrap rounded-md px-2.5 py-1 text-center font-mono text-[11px] text-white shadow-xl border ${
                hoveredSeat.isOccupied
                  ? 'bg-[#18181b]/95 border-zinc-700 text-zinc-400'
                  : isHoveredConfirmed
                  ? 'bg-[#0D0E12]/95 border-emerald-500/60'
                  : 'bg-[#0D0E12]/95 border-red-500/50'
              }`}
            >
              <span className="font-semibold text-white">{hoveredSeat.name}</span>
              {hoveredSeat.isOccupied ? (
                <span className="text-[9px] text-zinc-400">Taken / Unavailable</span>
              ) : isHoveredConfirmed ? (
                <span className="text-[9px] text-emerald-300">
                  Confirmed · Click to sit & preview
                </span>
              ) : (
                <span className="text-[9px] text-red-300">
                  {hoveredSeat.tier?.toUpperCase()} · ${hoveredSeat.price?.toFixed(2)} · Click to sit here
                </span>
              )}
            </div>
          </Html>
        </group>
      )}

      {/* Confirmed Selected Seats Markers (Synchronized with 2D Planner) */}
      {plannedSeats.map((ps) => (
        <group key={ps.id} position={ps.seatCenter}>
          <lineSegments raycast={() => null}>
            <edgesGeometry args={[boxGeo]} />
            <lineBasicMaterial color="#10b981" linewidth={2} />
          </lineSegments>
          <mesh raycast={() => null}>
            <boxGeometry args={[0.56, 0.88, 0.64]} />
            <meshBasicMaterial
              color="#10b981"
              transparent
              opacity={0.22}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}

      {/* Active Preview Seat Indicator */}
      {selectedSeat && hoveredSeatId !== selectedSeat.id && (
        <group position={selectedSeat.seatCenter}>
          <lineSegments raycast={() => null}>
            <edgesGeometry args={[boxGeo]} />
            <lineBasicMaterial color="#f59e0b" linewidth={2} />
          </lineSegments>
          <mesh raycast={() => null}>
            <boxGeometry args={[0.56, 0.88, 0.64]} />
            <meshBasicMaterial
              color="#f59e0b"
              transparent
              opacity={0.2}
              depthWrite={false}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}
