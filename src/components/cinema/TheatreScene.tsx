import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  clampPositionToAuditorium,
  computeAuditoriumCameraPose,
  stepFirstPersonMovement,
  type WalkKeyState,
} from '../../cinema/modelInspector';
import {
  findScreenProjectionMesh,
  normalizeScreenFrontUVs,
  resolveWalkCollision,
  type AuditoriumAnchors,
} from '../../cinema/seatSystem';
import type {
  LightingConfig,
  ModelInspectionReport,
  NavigationMode,
  SeatTarget,
} from '../../cinema/types';
import { SeatManager } from './SeatManager';

interface TheatreSceneProps {
  model: THREE.Group;
  report: ModelInspectionReport;
  anchors: AuditoriumAnchors;
  navigationMode: NavigationMode;
  selectedSeat: SeatTarget | null;
  plannedSeatIds: string[];
  lighting: LightingConfig;
  showBounds: boolean;
  showGrid: boolean;
  showViewingCone: boolean;
  resetNonce: number;
  returnToScreenNonce: number;
  zoomLevel: number;
  softwareGl: boolean;
  isViewportActive?: boolean;
  onSelectSeat: (seat: SeatTarget) => void;
  onOccupiedSeatClick?: (seat: SeatTarget) => void;
  onChangeNavigationMode?: (mode: NavigationMode) => void;
  onNearSeatChange?: (seat: SeatTarget | null) => void;
  onCameraYawChange?: (yawRad: number) => void;
  onContextLostChange?: (lost: boolean) => void;
}

function StudioEnvironment({ ambientEnabled }: { ambientEnabled: boolean }) {
  const { gl, scene, invalidate } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();
    invalidate();

    return () => {
      scene.environment = null;
      envTarget.dispose();
    };
  }, [gl, scene, invalidate]);

  useEffect(() => {
    scene.environmentIntensity = ambientEnabled ? 0.72 : 0.2;
    invalidate();
  }, [scene, ambientEnabled, invalidate]);

  return null;
}

interface AuditoriumLightingProps {
  lighting: LightingConfig;
  report: ModelInspectionReport;
  anchors: AuditoriumAnchors;
}

function AuditoriumLighting({
  lighting,
  report,
  anchors,
}: AuditoriumLightingProps) {
  const { invalidate } = useThree();
  const [cx, , cz] = report.bounds.center;
  const [minX, minY, minZ] = report.bounds.min;
  const [maxX, ,] = report.bounds.max;
  const height = Math.max(report.dimensions.height, 1);
  const depth = Math.max(report.dimensions.depth, 1);
  const width = Math.max(report.dimensions.width, 1);
  const maxDim = Math.max(report.dimensions.maxDimension, 1);

  const interiorCeilingY = minY + height * 0.84;
  const [sx, sy, sz] = anchors.screenTarget;

  const screenBounceTarget = useMemo(() => {
    const obj = new THREE.Object3D();
    obj.position.set(sx, sy, sz);
    return obj;
  }, [sx, sy, sz]);

  useEffect(() => {
    invalidate();
  }, [lighting.ambientEnabled, lighting.screenAccentIntensity, invalidate]);

  const accentFactor = lighting.screenAccentIntensity;

  return (
    <>
      <primitive object={screenBounceTarget} />

      {lighting.ambientEnabled && (
        <>
          <hemisphereLight args={['#a5b8d0', '#1c1615', 0.65]} />

          <pointLight
            position={[cx, interiorCeilingY, minZ + depth * 0.28]}
            intensity={maxDim * 1.1}
            distance={maxDim * 1.8}
            decay={1.8}
            color="#ffe0c2"
          />
          <pointLight
            position={[cx, interiorCeilingY, minZ + depth * 0.52]}
            intensity={maxDim * 1.1}
            distance={maxDim * 1.8}
            decay={1.8}
            color="#ffe0c2"
          />
          <pointLight
            position={[cx, interiorCeilingY, minZ + depth * 0.76]}
            intensity={maxDim * 1.0}
            distance={maxDim * 1.8}
            decay={1.8}
            color="#ffe0c2"
          />

          <pointLight
            position={[minX + width * 0.16, interiorCeilingY - 1.2, cz]}
            intensity={maxDim * 0.45}
            distance={maxDim * 1.2}
            decay={2.0}
            color="#ffeedb"
          />
          <pointLight
            position={[maxX - width * 0.16, interiorCeilingY - 1.2, cz]}
            intensity={maxDim * 0.45}
            distance={maxDim * 1.2}
            decay={2.0}
            color="#ffeedb"
          />
        </>
      )}

      {accentFactor > 0 && (
        <>
          <spotLight
            position={[cx, sy + height * 0.28, sz + depth * 0.24]}
            target={screenBounceTarget}
            intensity={maxDim * 1.55 * accentFactor}
            distance={maxDim * 2.2}
            angle={Math.PI * 0.4}
            penumbra={0.8}
            decay={1.6}
            color="#d8e8ff"
          />

          <pointLight
            position={[minX + width * 0.12, minY + height * 0.38, cz]}
            intensity={maxDim * 0.65 * accentFactor}
            distance={maxDim * 1.4}
            decay={1.8}
            color="#dc2626"
          />
          <pointLight
            position={[maxX - width * 0.12, minY + height * 0.38, cz]}
            intensity={maxDim * 0.65 * accentFactor}
            distance={maxDim * 1.4}
            decay={1.8}
            color="#dc2626"
          />
        </>
      )}
    </>
  );
}

