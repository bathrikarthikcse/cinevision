import * as THREE from 'three';
import type { CameraPose, ModelInspectionReport } from './types';

export const DEFAULT_MODEL_PATH =
  typeof import.meta !== 'undefined' && (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL
    ? `${(import.meta as unknown as { env: { BASE_URL: string } }).env.BASE_URL}models/theatre.glb`
    : '/models/theatre.glb';

const GLB_MAGIC = 0x46546c67; // "glTF" little-endian

export interface ValidationResult {
  valid: boolean;
  format?: 'glb' | 'gltf';
  reason?: string;
}

/**
 * Validates raw fetched/uploaded bytes before invoking GLTFLoader.parse.
 * Prevents Vite's SPA HTML fallback (200 OK text/html) from causing an
 * opaque JSON syntax crash when /models/theatre.glb is not yet present.
 */
export function validateGlbOrGltfBytes(
  buffer: ArrayBuffer,
  contentType?: string | null,
): ValidationResult {
  if (contentType && /text\/html/i.test(contentType)) {
    return {
      valid: false,
      reason:
        'Server returned an HTML document instead of a binary GLB file. Verify that theatre.glb exists at this path.',
    };
  }

  if (buffer.byteLength < 12) {
    return {
      valid: false,
      reason: `File is too small (${buffer.byteLength} bytes) to be a valid GLB/GLTF asset.`,
    };
  }

  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  if (magic === GLB_MAGIC) {
    const version = view.getUint32(4, true);
    if (version !== 2 && version !== 1) {
      return {
        valid: false,
        reason: `Unsupported GLB container version (${version}). Expected GLTF v2 binary.`,
      };
    }
    return { valid: true, format: 'glb' };
  }

  // Peek first 512 bytes to detect HTML fallback or JSON glTF
  const headSlice = new Uint8Array(buffer, 0, Math.min(512, buffer.byteLength));
  const headText = new TextDecoder('utf-8', { fatal: false }).decode(headSlice).trimStart();

  if (headText.startsWith('<!doctype') || headText.startsWith('<!DOCTYPE') || headText.startsWith('<html')) {
    return {
      valid: false,
      reason:
        'Server returned the application HTML page instead of theatre.glb. Place your model inside public/models/theatre.glb.',
    };
  }

  if (headText.startsWith('{')) {
    try {
      const fullText = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
      const parsed = JSON.parse(fullText) as { asset?: { version?: string } };
      if (parsed && typeof parsed === 'object' && parsed.asset?.version) {
        return { valid: true, format: 'gltf' };
      }
      return {
        valid: false,
        reason: 'JSON file does not contain a valid glTF "asset.version" header.',
      };
    } catch {
      return {
        valid: false,
        reason: 'File starts with "{" but is not valid glTF JSON.',
      };
    }
  }

  return {
    valid: false,
    reason: 'Unrecognized binary header. Expected a valid .glb (glTF binary) or .gltf asset.',
  };
}

function roundDim(val: number): number {
  return Math.round(val * 100) / 100;
}

/**
 * Inspects a loaded Three.js scene graph without altering its geometry or materials.
 */
export function inspectSceneMetrics(
  root: THREE.Object3D,
  sourceUrl: string,
  options?: {
    sourceLabel?: string;
    fileSizeBytes?: number | null;
    animationCount?: number;
    embeddedCameraCount?: number;
  },
): ModelInspectionReport {
  root.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(root);
  const isEmpty = box.isEmpty();

  const minVec = isEmpty ? new THREE.Vector3(-5, 0, -5) : box.min;
  const maxVec = isEmpty ? new THREE.Vector3(5, 4, 5) : box.max;
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();

  if (isEmpty) {
    size.set(10, 4, 10);
    center.set(0, 2, 0);
  } else {
    box.getSize(size);
    box.getCenter(center);
  }

  let meshCount = 0;
  let vertexCount = 0;
  let triangleCount = 0;
  let embeddedLightCount = 0;
  const uniqueMaterials = new Set<THREE.Material>();
  const screenCandidates: string[] = [];
  const seatSampleNames: string[] = [];
  let seatSampleCount = 0;

  root.traverse((obj) => {
    const name = obj.name?.trim() ?? '';

    if ((obj as THREE.Light).isLight) {
      embeddedLightCount += 1;
    }

    if (name && /screen|projection|cinema_screen|display|canvas/i.test(name)) {
      if (screenCandidates.length < 12) {
        screenCandidates.push(name);
      }
    }

    if (name && /seat|chair|bench|recliner|armchair|row_\d/i.test(name)) {
      seatSampleCount += 1;
      if (seatSampleNames.length < 8) {
        seatSampleNames.push(name);
      }
    }

    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      meshCount += 1;

      if (mesh.geometry) {
        const posAttr = mesh.geometry.getAttribute('position');
        if (posAttr) {
          vertexCount += posAttr.count;
          const index = mesh.geometry.getIndex();
          triangleCount += index ? Math.floor(index.count / 3) : Math.floor(posAttr.count / 3);
        }
      }

      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => {
          if (m) uniqueMaterials.add(m);
        });
      } else if (mesh.material) {
        uniqueMaterials.add(mesh.material);
      }
    }
  });

  const maxDimension = Math.max(size.x, size.y, size.z, 0.01);
  let longestAxis: 'X' | 'Y' | 'Z' = 'Z';
  if (size.x >= size.y && size.x >= size.z) {
    longestAxis = 'X';
  } else if (size.y >= size.x && size.y >= size.z) {
    longestAxis = 'Y';
  }

  const forwardAxisHint: '-Z' | '+Z' | '-X' | '+X' =
    longestAxis === 'X' ? '-X' : '-Z';

  let scaleClass: ModelInspectionReport['orientation']['scaleClass'] = 'architectural';
  if (maxDimension > 60) {
    scaleClass = 'large-venue';
  } else if (maxDimension < 4) {
    scaleClass = 'miniature-or-normalized';
  }

  return {
    sourceUrl,
    sourceLabel: options?.sourceLabel ?? sourceUrl,
    fileSizeBytes: options?.fileSizeBytes ?? null,
    dimensions: {
      width: roundDim(size.x),
      height: roundDim(size.y),
      depth: roundDim(size.z),
      maxDimension: roundDim(maxDimension),
    },
    bounds: {
      min: [roundDim(minVec.x), roundDim(minVec.y), roundDim(minVec.z)],
      max: [roundDim(maxVec.x), roundDim(maxVec.y), roundDim(maxVec.z)],
      center: [roundDim(center.x), roundDim(center.y), roundDim(center.z)],
    },
    orientation: {
      longestAxis,
      forwardAxisHint,
      groundedOffsetY: roundDim(minVec.y),
      scaleClass,
    },
    hierarchy: {
      meshCount,
      materialCount: uniqueMaterials.size,
      vertexCount,
      triangleCount,
      animationCount: options?.animationCount ?? 0,
      embeddedCameraCount: options?.embeddedCameraCount ?? 0,
      embeddedLightCount,
    },
    detectedNodes: {
      screenCandidates,
      seatSampleCount,
      seatSampleNames,
    },
  };
}

