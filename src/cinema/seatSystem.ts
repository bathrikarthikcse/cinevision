import * as THREE from 'three';
import type {
  ColliderBox,
  ModelInspectionReport,
  ScreenInfo,
  SeatTarget,
  SeatViewingMetrics,
} from './types';

export interface AuditoriumAnchors {
  screenTarget: [number, number, number];
  screenInfo: ScreenInfo;
  seats: SeatTarget[];
  colliders: ColliderBox[];
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

const SEAT_PATTERN = /seat|chair|recliner|armchair|bench|row_\d/i;
const COLLIDER_PATTERN = /seat|chair|recliner|armchair|bench|wall|pillar|column|railing|balustrade/i;

const _vTemp = new THREE.Vector3();

/**
 * Computes exact world-space bounds for a mesh using only the vertices
 * referenced by geometry.index (and drawRange), avoiding whole-buffer inflation
 * when multiple GLB primitives/meshes share a single POSITION accessor.
 */
function computeMeshWorldBounds(mesh: THREE.Mesh, outBox: THREE.Box3): THREE.Box3 {
  outBox.makeEmpty();
  const geom = mesh.geometry;
  if (!geom) return outBox;

  const posAttr = geom.getAttribute('position');
  if (!posAttr || posAttr.count === 0) return outBox;

  const index = geom.getIndex();
  const rangeStart = Math.max(0, geom.drawRange.start);
  const rangeCount = geom.drawRange.count;

  if (index) {
    const end = Number.isFinite(rangeCount)
      ? Math.min(index.count, rangeStart + rangeCount)
      : index.count;
    for (let i = rangeStart; i < end; i++) {
      const vi = index.getX(i);
      _vTemp.fromBufferAttribute(posAttr, vi).applyMatrix4(mesh.matrixWorld);
      outBox.expandByPoint(_vTemp);
    }
  } else {
    const end = Number.isFinite(rangeCount)
      ? Math.min(posAttr.count, rangeStart + rangeCount)
      : posAttr.count;
    for (let i = rangeStart; i < end; i++) {
      _vTemp.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
      outBox.expandByPoint(_vTemp);
    }
  }

  return outBox;
}

/**
 * Reliably locates the actual projection screen surface mesh in theatre.glb,
 * avoiding false matches on the auditorium shell ("screen wall"), stage floor,
 * black masking border, or rear projection booth.
 */
export function findScreenProjectionMesh(root: THREE.Object3D): THREE.Mesh | null {
  const meshes: Array<{ mesh: THREE.Mesh; cleanName: string; matName: string }> = [];

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const cleanName = (mesh.name || '').replace(/_/g, ' ');
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const matName = (mat?.name || '').replace(/_/g, ' ');
    meshes.push({ mesh, cleanName, matName });
  });

  // Priority 1: Explicit projection screen surface (e.g. "Curved screen ... - Projection screen, white")
  const p1 = meshes.find(
    ({ cleanName, matName }) =>
      (/projection\s*screen/i.test(cleanName) || /projection\s*screen/i.test(matName)) &&
      !/booth|shell|stage|masking/i.test(matName),
  );
  if (p1) return p1.mesh;

  // Priority 2: Curved screen / cinema screen surface excluding masking / shell / booth
  const p2 = meshes.find(
    ({ cleanName, matName }) =>
      /(curved\s*screen|cinema\s*screen)/i.test(cleanName) &&
      !/black\s*plastic|velvet\s*masking/i.test(cleanName) &&
      !/black\s*plastic|velvet\s*masking/i.test(matName),
  );
  if (p2) return p2.mesh;

  // Priority 3: Generic screen/display mesh excluding walls, floor, booth, and masking
  const p3 = meshes.find(
    ({ cleanName, matName }) =>
      /(screen|display)/i.test(cleanName) &&
      !/shell|wall|floor|stage|booth|door|seat|masking/i.test(cleanName) &&
      !/masking/i.test(matName),
  );
  return p3?.mesh ?? null;
}

/**
 * Remaps the UV coordinates of the curved projection screen mesh so its
 * front-facing surface spans [0..1] cleanly across width (X) and height (Y),
 * while side/back bevel vertices sit outside [0..1] so letterboxing shaders
 * keep the bevel matte black. Preserves geometry positions & dimensions.
 */