/**
 * Creates an elegant, high-definition cinematic projection image
 * rendered onto a canvas texture without requiring video elements or external streams.
 */
function createCinematicScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1920;
  canvas.height = 800; // 2.4:1 CinemaScope
  const ctx = canvas.getContext('2d')!;

  // Deep theatrical gradient
  const grad = ctx.createRadialGradient(960, 400, 100, 960, 400, 1050);
  grad.addColorStop(0, '#1a103c');
  grad.addColorStop(0.4, '#0e0b20');
  grad.addColorStop(0.85, '#07060e');
  grad.addColorStop(1, '#020205');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1920, 800);

  // Subtle theatrical glowing stage beam rays
  ctx.save();
  ctx.globalAlpha = 0.15;
  const beamGrad = ctx.createLinearGradient(960, 0, 960, 800);
  beamGrad.addColorStop(0, '#6366f1');
  beamGrad.addColorStop(1, 'transparent');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(760, 0);
  ctx.lineTo(1160, 0);
  ctx.lineTo(1460, 800);
  ctx.lineTo(460, 800);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Subtle cinematic scope crop frame
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.4)';
  ctx.lineWidth = 4;
  ctx.strokeRect(40, 30, 1840, 740);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(50, 40, 1820, 720);

  // Center crest & typography
  ctx.textAlign = 'center';

  // Red accent badge
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(960, 260, 24, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('▲', 960, 267);

  // Main Title
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px "Outfit", sans-serif';
  ctx.letterSpacing = '6px';
  ctx.fillText('CINEVISION', 960, 350);

  // Subtitle
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  ctx.letterSpacing = '4px';
  ctx.fillText('FEATURE PRESENTATION · 4K LASER PROJECTION', 960, 400);

  // Divider line
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(720, 440);
  ctx.lineTo(1200, 440);
  ctx.stroke();

  // Tagline
  ctx.fillStyle = '#94a3b8';
  ctx.font = '16px "JetBrains Mono", monospace';
  ctx.letterSpacing = '2px';
  ctx.fillText('DON\'T JUST BOOK A SEAT · EXPERIENCE IT FIRST', 960, 480);

  // Corner tech markers
  ctx.fillStyle = '#64748b';
  ctx.font = '12px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('AUDITORIUM 1 · 150 ROCKER SEATS', 70, 720);
  ctx.textAlign = 'right';
  ctx.fillText('CURVED 14m × 6m CINEMASCOPE', 1850, 720);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

interface ScreenProjectorProps {
  model: THREE.Group;
  anchors: AuditoriumAnchors;
}

function ScreenProjector({ model }: ScreenProjectorProps) {
  const texture = useMemo(() => createCinematicScreenTexture(), []);

  useEffect(() => {
    const mesh = findScreenProjectionMesh(model);
    if (!mesh) return;
    normalizeScreenFrontUVs(mesh);

    const mat = new THREE.MeshStandardMaterial({
      name: 'CineVisionProjectionScreen',
      color: new THREE.Color('#22222a'),
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.94,
      roughness: 0.9,
      metalness: 0.05,
      map: texture,
      emissiveMap: texture,
    });

    mesh.material = mat;

    return () => {
      mat.dispose();
      texture.dispose();
    };
  }, [model, texture]);

  return null;
}

interface NavigationRigProps {
  report: ModelInspectionReport;
  anchors: AuditoriumAnchors;
  navigationMode: NavigationMode;
  selectedSeat: SeatTarget | null;
  resetNonce: number;
  returnToScreenNonce: number;
  zoomLevel: number;
  softwareGl: boolean;
  onSelectSeat: (seat: SeatTarget) => void;
  onChangeNavigationMode?: (mode: NavigationMode) => void;
  onNearSeatChange?: (seat: SeatTarget | null) => void;
  onCameraYawChange?: (yawRad: number) => void;
}

const _seatTargetVec = new THREE.Vector3();
const _seatLookMat = new THREE.Matrix4();
const _seatTargetQuat = new THREE.Quaternion();
const _seatEuler = new THREE.Euler(0, 0, 0, 'YXZ');

function NavigationRig({
  report,
  anchors,
  navigationMode,
  selectedSeat,
  resetNonce,
  returnToScreenNonce,
  zoomLevel,
  softwareGl,
  onSelectSeat,
  onChangeNavigationMode,
  onNearSeatChange,
  onCameraYawChange,
}: NavigationRigProps) {
  const { camera, gl, invalidate } = useThree();
  const orbitRef = useRef<OrbitControlsImpl | null>(null);
  const pose = useMemo(() => computeAuditoriumCameraPose(report), [report]);

  const yawPitchRef = useRef({ yaw: 0, pitch: 0 });
  const seatTransitionRef = useRef(false);
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  // Walkthrough state
  const walkKeysRef = useRef<WalkKeyState>({
    forward: false,
    backward: false,
    left: false,
    right: false,
    up: false,
    down: false,
    sprint: false,
  });
  const nearestSeatRef = useRef<SeatTarget | null>(null);

  // Apply default elevated auditorium pose on initial load or reset view
  useEffect(() => {
    if (navigationMode === 'orbit') {
      const persp = camera as THREE.PerspectiveCamera;
      persp.near = pose.near;
      persp.far = pose.far;
      persp.position.set(pose.position[0], pose.position[1], pose.position[2]);
      persp.lookAt(pose.target[0], pose.target[1], pose.target[2]);
      persp.updateProjectionMatrix();

      if (orbitRef.current) {
        orbitRef.current.target.set(pose.target[0], pose.target[1], pose.target[2]);
        orbitRef.current.update();
      }
      const dx = pose.target[0] - pose.position[0];
      const dz = pose.target[2] - pose.position[2];
      onCameraYawChange?.(Math.atan2(-dx, -dz));
      invalidate();
    }
  }, [camera, pose, resetNonce, navigationMode, invalidate, onCameraYawChange]);

  // Adjust camera FOV based on zoomLevel (0.7..1.4)
  useEffect(() => {
    const persp = camera as THREE.PerspectiveCamera;
    const baseFov = 56;
    const targetFov = THREE.MathUtils.clamp(baseFov - (zoomLevel - 1) * 18, 38, 72);
    persp.fov = targetFov;
    persp.updateProjectionMatrix();
    invalidate();
  }, [camera, zoomLevel, invalidate]);

  // Handle Seated Mode Transitions
  useEffect(() => {
    if (navigationMode === 'seated' && selectedSeat) {
      seatTransitionRef.current = true;
      _seatTargetVec.set(
        selectedSeat.eyePosition[0],
        selectedSeat.eyePosition[1],
        selectedSeat.eyePosition[2],
      );

      const lookTargetVec = new THREE.Vector3(
        selectedSeat.lookTarget[0],
        selectedSeat.lookTarget[1],
        selectedSeat.lookTarget[2],
      );

      _seatLookMat.lookAt(_seatTargetVec, lookTargetVec, camera.up);
      _seatTargetQuat.setFromRotationMatrix(_seatLookMat);
      _seatEuler.setFromQuaternion(_seatTargetQuat, 'YXZ');
      yawPitchRef.current = { yaw: _seatEuler.y, pitch: _seatEuler.x };
      onCameraYawChange?.(_seatEuler.y);

      const safetyTimer = window.setTimeout(() => {
        if (seatTransitionRef.current) {
          camera.position.set(
            selectedSeat.eyePosition[0],
            selectedSeat.eyePosition[1],
            selectedSeat.eyePosition[2],
          );
          camera.quaternion.copy(_seatTargetQuat);
          camera.rotation.order = 'YXZ';
          seatTransitionRef.current = false;
          invalidate();
        }
      }, softwareGl ? 220 : 650);

      return () => {
        clearTimeout(safetyTimer);
      };
    } else {
      seatTransitionRef.current = false;
    }
  }, [navigationMode, selectedSeat, camera, invalidate, softwareGl, onCameraYawChange]);

  // Walk mode initial placement: spawn in the main central aisle looking toward screen
  useEffect(() => {
    if (navigationMode === 'walk') {
      const [cx, , cz] = report.bounds.center;
      const minY = report.bounds.min[1];
      const depth = report.dimensions.depth;

      // Start in rear elevated cross-aisle
      const walkSpawnX = cx;
      const walkSpawnZ = cz + depth * 0.32;
      const walkSpawnY = minY + Math.max(2.4, report.dimensions.height * 0.58);

      camera.position.set(walkSpawnX, walkSpawnY, walkSpawnZ);
      const lookTargetVec = new THREE.Vector3(
        anchors.screenTarget[0],
        anchors.screenTarget[1],
        anchors.screenTarget[2],
      );
      camera.lookAt(lookTargetVec);
      const euler = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
      yawPitchRef.current = { yaw: euler.y, pitch: THREE.MathUtils.clamp(euler.x, -0.6, 0.6) };
      onCameraYawChange?.(euler.y);
      invalidate();
    }
  }, [navigationMode, report, anchors.screenTarget, camera, onCameraYawChange, invalidate]);

  // Keyboard navigation for Walkthrough
  useEffect(() => {
    if (navigationMode !== 'walk') return;

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'w' || key === 'arrowup') walkKeysRef.current.forward = true;
      if (key === 's' || key === 'arrowdown') walkKeysRef.current.backward = true;
      if (key === 'a' || key === 'arrowleft') walkKeysRef.current.left = true;
      if (key === 'd' || key === 'arrowright') walkKeysRef.current.right = true;
      if (key === 'shift') walkKeysRef.current.sprint = true;

      // Press 'e' or 'enter' to sit if near a seat
      if ((key === 'e' || key === 'enter') && nearestSeatRef.current) {
        onSelectSeat(nearestSeatRef.current);
        onChangeNavigationMode?.('seated');
      }

      // Escape exits walk to orbit
      if (key === 'escape') {
        onChangeNavigationMode?.('orbit');
      }
      invalidate();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'w' || key === 'arrowup') walkKeysRef.current.forward = false;
      if (key === 's' || key === 'arrowdown') walkKeysRef.current.backward = false;
      if (key === 'a' || key === 'arrowleft') walkKeysRef.current.left = false;
      if (key === 'd' || key === 'arrowright') walkKeysRef.current.right = false;
      if (key === 'shift') walkKeysRef.current.sprint = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      walkKeysRef.current = {
        forward: false,
        backward: false,
        left: false,
        right: false,
        up: false,
        down: false,
        sprint: false,
      };
    };
  }, [navigationMode, onSelectSeat, onChangeNavigationMode, invalidate]);

  // Seated & Walk pointer drag look-around
  useEffect(() => {
    if (navigationMode === 'orbit') return;

    const dom = gl.domElement;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      seatTransitionRef.current = false;
      const currentEuler = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
      yawPitchRef.current = {
        yaw: currentEuler.y,
        pitch: THREE.MathUtils.clamp(currentEuler.x, -1.05, 1.15),
      };
      dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
      dom.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;

      const sensitivity = 0.003;
      yawPitchRef.current.yaw -= dx * sensitivity;
      yawPitchRef.current.pitch = THREE.MathUtils.clamp(
        yawPitchRef.current.pitch - dy * sensitivity,
        navigationMode === 'walk' ? -0.75 : -1.05,
        navigationMode === 'walk' ? 0.75 : 1.15,
      );
      camera.rotation.order = 'YXZ';
      camera.rotation.set(yawPitchRef.current.pitch, yawPitchRef.current.yaw, 0);
      onCameraYawChange?.(yawPitchRef.current.yaw);
      invalidate();
    };

    const onPointerUp = (e: PointerEvent) => {
      dragRef.current.active = false;
      dom.releasePointerCapture?.(e.pointerId);
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    return () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [navigationMode, gl, camera, invalidate, onCameraYawChange]);

  // Return to Screen: re-orient seated camera toward screen center
  useEffect(() => {
    if (navigationMode === 'seated' && selectedSeat && returnToScreenNonce > 0) {
      const lookTargetVec = new THREE.Vector3(
        selectedSeat.lookTarget[0],
        selectedSeat.lookTarget[1],
        selectedSeat.lookTarget[2],
      );
      _seatTargetVec.set(
        selectedSeat.eyePosition[0],
        selectedSeat.eyePosition[1],
        selectedSeat.eyePosition[2],
      );
      _seatLookMat.lookAt(_seatTargetVec, lookTargetVec, camera.up);
      _seatTargetQuat.setFromRotationMatrix(_seatLookMat);
      _seatEuler.setFromQuaternion(_seatTargetQuat, 'YXZ');
      yawPitchRef.current = { yaw: _seatEuler.y, pitch: _seatEuler.x };

      camera.rotation.order = 'YXZ';
      camera.rotation.set(_seatEuler.x, _seatEuler.y, 0);
      onCameraYawChange?.(_seatEuler.y);
      invalidate();
    }
  }, [returnToScreenNonce, navigationMode, selectedSeat, camera, invalidate, onCameraYawChange]);

  useFrame((_, delta) => {
    // 1. Walkthrough frame loop
    if (navigationMode === 'walk') {
      const keys = walkKeysRef.current;
      const isMoving = keys.forward || keys.backward || keys.left || keys.right;

      if (isMoving) {
        const speed = 3.6;
        const prev = { x: camera.position.x, y: camera.position.y, z: camera.position.z };
        const stepped = stepFirstPersonMovement(
          prev,
          yawPitchRef.current.yaw,
          keys,
          speed,
          delta,
        );

        // Slide collision resolution against seat blocks and walls
        const resolved = resolveWalkCollision(prev, stepped, anchors.colliders, 0.32);

        // Calculate stepped stadium floor elevation at current Z
        const minY = report.bounds.min[1];
        const maxY = report.bounds.max[1];
        const minZ = report.bounds.min[2];
        const maxZ = report.bounds.max[2];
        const depth = Math.max(1, maxZ - minZ);
        const height = Math.max(1, maxY - minY);
        const zNorm = THREE.MathUtils.clamp((resolved.z - (minZ + depth * 0.35)) / (depth * 0.58), 0, 1);
        const floorY = minY + zNorm * height * 0.50;
        const standingEyeY = floorY + 1.62;

        const clamped = clampPositionToAuditorium(
          { x: resolved.x, y: standingEyeY, z: resolved.z },
          report.bounds,
          0.8,
        );

        camera.position.set(clamped.x, standingEyeY, clamped.z);
        invalidate();
      }

      // Detect closest seat for interaction HUD
      let closest: SeatTarget | null = null;
      let minDistance = 2.4; // interaction radius in meters
      for (const seat of anchors.seats) {
        const dx = seat.seatCenter[0] - camera.position.x;
        const dz = seat.seatCenter[2] - camera.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < minDistance) {
          minDistance = dist;
          closest = seat;
        }
      }
      if (nearestSeatRef.current?.id !== closest?.id) {
        nearestSeatRef.current = closest;
        onNearSeatChange?.(closest);
      }
      return;
    }

    // 2. Seated mode frame loop
    if (navigationMode === 'seated' && selectedSeat) {
      if (seatTransitionRef.current) {
        const dt = Math.min(delta, 0.08);
        const lambda = softwareGl ? 14 : 8.5;
        const alpha = 1 - Math.exp(-lambda * dt);

        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          selectedSeat.eyePosition[0],
          lambda,
          dt,
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          selectedSeat.eyePosition[1],
          lambda,
          dt,
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          selectedSeat.eyePosition[2],
          lambda,
          dt,
        );

        camera.quaternion.slerp(_seatTargetQuat, alpha);

        const distSq =
          (camera.position.x - selectedSeat.eyePosition[0]) ** 2 +
          (camera.position.y - selectedSeat.eyePosition[1]) ** 2 +
          (camera.position.z - selectedSeat.eyePosition[2]) ** 2;
        const angleDiff = 1 - Math.abs(camera.quaternion.dot(_seatTargetQuat));

        if (
          distSq < (softwareGl ? 0.015 : 0.001) &&
          angleDiff < (softwareGl ? 0.01 : 0.0005)
        ) {
          camera.position.set(
            selectedSeat.eyePosition[0],
            selectedSeat.eyePosition[1],
            selectedSeat.eyePosition[2],
          );
          camera.quaternion.copy(_seatTargetQuat);
          camera.rotation.order = 'YXZ';
          seatTransitionRef.current = false;
        }
        invalidate();
      } else {
        camera.position.set(
          selectedSeat.eyePosition[0],
          selectedSeat.eyePosition[1],
          selectedSeat.eyePosition[2],
        );
      }
      return;
    }

    // 3. Orbit mode frame loop
    if (navigationMode === 'orbit') {
      const clamped = clampPositionToAuditorium(
        { x: camera.position.x, y: camera.position.y, z: camera.position.z },
        report.bounds,
        0.75,
      );
      if (
        Math.abs(clamped.x - camera.position.x) > 0.01 ||
        Math.abs(clamped.y - camera.position.y) > 0.01 ||
        Math.abs(clamped.z - camera.position.z) > 0.01
      ) {
        camera.position.set(clamped.x, clamped.y, clamped.z);
      }
    }
  });

  if (navigationMode === 'orbit') {
    return (
      <OrbitControls
        ref={orbitRef}
        makeDefault
        enableDamping={!softwareGl}
        dampingFactor={0.05}
        enablePan
        enableZoom
        rotateSpeed={0.85}
        zoomSpeed={0.9}
        panSpeed={0.65}
        minDistance={3.2}
        maxDistance={15.5}
        minPolarAngle={0.25}
        maxPolarAngle={1.48}
        target={pose.target}
        onChange={() => {
          if (orbitRef.current) {
            const dx = orbitRef.current.target.x - camera.position.x;
            const dz = orbitRef.current.target.z - camera.position.z;
            onCameraYawChange?.(Math.atan2(-dx, -dz));
          }
          invalidate();
        }}
      />
    );
  }

  return null;
}