/**
 * Computes an optimal starting camera pose inside or framing the inspected theatre.
 * Positions camera in the rear elevated viewing aisle looking down across all rows toward the screen.
 */
export function computeAuditoriumCameraPose(report: ModelInspectionReport): CameraPose {
  const { width, height, depth, maxDimension } = report.dimensions;
  const [cx, , cz] = report.bounds.center;
  const [, minY] = report.bounds.min;

  // Place camera in the rear elevated cross-aisle looking down across all rows of seats toward screen
  let posX = cx;
  let posZ = cz;
  let targetX = cx;
  let targetZ = cz;

  if (depth >= width) {
    posZ = cz + depth * 0.40;
    targetZ = cz - depth * 0.12;
  } else {
    posX = cx + width * 0.40;
    targetX = cx - width * 0.12;
  }

  // In stadium-stepped cinemas, the rear floor is elevated;
  // position camera comfortably above rear headrests and below the ceiling
  const posY = minY + Math.max(2.2, height * 0.62);
  const targetY = minY + Math.max(1.8, height * 0.36);

  const near = 0.08;
  const far = Math.max(200, Math.round(maxDimension * 10));
  const walkSpeed = 3.5;

  return {
    position: [roundDim(posX), roundDim(posY), roundDim(posZ)],
    target: [roundDim(targetX), roundDim(targetY), roundDim(targetZ)],
    near,
    far,
    walkSpeed,
    eyeHeight: roundDim(posY),
  };
}