export function normalizeScreenFrontUVs(mesh: THREE.Mesh): boolean {
  const geom = mesh.geometry;
  if (!geom) return false;
  if (geom.userData.cinevisionNormalizedUvs) return true;

  const posAttr = geom.getAttribute('position');
  if (!posAttr || posAttr.count === 0) return false;

  const normAttr = geom.getAttribute('normal');
  const count = posAttr.count;

  // Determine front-facing vertices (normal pointing toward +Z auditorium)
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let frontCount = 0;

  for (let i = 0; i < count; i++) {
    const nz = normAttr ? normAttr.getZ(i) : 1;
    if (nz > 0.4) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      frontCount++;
    }
  }

  // Fallback to all vertices if normals are unavailable or oriented differently
  if (frontCount === 0) {
    for (let i = 0; i < count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }

  const spanX = Math.max(maxX - minX, 0.001);
  const spanY = Math.max(maxY - minY, 0.001);

  const uvArray = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const isFront = frontCount === 0 || (normAttr ? normAttr.getZ(i) > 0.4 : true);
    if (isFront) {
      const u = (posAttr.getX(i) - minX) / spanX;
      const v = (posAttr.getY(i) - minY) / spanY;
      uvArray[i * 2] = u;
      uvArray[i * 2 + 1] = v;
    } else {
      // Side/back bevels stay outside [0..1]
      uvArray[i * 2] = -2;
      uvArray[i * 2 + 1] = -2;
    }
  }

  geom.setAttribute('uv', new THREE.BufferAttribute(uvArray, 2));
  geom.attributes.uv.needsUpdate = true;
  geom.userData.cinevisionNormalizedUvs = true;
  return true;
}

/**
 * Computes architectural viewing geometry metrics from an actual 3D seat
 * relative to the actual projection screen surface.
 */
export function computeSeatViewingMetrics(
  seat: SeatTarget,
  screenInfo: ScreenInfo,
  floorMinY = 0.15,
): SeatViewingMetrics {
  const [ex, ey, ez] = seat.eyePosition;
  const [sx, sy, sz] = screenInfo.center;

  const dx = sx - ex;
  const dy = sy - ey;
  const dz = sz - ez;

  const distanceMeters = Math.round(Math.hypot(dx, dy, dz) * 100) / 100;
  const horizDist = Math.max(0.1, Math.hypot(dx, dz));

  // Horizontal angle off center axis (0° = dead center Seat 8)
  const horizontalAngleDeg =
    Math.round(THREE.MathUtils.radToDeg(Math.atan2(Math.abs(dx), Math.abs(dz))) * 10) / 10;

  // Vertical gaze angle (+ = looking up toward screen center, - = looking down)
  const verticalAngleDeg =
    Math.round(THREE.MathUtils.radToDeg(Math.atan2(dy, horizDist)) * 10) / 10;

  // Subtended horizontal FOV of the full screen width from this eye position
  const leftEdgeX = screenInfo.bounds.min[0];
  const rightEdgeX = screenInfo.bounds.max[0];
  const vecLeft = new THREE.Vector2(leftEdgeX - ex, sz - ez).normalize();
  const vecRight = new THREE.Vector2(rightEdgeX - ex, sz - ez).normalize();
  const dot = THREE.MathUtils.clamp(vecLeft.dot(vecRight), -1, 1);
  const horizontalFovSpanDeg = Math.round(THREE.MathUtils.radToDeg(Math.acos(dot)) * 10) / 10;

  const tier: 'front' | 'middle' | 'rear' =
    seat.rowNumber <= 3 ? 'front' : seat.rowNumber <= 7 ? 'middle' : 'rear';

  const lateralZone: 'left' | 'center' | 'right' =
    seat.seatNumber <= 5 ? 'left' : seat.seatNumber <= 10 ? 'center' : 'right';

  let screenVisibility = 'Full unobstructed cinema view';
  if (tier === 'front') {
    screenVisibility = 'Full panoramic fill · Steep upward gaze';
  } else if (horizontalAngleDeg > 15) {
    screenVisibility = 'Full view · Slight lateral perspective';
  } else if (tier === 'middle' && lateralZone === 'center') {
    screenVisibility = 'Optimal SMPTE reference sightline';
  }

  return {
    seatId: seat.id,
    seatName: seat.name,
    distanceMeters,
    horizontalAngleDeg,
    verticalAngleDeg,
    horizontalFovSpanDeg,
    eyeHeightMeters: Math.round((ey - floorMinY) * 100) / 100,
    tier,
    lateralZone,
    screenVisibility,
  };
}