function InspectionHelpers({
  model,
  report,
  showBounds,
  showGrid,
}: {
  model: THREE.Group;
  report: ModelInspectionReport;
  showBounds: boolean;
  showGrid: boolean;
}) {
  const { invalidate } = useThree();
  const boxHelper = useMemo(() => {
    const box = new THREE.Box3().setFromObject(model);
    return new THREE.Box3Helper(box, new THREE.Color('#ef4444'));
  }, [model]);

  useEffect(() => {
    invalidate();
  }, [showBounds, showGrid, invalidate]);

  useEffect(() => {
    return () => {
      boxHelper.dispose();
    };
  }, [boxHelper]);

  const gridSize = Math.max(12, Math.ceil(report.dimensions.maxDimension * 1.3));
  const [cx, , cz] = report.bounds.center;
  const minY = report.bounds.min[1];

  return (
    <>
      {showBounds && <primitive object={boxHelper} />}
      {showGrid && (
        <gridHelper
          args={[gridSize, 24, '#52525b', '#27272a']}
          position={[cx, minY - 0.02, cz]}
        />
      )}
    </>
  );
}

function ViewingAngleVisualizer({
  selectedSeat,
  anchors,
  visible,
}: {
  selectedSeat: SeatTarget | null;
  anchors: AuditoriumAnchors;
  visible: boolean;
}) {
  const { invalidate } = useThree();

  const lineGeometry = useMemo(() => {
    if (!visible || !selectedSeat) return null;
    const [ex, ey, ez] = selectedSeat.eyePosition;
    const { min, max } = anchors.screenInfo.bounds;
    const center = anchors.screenInfo.center;
    const screenZ = center[2] + 0.15;

    const points = [
      // Center ray
      new THREE.Vector3(ex, ey, ez),
      new THREE.Vector3(center[0], center[1], screenZ),
      // Left edge ray
      new THREE.Vector3(ex, ey, ez),
      new THREE.Vector3(min[0], center[1], screenZ),
      // Right edge ray
      new THREE.Vector3(ex, ey, ez),
      new THREE.Vector3(max[0], center[1], screenZ),
      // Top center ray
      new THREE.Vector3(ex, ey, ez),
      new THREE.Vector3(center[0], max[1], screenZ),
      // Bottom center ray
      new THREE.Vector3(ex, ey, ez),
      new THREE.Vector3(center[0], min[1], screenZ),
    ];

    return new THREE.BufferGeometry().setFromPoints(points);
  }, [visible, selectedSeat, anchors.screenInfo.bounds]);

  useEffect(() => {
    invalidate();
    return () => {
      lineGeometry?.dispose();
    };
  }, [lineGeometry, invalidate]);

  if (!visible || !selectedSeat || !lineGeometry) return null;

  return (
    <group name="ViewingAngleSightlines">
      <lineSegments geometry={lineGeometry}>
        <lineBasicMaterial color="#38bdf8" transparent opacity={0.85} />
      </lineSegments>
      <mesh position={selectedSeat.eyePosition}>
        <sphereGeometry args={[0.09, 12, 12]} />
        <meshBasicMaterial color="#38bdf8" />
      </mesh>
    </group>
  );
}