/**
 * Clamps a 3D position inside the auditorium envelope so orbit and seated views
 * never pass through walls, ceiling, or the stepped stadium floor.
 */
export function clampPositionToAuditorium(
  pos: { x: number; y: number; z: number },
  bounds: { min: [number, number, number]; max: [number, number, number] },
  margin = 0.65,
): { x: number; y: number; z: number } {
  const [minX, minY, minZ] = bounds.min;
  const [maxX, maxY, maxZ] = bounds.max;

  const safeMinX = minX + margin;
  const safeMaxX = maxX - margin;
  const safeMinZ = minZ + margin;
  const safeMaxZ = maxZ - margin;
  const safeMaxY = maxY - Math.max(0.4, margin * 0.6);

  // Stadium seating rises towards rear (+Z)
  const depth = Math.max(1, maxZ - minZ);
  const height = Math.max(1, maxY - minY);
  const zNormalized = Math.max(0, Math.min(1, (pos.z - (minZ + depth * 0.35)) / (depth * 0.58)));
  const estimatedFloorY = minY + zNormalized * height * 0.50;
  const safeMinY = Math.max(minY + 0.45, estimatedFloorY + 0.35);

  return {
    x: Math.min(safeMaxX, Math.max(safeMinX, pos.x)),
    y: Math.min(safeMaxY, Math.max(safeMinY, pos.y)),
    z: Math.min(safeMaxZ, Math.max(safeMinZ, pos.z)),
  };
}

export interface WalkKeyState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  sprint: boolean;
}

/**
 * Pure first-person movement step along the horizontal look plane.
 */
export function stepFirstPersonMovement(
  pos: { x: number; y: number; z: number },
  yawRadians: number,
  keys: WalkKeyState,
  speed: number,
  deltaSeconds: number,
): { x: number; y: number; z: number } {
  const moveForward = Number(keys.forward) - Number(keys.backward);
  const moveRight = Number(keys.right) - Number(keys.left);
  const moveVertical = Number(keys.up) - Number(keys.down);

  if (moveForward === 0 && moveRight === 0 && moveVertical === 0) {
    return pos;
  }

  // Forward direction in Three.js for camera yaw (yaw=0 looks toward -Z)
  const forwardX = -Math.sin(yawRadians);
  const forwardZ = -Math.cos(yawRadians);
  const rightX = Math.cos(yawRadians);
  const rightZ = -Math.sin(yawRadians);

  let dx = forwardX * moveForward + rightX * moveRight;
  let dz = forwardZ * moveForward + rightZ * moveRight;
  const horizontalLen = Math.hypot(dx, dz);
  if (horizontalLen > 0) {
    dx /= horizontalLen;
    dz /= horizontalLen;
  }

  const multiplier = keys.sprint ? 1.85 : 1.0;
  const dist = speed * multiplier * Math.min(deltaSeconds, 0.1);

  return {
    x: pos.x + dx * dist,
    y: pos.y + moveVertical * dist * 0.65,
    z: pos.z + dz * dist,
  };
}