/**
 * Extracts individual seats from a batched stadium seating mesh.
 * Handles the 150-seat layout ("150 rocker seats in 10 stepped rows of 15")
 * as well as general structured seat arrays.
 */
function extractBatchedSeats(
  mesh: THREE.Mesh,
  screenTarget: [number, number, number],
): SeatTarget[] {
  const geom = mesh.geometry;
  if (!geom) return [];

  const posAttr = geom.getAttribute('position');
  const index = geom.getIndex();
  if (!posAttr || !index) return [];

  const cleanName = (mesh.name || '').replace(/_/g, ' ');
  const match = cleanName.match(
    /(\d+)\s+(?:rocker\s+)?seats\s+in\s+(\d+)\s+(?:stepped\s+)?rows\s+of\s+(\d+)/i,
  );
  let totalSeats = 150;
  let numRows = 10;
  let seatsPerRow = 15;

  if (match) {
    totalSeats = Number.parseInt(match[1], 10);
    numRows = Number.parseInt(match[2], 10);
    seatsPerRow = Number.parseInt(match[3], 10);
  } else {
    const simpleMatch = cleanName.match(/(\d+)\s+seats/i);
    if (simpleMatch) {
      totalSeats = Number.parseInt(simpleMatch[1], 10);
      numRows = Math.max(1, Math.round(Math.sqrt(totalSeats * 0.65)));
      seatsPerRow = Math.ceil(totalSeats / numRows);
    } else {
      return [];
    }
  }

  const indicesCount = index.count;
  const indicesPerSeat = Math.floor(indicesCount / totalSeats);
  if (indicesPerSeat < 3) return [];

  const seats: SeatTarget[] = [];
  const v = new THREE.Vector3();
  mesh.updateMatrixWorld(true);

  for (let s = 0; s < totalSeats; s++) {
    const rowIdx = Math.floor(s / seatsPerRow);
    const seatInRow = (s % seatsPerRow) + 1;
    const rowLetter = String.fromCharCode(65 + Math.min(rowIdx, 25));

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    const start = s * indicesPerSeat;
    const end = Math.min(indicesCount, start + indicesPerSeat);

    for (let i = start; i < end; i++) {
      const vi = index.getX(i);
      v.fromBufferAttribute(posAttr, vi).applyMatrix4(mesh.matrixWorld);
      minX = Math.min(minX, v.x);
      maxX = Math.max(maxX, v.x);
      minY = Math.min(minY, v.y);
      maxY = Math.max(maxY, v.y);
      minZ = Math.min(minZ, v.z);
      maxZ = Math.max(maxZ, v.z);
    }

    if (minX !== Infinity) {
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      const cz = (minZ + maxZ) / 2;
      // Ergonomic seated eye height is ~0.28m above the headrest top
      const eyeY = maxY + 0.28;
      const eyeZ = cz - 0.05;

      const tier: 'vip' | 'prime' | 'standard' =
        ['I', 'J'].includes(rowLetter)
          ? 'vip'
          : ['E', 'F', 'G', 'H'].includes(rowLetter)
          ? 'prime'
          : 'standard';
      const isAccessible = rowLetter === 'A' && (seatInRow <= 2 || seatInRow >= 14);
      const isAisleSeat = seatInRow === 1 || seatInRow === 15;
      const category = isAccessible ? 'accessible' : tier;
      const price = isAccessible ? 15.0 : tier === 'vip' ? 22.0 : tier === 'prime' ? 18.5 : 15.0;
      const legroomRating = isAccessible ? 5 : tier === 'vip' ? 5 : tier === 'prime' ? 4 : 3;

      // Deterministic pre-occupied seats for commercial realism
      const OCCUPIED_SET = new Set([
        'C-7', 'C-8', 'D-6', 'D-7', 'D-8',
        'E-5', 'E-6', 'E-10', 'E-11',
        'F-8', 'F-9', 'G-7', 'G-8',
        'H-7', 'H-8', 'I-6', 'I-7'
      ]);
      const isOccupied = OCCUPIED_SET.has(`${rowLetter}-${seatInRow}`);

      seats.push({
        id: `seat-${rowLetter}-${seatInRow}`,
        name: `Row ${rowLetter} · Seat ${seatInRow}`,
        rowLetter,
        rowNumber: rowIdx + 1,
        seatNumber: seatInRow,
        meshUuid: mesh.uuid,
        seatCenter: [round3(cx), round3(cy), round3(cz)],
        bounds: {
          min: [round3(minX), round3(minY), round3(minZ)],
          max: [round3(maxX), round3(maxY), round3(maxZ)],
        },
        eyePosition: [round3(cx), round3(eyeY), round3(eyeZ)],
        lookTarget: screenTarget,
        tier,
        category,
        price,
        isOccupied,
        isAisleSeat,
        isAccessible,
        legroomRating,
      });
    }
  }

  return seats;
}

