import {
  CameraIntrinsics,
  SatelliteLayer,
  ScenarioId,
  TemporalMode,
  UavTelemetry,
} from '../types/disaster';

const VALID_SCENARIO_IDS: ReadonlySet<string> = new Set<ScenarioId>([
  'chennai-floods-2026',
  'coastal-cyclone-surge',
  'urban-earthquake',
]);

const VALID_TEMPORAL_MODES: ReadonlySet<string> = new Set<TemporalMode>([
  'pre',
  'post',
]);

const VALID_SATELLITE_LAYERS: ReadonlySet<string> = new Set<SatelliteLayer>([
  'optical',
  'sar',
  'hyperspectral',
]);

function clampFinite(
  value: number,
  min: number,
  max: number,
  fallback: number
): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function isValidScenarioId(value: unknown): value is ScenarioId {
  return typeof value === 'string' && VALID_SCENARIO_IDS.has(value);
}

export function sanitizeScenarioId(value: unknown): ScenarioId {
  return isValidScenarioId(value) ? value : 'chennai-floods-2026';
}

export function sanitizeTemporalMode(value: unknown): TemporalMode {
  return typeof value === 'string' && VALID_TEMPORAL_MODES.has(value)
    ? (value as TemporalMode)
    : 'post';
}

export function sanitizeSatelliteLayer(value: unknown): SatelliteLayer {
  return typeof value === 'string' && VALID_SATELLITE_LAYERS.has(value)
    ? (value as SatelliteLayer)
    : 'optical';
}

/**
 * Validates and clamps UAV GNSS + gimbal orientation parameters to safe physical bounds,
 * preventing NaN/Infinity propagation through the pinhole projection engine.
 */
export function sanitizeUavTelemetry(raw: UavTelemetry): UavTelemetry {
  const normalizedYaw = Number.isFinite(raw.yawDeg)
    ? ((raw.yawDeg % 360) + 360) % 360
    : 0;

  return {
    lat: clampFinite(raw.lat, -90, 90, 13.0827),
    lon: clampFinite(raw.lon, -180, 180, 80.2707),
    altMeters: clampFinite(raw.altMeters, 5, 5000, 118),
    groundElevationM: clampFinite(raw.groundElevationM, -100, 8850, 6.4),
    rollDeg: clampFinite(raw.rollDeg, -60, 60, 0),
    pitchDeg: clampFinite(raw.pitchDeg, -90, -15, -79),
    yawDeg: normalizedYaw,
    groundSpeedMs: clampFinite(raw.groundSpeedMs, 0, 120, 18),
    frameIndex: Number.isFinite(raw.frameIndex) && raw.frameIndex >= 0
      ? Math.floor(raw.frameIndex)
      : 0,
    timestamp: typeof raw.timestamp === 'string' && raw.timestamp.trim().length > 0
      ? raw.timestamp.slice(0, 64)
      : '00:00:00 IST',
  };
}

/**
 * Validates and clamps physical camera intrinsic parameters to positive finite bounds.
 */
export function sanitizeCameraIntrinsics(
  raw: CameraIntrinsics
): CameraIntrinsics {
  const imageWidthPx = clampFinite(raw.imageWidthPx, 64, 8192, 640);
  const imageHeightPx = clampFinite(raw.imageHeightPx, 64, 8192, 400);

  return {
    focalLengthMm: clampFinite(raw.focalLengthMm, 1, 500, 8.8),
    sensorWidthMm: clampFinite(raw.sensorWidthMm, 1, 100, 13.2),
    sensorHeightMm: clampFinite(raw.sensorHeightMm, 1, 100, 8.25),
    imageWidthPx,
    imageHeightPx,
    cx: clampFinite(raw.cx, 0, imageWidthPx, imageWidthPx / 2),
    cy: clampFinite(raw.cy, 0, imageHeightPx, imageHeightPx / 2),
  };
}