export function TheatreScene({
  model,
  report,
  anchors,
  navigationMode,
  selectedSeat,
  plannedSeatIds,
  lighting,
  showBounds,
  showGrid,
  showViewingCone,
  resetNonce,
  returnToScreenNonce,
  zoomLevel,
  softwareGl,
  onSelectSeat,
  onOccupiedSeatClick,
  onChangeNavigationMode,
  onNearSeatChange,
  onCameraYawChange,
  onContextLostChange,
}: TheatreSceneProps) {
  const pose = useMemo(() => computeAuditoriumCameraPose(report), [report]);
  const bgColor = lighting.ambientEnabled ? '#07080b' : '#030305';
  const fogDensity = Math.min(0.012, 0.2 / Math.max(report.dimensions.maxDimension, 12));

  return (
    <Canvas
      data-testid="cinevision-canvas"
      frameloop="demand"
      dpr={softwareGl ? 1 : [1, 2]}
      shadows={!softwareGl}
      camera={{
        fov: 56,
        position: pose.position,
        near: pose.near,
        far: pose.far,
      }}
      gl={{
        antialias: !softwareGl,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.15,
      }}
      onCreated={({ gl }) => {
        gl.outputColorSpace = THREE.SRGBColorSpace;
        const canvas = gl.domElement;
        canvas.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          onContextLostChange?.(true);
        });
        canvas.addEventListener('webglcontextrestored', () => {
          onContextLostChange?.(false);
        });
      }}
    >
      <color attach="background" args={[bgColor]} />
      {fogDensity > 0 && <fogExp2 attach="fog" args={[bgColor, fogDensity]} />}

      <StudioEnvironment ambientEnabled={lighting.ambientEnabled} />
      <AuditoriumLighting
        lighting={lighting}
        report={report}
        anchors={anchors}
      />

      {/* Developer Auditorium Geometry & Materials */}
      <primitive object={model} />

      {/* Cinematic Screen Curved Presentation Graphic */}
      <ScreenProjector model={model} anchors={anchors} />

      {/* Interactive Seat Selection */}
      <SeatManager
        seats={anchors.seats}
        selectedSeat={selectedSeat}
        plannedSeatIds={plannedSeatIds}
        navigationMode={navigationMode}
        onSelectSeat={onSelectSeat}
        onOccupiedSeatClick={onOccupiedSeatClick}
      />

      {/* Toggleable 3D Viewing Angle Sightlines */}
      <ViewingAngleVisualizer
        selectedSeat={selectedSeat}
        anchors={anchors}
        visible={showViewingCone && navigationMode === 'orbit'}
      />

      <InspectionHelpers
        model={model}
        report={report}
        showBounds={showBounds}
        showGrid={showGrid}
      />

      <NavigationRig
        report={report}
        anchors={anchors}
        navigationMode={navigationMode}
        selectedSeat={selectedSeat}
        resetNonce={resetNonce}
        returnToScreenNonce={returnToScreenNonce}
        zoomLevel={zoomLevel}
        softwareGl={softwareGl}
        onSelectSeat={onSelectSeat}
        onChangeNavigationMode={onChangeNavigationMode}
        onNearSeatChange={onNearSeatChange}
        onCameraYawChange={onCameraYawChange}
      />
    </Canvas>
  );
}