/**
 * Extracts screen look targets, screen dimensions, interactive seat eye-height poses,
 * and horizontal colliders from the loaded developer theatre GLB without
 * modifying any original geometry proportions or materials.
 */
export function extractAuditoriumAnchors(
  root: THREE.Object3D,
  report: ModelInspectionReport,
): AuditoriumAnchors {
  root.updateMatrixWorld(true);

  const [cx, , cz] = report.bounds.center;
  const [, minY, minZ] = report.bounds.min;
  const { height, depth, width } = report.dimensions;

  let screenTarget: [number, number, number] =
    depth >= width
      ? [round3(cx), round3(minY + height * 0.44), round3(minZ + depth * 0.08)]
      : [round3(report.bounds.min[0] + width * 0.08), round3(minY + height * 0.44), round3(cz)];

  const tempBox = new THREE.Box3();
  const tempCenter = new THREE.Vector3();
  const tempSize = new THREE.Vector3();

  let screenInfo: ScreenInfo = {
    meshName: null,
    center: screenTarget,
    width: 14,
    height: 6,
    aspectRatio: round3(14 / 6),
    bounds: {
      min: [screenTarget[0] - 7, screenTarget[1] - 3, screenTarget[2] - 0.5],
      max: [screenTarget[0] + 7, screenTarget[1] + 3, screenTarget[2] + 0.5],
    },
  };

  // Pass 1: locate actual projection screen surface reliably
  const screenMesh = findScreenProjectionMesh(root);
  if (screenMesh) {
    computeMeshWorldBounds(screenMesh, tempBox);
    if (!tempBox.isEmpty()) {
      tempBox.getCenter(tempCenter);
      tempBox.getSize(tempSize);
      screenTarget = [round3(tempCenter.x), round3(tempCenter.y), round3(tempCenter.z)];
      const screenW = Math.max(round3(tempSize.x), 1);
      const screenH = Math.max(round3(tempSize.y), 1);
      screenInfo = {
        meshName: screenMesh.name || 'Projection Screen',
        center: screenTarget,
        width: screenW,
        height: screenH,
        aspectRatio: round3(screenW / screenH),
        bounds: {
          min: [round3(tempBox.min.x), round3(tempBox.min.y), round3(tempBox.min.z)],
          max: [round3(tempBox.max.x), round3(tempBox.max.y), round3(tempBox.max.z)],
        },
      };
    }
  }

  // Pass 2: check for batched stadium seating meshes (e.g. theatre.glb 150-seat mesh)
  let batchedSeats: SeatTarget[] = [];
  root.traverse((obj) => {
    if (batchedSeats.length > 0) return;
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const cleanName = (mesh.name || '').replace(/_/g, ' ');
    if (
      /seat|chair|rocker/i.test(cleanName) &&
      /rows\s+of|seats/i.test(cleanName) &&
      /fabric|red/i.test(cleanName)
    ) {
      const extracted = extractBatchedSeats(mesh, screenTarget);
      if (extracted.length > 0) {
        batchedSeats = extracted;
      }
    }
  });

  if (batchedSeats.length === 0) {
    root.traverse((obj) => {
      if (batchedSeats.length > 0) return;
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const cleanName = (mesh.name || '').replace(/_/g, ' ');
      if (/seat|chair|rocker/i.test(cleanName) && /rows\s+of|seats/i.test(cleanName)) {
        const extracted = extractBatchedSeats(mesh, screenTarget);
        if (extracted.length > 0) {
          batchedSeats = extracted;
        }
      }
    });
  }

  // Pass 3: individual seat meshes or colliders
  const individualSeats: SeatTarget[] = [];
  const colliders: ColliderBox[] = [];
  const seenSeatKeys = new Set<string>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;

    const cleanMeshName = (mesh.name || '').replace(/_/g, ' ');

    computeMeshWorldBounds(mesh, tempBox);
    if (tempBox.isEmpty()) return;
    tempBox.getCenter(tempCenter);
    tempBox.getSize(tempSize);

    if (batchedSeats.length === 0 && SEAT_PATTERN.test(cleanMeshName)) {
      const seatGroupKey = `${Math.round(tempCenter.x * 2)}_${Math.round(tempCenter.z * 2)}`;

      if (!seenSeatKeys.has(seatGroupKey)) {
        seenSeatKeys.add(seatGroupKey);
        const seatHeight = Math.max(tempSize.y, 0.5);
        const eyeY = tempBox.min.y + Math.max(1.08, seatHeight * 1.05);
        const seatNum = individualSeats.length + 1;
        const rowLetter = String.fromCharCode(65 + Math.min(Math.floor((seatNum - 1) / 15), 25));
        const seatInRow = ((seatNum - 1) % 15) + 1;
        const tier: 'vip' | 'prime' | 'standard' =
          ['I', 'J'].includes(rowLetter)
            ? 'vip'
            : ['E', 'F', 'G', 'H'].includes(rowLetter)
            ? 'prime'
            : 'standard';
        const isAccessible = rowLetter === 'A' && (seatInRow <= 2 || seatInRow >= 14);
        const isAisleSeat = seatInRow === 1 || seatInRow === 15;
        const category = isAccessible ? 'accessible' : tier;
        const price = isAccessible ? 15.0 : tier === 'vip' ? 22.0 : tier === 'prime' ? 18.5 : 15.0;
        const legroomRating = isAccessible ? 5 : tier === 'vip' ? 5 : tier === 'prime' ? 4 : 3;

        individualSeats.push({
          id: `seat-${seatNum}`,
          name: mesh.name || cleanMeshName || `Seat ${seatNum}`,
          rowLetter,
          rowNumber: Math.floor((seatNum - 1) / 15) + 1,
          seatNumber: seatInRow,
          meshUuid: mesh.uuid,
          seatCenter: [round3(tempCenter.x), round3(tempCenter.y), round3(tempCenter.z)],
          bounds: {
            min: [round3(tempBox.min.x), round3(tempBox.min.y), round3(tempBox.min.z)],
            max: [round3(tempBox.max.x), round3(tempBox.max.y), round3(tempBox.max.z)],
          },
          eyePosition: [round3(tempCenter.x), round3(eyeY), round3(tempCenter.z)],
          lookTarget: screenTarget,
          tier,
          category,
          price,
          isOccupied: false,
          isAisleSeat,
          isAccessible,
          legroomRating,
        });
      }
    }

    const isWholeSpan = tempSize.x > width * 0.85 && tempSize.z > depth * 0.85;
    if (!isWholeSpan && COLLIDER_PATTERN.test(cleanMeshName)) {
      colliders.push({
        minX: tempBox.min.x,
        maxX: tempBox.max.x,
        minY: tempBox.min.y,
        maxY: tempBox.max.y,
        minZ: tempBox.min.z,
        maxZ: tempBox.max.z,
      });
    }
  });

  const seats = batchedSeats.length > 0 ? batchedSeats : individualSeats;
  return { screenTarget, screenInfo, seats, colliders };
}

