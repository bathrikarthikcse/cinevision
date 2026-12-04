export type NavigationMode = 'orbit' | 'seated' | 'walk';

export type TheatreDrawerTab =
  | 'none'
  | 'picker'
  | 'seats'
  | 'compare'
  | 'info';

export interface LightingConfig {
  ambientEnabled: boolean;
  screenAccentIntensity: number; // 0.0 to 2.0 (default 1.0)
}

export type ModelLoadStatus = 'idle' | 'loading' | 'loaded' | 'error';

export type ModelErrorKind = 'not_found' | 'invalid_format' | 'network' | 'parse_error';

export interface ModelLoadProgress {
  loadedBytes: number;
  totalBytes: number | null;
  percent: number | null;
  stage: 'fetching' | 'validating' | 'parsing' | 'inspecting';
}

export interface ModelLoadError {
  kind: ModelErrorKind;
  title: string;
  message: string;
  url: string;
  details?: string;
}

export type SeatCategory = 'standard' | 'prime' | 'vip' | 'accessible';

export type RecommendationObjective =
  | 'best_overall'
  | 'best_center'
  | 'best_distance'
  | 'best_front'
  | 'best_rear'
  | 'best_aisle'
  | 'best_group'
  | 'best_accessible';

export interface UserSeatPreferences {
  centerWeight: number; // 0.0 to 1.0 (default 0.5)
  distancePreference: 'front' | 'middle' | 'rear' | 'balanced'; // default 'balanced'
  aisleWeight: number; // 0.0 to 1.0 (default 0.2)
  groupSize: number; // 1 to 6 (default 2)
  prioritizeAccessibility: boolean; // default false
}

export interface SeatScoringBreakdown {
  compositeScore: number; // 0 - 100
  distanceScore: number; // 0 - 100
  centerednessScore: number; // 0 - 100
  gazeComfortScore: number; // 0 - 100
  fovImmersionScore: number; // 0 - 100
  accessScore: number; // 0 - 100
  grade: 'A+' | 'A' | 'B+' | 'B' | 'C';
}

export interface SeatRecommendation {
  seat: SeatTarget;
  metrics: SeatViewingMetrics;
  score: SeatScoringBreakdown;
  primaryObjective: RecommendationObjective;
  advantages: string[];
  limitations: string[];
  rank: number;
}

export interface ContiguousSeatGroup {
  id: string;
  seats: SeatTarget[];
  rowLetter: string;
  rowNumber: number;
  startSeat: number;
  endSeat: number;
  averageScore: number;
  totalPrice: number;
  grade: 'A+' | 'A' | 'B+' | 'B' | 'C';
}

export interface SeatTarget {
  id: string;
  name: string;
  rowLetter: string;
  rowNumber: number;
  seatNumber: number;
  meshUuid: string;
  seatCenter: [number, number, number];
  bounds: {
    min: [number, number, number];
    max: [number, number, number];
  };
  eyePosition: [number, number, number];
  lookTarget: [number, number, number];
  price?: number;
  tier?: 'standard' | 'prime' | 'vip';
  category?: SeatCategory;
  isOccupied?: boolean;
  isAisleSeat?: boolean;
  isAccessible?: boolean;
  legroomRating?: number;
}

export interface ScreenInfo {
  meshName: string | null;
  center: [number, number, number];
  width: number;
  height: number;
  aspectRatio: number;
  bounds: {
    min: [number, number, number];
    max: [number, number, number];
  };
}

export interface SeatViewingMetrics {
  seatId: string;
  seatName: string;
  distanceMeters: number;
  horizontalAngleDeg: number;
  verticalAngleDeg: number;
  horizontalFovSpanDeg: number;
  eyeHeightMeters: number;
  tier: 'front' | 'middle' | 'rear';
  lateralZone: 'left' | 'center' | 'right';
  screenVisibility: string;
}

export interface ColliderBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface ModelInspectionReport {
  sourceUrl: string;
  sourceLabel: string;
  fileSizeBytes: number | null;
  dimensions: {
    width: number;
    height: number;
    depth: number;
    maxDimension: number;
  };
  bounds: {
    min: [number, number, number];
    max: [number, number, number];
    center: [number, number, number];
  };
  orientation: {
    longestAxis: 'X' | 'Y' | 'Z';
    forwardAxisHint: '-Z' | '+Z' | '-X' | '+X';
    groundedOffsetY: number;
    scaleClass: 'architectural' | 'large-venue' | 'miniature-or-normalized';
  };
  hierarchy: {
    meshCount: number;
    materialCount: number;
    vertexCount: number;
    triangleCount: number;
    animationCount: number;
    embeddedCameraCount: number;
    embeddedLightCount: number;
  };
  detectedNodes: {
    screenCandidates: string[];
    seatSampleCount: number;
    seatSampleNames: string[];
  };
}

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
  near: number;
  far: number;
  walkSpeed: number;
  eyeHeight: number;
}
