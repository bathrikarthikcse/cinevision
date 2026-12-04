import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import {
  DEFAULT_MODEL_PATH,
  inspectSceneMetrics,
  validateGlbOrGltfBytes,
} from './modelInspector';
import { extractAuditoriumAnchors, type AuditoriumAnchors } from './seatSystem';
import type {
  ModelInspectionReport,
  ModelLoadError,
  ModelLoadProgress,
} from './types';

export interface LoadedAuditoriumAsset {
  scene: THREE.Group;
  report: ModelInspectionReport;
  anchors: AuditoriumAnchors;
  dispose: () => void;
}

function createConfiguredLoader(): { loader: GLTFLoader; draco: DRACOLoader } {
  const draco = new DRACOLoader();
  draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  return { loader, draco };
}

/**
 * Preserves the original GLB geometry, materials, textures, and colors
 * while enabling renderer shadows and sRGB texture color accuracy.
 */
function prepareAuditoriumModel(root: THREE.Group, enableShadows: boolean): void {
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;

    if (mesh.geometry && !mesh.geometry.getAttribute('normal')) {
      mesh.geometry.computeVertexNormals();
    }

    mesh.castShadow = enableShadows;
    mesh.receiveShadow = enableShadows;

    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((mat) => {
      if (!mat) return;
      const stdMat = mat as THREE.MeshStandardMaterial;
      if (stdMat.map) {
        stdMat.map.colorSpace = THREE.SRGBColorSpace;
      }
      stdMat.needsUpdate = true;
    });
  });
}

export function disposeSceneResources(root: THREE.Object3D): void {
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;

    mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((mat) => {
      if (!mat) return;
      const record = mat as unknown as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        const val = record[key];
        if (val && typeof val === 'object' && 'isTexture' in val) {
          (val as THREE.Texture).dispose();
        }
      }
      mat.dispose();
    });
  });
}

function createError(
  kind: ModelLoadError['kind'],
  title: string,
  message: string,
  url: string,
  details?: string,
): ModelLoadError {
  return { kind, title, message, url, details };
}

async function fetchWithProgress(
  url: string,
  signal: AbortSignal,
  onProgress: (progress: ModelLoadProgress) => void,
): Promise<{ buffer: ArrayBuffer; contentType: string | null }> {
  let response: Response;
  try {
    response = await fetch(url, { signal });
  } catch (err) {
    if (signal.aborted) {
      throw err;
    }
    throw createError(
      'network',
      'Unable to reach auditorium asset',
      `Network request failed while loading the theatre model from "${url}".`,
      url,
      err instanceof Error ? err.message : String(err),
    );
  }

  if (!response.ok) {
    throw createError(
      response.status === 404 ? 'not_found' : 'network',
      response.status === 404
        ? 'Auditorium model not available'
        : `HTTP ${response.status} loading auditorium`,
      response.status === 404
        ? `The default theatre model could not be found at "${url}".`
        : `Server returned status ${response.status} (${response.statusText}) while loading "${url}".`,
      url,
    );
  }

  const contentType = response.headers.get('content-type');
  const contentLengthHeader = response.headers.get('content-length');
  const totalBytes = contentLengthHeader ? Number.parseInt(contentLengthHeader, 10) : null;

  onProgress({
    loadedBytes: 0,
    totalBytes,
    percent: 15,
    stage: 'fetching',
  });

  const buffer = await response.arrayBuffer();

  onProgress({
    loadedBytes: buffer.byteLength,
    totalBytes: buffer.byteLength,
    percent: 100,
    stage: 'validating',
  });

  return { buffer, contentType };
}

function parseGltfBuffer(
  loader: GLTFLoader,
  buffer: ArrayBuffer,
  resourceBasePath: string,
): Promise<GLTF> {
  return new Promise((resolve, reject) => {
    loader.parse(buffer, resourceBasePath, resolve, reject);
  });
}

/**
 * Loads the fixed, developer-provided 3D auditorium asset from /models/theatre.glb.
 */
export async function loadDefaultAuditorium(options: {
  signal: AbortSignal;
  enableShadows: boolean;
  onProgress: (progress: ModelLoadProgress) => void;
}): Promise<LoadedAuditoriumAsset> {
  const url = DEFAULT_MODEL_PATH;

  options.onProgress({
    loadedBytes: 0,
    totalBytes: null,
    percent: null,
    stage: 'fetching',
  });

  const { buffer, contentType } = await fetchWithProgress(
    url,
    options.signal,
    options.onProgress,
  );

  options.onProgress({
    loadedBytes: buffer.byteLength,
    totalBytes: buffer.byteLength,
    percent: 100,
    stage: 'validating',
  });

  const validation = validateGlbOrGltfBytes(buffer, contentType);
  if (!validation.valid) {
    const isMissingFallback =
      contentType?.includes('text/html') || validation.reason?.includes('HTML');
    throw createError(
      isMissingFallback ? 'not_found' : 'invalid_format',
      isMissingFallback
        ? 'Auditorium model not available'
        : 'Invalid theatre GLB asset',
      isMissingFallback
        ? 'The default auditorium model has not been placed at /models/theatre.glb yet.'
        : (validation.reason ?? 'The auditorium file is not a valid GLB/GLTF asset.'),
      url,
      isMissingFallback
        ? 'Developer integration note: place the theatre.glb asset inside public/models/theatre.glb and click Retry.'
        : undefined,
    );
  }

  options.onProgress({
    loadedBytes: buffer.byteLength,
    totalBytes: buffer.byteLength,
    percent: 100,
    stage: 'parsing',
  });

  const { loader, draco } = createConfiguredLoader();
  try {
    const gltf = await parseGltfBuffer(
      loader,
      buffer,
      `${import.meta.env.BASE_URL}models/`,
    );
    options.onProgress({
      loadedBytes: buffer.byteLength,
      totalBytes: buffer.byteLength,
      percent: 100,
      stage: 'inspecting',
    });

    prepareAuditoriumModel(gltf.scene, options.enableShadows);
    const report = inspectSceneMetrics(gltf.scene, url, {
      sourceLabel: 'Main Auditorium',
      fileSizeBytes: buffer.byteLength,
      animationCount: gltf.animations.length,
      embeddedCameraCount: gltf.cameras.length,
    });
    const anchors = extractAuditoriumAnchors(gltf.scene, report);

    return {
      scene: gltf.scene,
      report,
      anchors,
      dispose: () => {
        disposeSceneResources(gltf.scene);
        draco.dispose();
      },
    };
  } catch (err) {
    draco.dispose();
    if (err && typeof err === 'object' && 'kind' in err) {
      throw err;
    }
    throw createError(
      'parse_error',
      'Failed to load auditorium geometry',
      'GLTFLoader encountered an error while decoding the theatre model.',
      url,
      err instanceof Error ? err.message : String(err),
    );
  }
}