/**
 * Resolves horizontal XZ collision against seat/wall collider boxes so
 * aisle walking slides smoothly around obstacles.
 */
export function resolveWalkCollision(
  prevPos: { x: number; y: number; z: number },
  nextPos: { x: number; y: number; z: number },
  colliders: ColliderBox[],
  playerRadius = 0.28,
): { x: number; y: number; z: number } {
  if (colliders.length === 0) {
    return nextPos;
  }

  let resolvedX = nextPos.x;
  let resolvedZ = nextPos.z;
  const feetY = nextPos.y - 1.3;
  const headY = nextPos.y + 0.15;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.maxY < feetY || c.minY > headY) continue;

    const exMinX = c.minX - playerRadius;
    const exMaxX = c.maxX + playerRadius;
    const exMinZ = c.minZ - playerRadius;
    const exMaxZ = c.maxZ + playerRadius;

    if (
      resolvedX > exMinX &&
      resolvedX < exMaxX &&
      resolvedZ > exMinZ &&
      resolvedZ < exMaxZ
    ) {
      const penLeft = Math.abs(resolvedX - exMinX);
      const penRight = Math.abs(exMaxX - resolvedX);
      const penTop = Math.abs(resolvedZ - exMinZ);
      const penBottom = Math.abs(exMaxZ - resolvedZ);
      const minPen = Math.min(penLeft, penRight, penTop, penBottom);

      if (minPen === penLeft) {
        resolvedX = exMinX;
      } else if (minPen === penRight) {
        resolvedX = exMaxX;
      } else if (minPen === penTop) {
        resolvedZ = exMinZ;
      } else {
        resolvedZ = exMaxZ;
      }

      if (prevPos.x <= exMinX || prevPos.x >= exMaxX) {
        resolvedX = prevPos.x <= exMinX ? Math.min(resolvedX, exMinX) : Math.max(resolvedX, exMaxX);
      }
    }
  }

  return { x: resolvedX, y: nextPos.y, z: resolvedZ };
}

export type SeatStepDirection = 'left' | 'right' | 'closer' | 'back';

/**
 * Finds the nearest available (unoccupied) adjacent seat in the given
 * direction ('left', 'right', 'closer' row, or 'back' row).
 * Skips occupied seats cleanly and falls back to closest seat number when changing rows.
 */
export function findAdjacentAvailableSeat(
  seats: SeatTarget[],
  currentSeat: SeatTarget | null,
  direction: SeatStepDirection,
): SeatTarget | null {
  if (seats.length === 0) return null;
  const available = seats.filter((s) => !s.isOccupied);
  if (available.length === 0) return null;

  if (!currentSeat) {
    return (
      available.find((s) => s.id === 'seat-E-8') ??
      available[Math.floor(available.length / 2)]
    );
  }

  if (direction === 'left' || direction === 'right') {
    const sameRow = available
      .filter((s) => s.rowNumber === currentSeat.rowNumber)
      .sort((a, b) => a.seatNumber - b.seatNumber);

    if (direction === 'left') {
      const candidates = sameRow.filter((s) => s.seatNumber < currentSeat.seatNumber);
      if (candidates.length > 0) return candidates[candidates.length - 1];
    } else {
      const candidates = sameRow.filter((s) => s.seatNumber > currentSeat.seatNumber);
      if (candidates.length > 0) return candidates[0];
    }
    return null;
  }

  // 'closer' (smaller rowNumber) or 'back' (larger rowNumber)
  const targetRowCandidates = available.filter((s) =>
    direction === 'closer'
      ? s.rowNumber < currentSeat.rowNumber
      : s.rowNumber > currentSeat.rowNumber,
  );
  if (targetRowCandidates.length === 0) return null;

  const targetRowNumber =
    direction === 'closer'
      ? Math.max(...targetRowCandidates.map((s) => s.rowNumber))
      : Math.min(...targetRowCandidates.map((s) => s.rowNumber));

  const rowSeats = targetRowCandidates.filter((s) => s.rowNumber === targetRowNumber);
  rowSeats.sort((a, b) => {
    const diffA = Math.abs(a.seatNumber - currentSeat.seatNumber);
    const diffB = Math.abs(b.seatNumber - currentSeat.seatNumber);
    if (diffA !== diffB) return diffA - diffB;
    return a.seatNumber - b.seatNumber;
  });

  return rowSeats[0] ?? null;
}

