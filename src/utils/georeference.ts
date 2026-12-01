import {
  CameraIntrinsics,
  GroundCoordinate,
  UavTelemetry,
} from '../types/disaster';
import {
  sanitizeCameraIntrinsics,
  sanitizeUavTelemetry,
} from './validation';

/** WGS-84 semi-major axis in meters */
const WGS84_EARTH_RADIUS_M = 6378137.0;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/**
 * Default calibrated EO gimbal camera intrinsics (1-inch CMOS, 8.8mm lens, 640x400 stream).
 */
export const DEFAULT_CAMERA_INTRINSICS: CameraIntrinsics = {
  focalLengthMm: 8.8,
  sensorWidthMm: 13.2,
  sensorHeightMm: 8.25,
  imageWidthPx: 640,
  imageHeightPx: 400,
  cx: 320.0,
  cy: 200.0,
};

/**
 * Converts local tangent-plane East/North metric offsets (meters) around a reference
 * WGS-84 latitude/longitude into target latitude/longitude.
 */
export function enuOffsetToLatLon(
  refLat: number,
  refLon: number,
  eastMeters: number,
  northMeters: number
): { lat: number; lon: number } {
  const safeLat = Number.isFinite(refLat) ? Math.max(-89.9, Math.min(89.9, refLat)) : 13.0827;
  const safeLon = Number.isFinite(refLon) ? Math.max(-180, Math.min(180, refLon)) : 80.2707;
  const safeE = Number.isFinite(eastMeters) ? eastMeters : 0;
  const safeN = Number.isFinite(northMeters) ? northMeters : 0;

  const cosLat = Math.max(0.0001, Math.cos(safeLat * DEG_TO_RAD));
  const dLat = (safeN / WGS84_EARTH_RADIUS_M) * RAD_TO_DEG;
  const dLon = (safeE / (WGS84_EARTH_RADIUS_M * cosLat)) * RAD_TO_DEG;
  return {
    lat: Math.max(-90, Math.min(90, safeLat + dLat)),
    lon: Math.max(-180, Math.min(180, safeLon + dLon)),
  };
}

/**
 * Converts a target WGS-84 latitude/longitude to local tangent-plane East/North
 * metric offsets (meters) relative to a reference latitude/longitude.
 */
export function latLonToEnuOffset(
  refLat: number,
  refLon: number,
  targetLat: number,
  targetLon: number
): { eastMeters: number; northMeters: number } {
  const cosLat = Math.max(0.0001, Math.cos(refLat * DEG_TO_RAD));
  const northMeters = (targetLat - refLat) * DEG_TO_RAD * WGS84_EARTH_RADIUS_M;
  const eastMeters =
    (targetLon - refLon) * DEG_TO_RAD * WGS84_EARTH_RADIUS_M * cosLat;
  return { eastMeters, northMeters };
}

/**
 * Real Pinhole Camera Georeferencing Engine:
 * Converts a 2D bounding-box pixel centre (u, v) in the UAV camera frame into
 * estimated real-world WGS-84 ground coordinates (Lat, Lon, Alt) using:
 *   1. Pinhole intrinsic normalization (focal length, sensor size, principal point cx, cy)
 *   2. 3D gimbal orientation rotation (Roll, Pitch from nadir, Yaw heading)
 *   3. Ray-plane intersection with local terrain elevation
 *   4. Tangent-plane ENU to WGS-84 geodesic conversion
 *
 * Pitch convention: -90° = straight nadir down, -78° = tilted 12° forward along heading.
 * Yaw convention: 0° = North, 90° = East, 180° = South, 270° = West.
 */
export function georeferencePixelToGround(
  u: number,
  v: number,
  rawTelemetry: UavTelemetry,
  rawIntrinsics: CameraIntrinsics
): GroundCoordinate {
  const telemetry = sanitizeUavTelemetry(rawTelemetry);
  const intrinsics = sanitizeCameraIntrinsics(rawIntrinsics);
  const safeU = Number.isFinite(u)
    ? Math.max(-intrinsics.imageWidthPx, Math.min(intrinsics.imageWidthPx * 2, u))
    : intrinsics.cx;
  const safeV = Number.isFinite(v)
    ? Math.max(-intrinsics.imageHeightPx, Math.min(intrinsics.imageHeightPx * 2, v))
    : intrinsics.cy;

  // 1. Focal lengths in pixels from physical focal length & sensor dimensions
  const fxPx = (intrinsics.focalLengthMm / intrinsics.sensorWidthMm) * intrinsics.imageWidthPx;
  const fyPx = (intrinsics.focalLengthMm / intrinsics.sensorHeightMm) * intrinsics.imageHeightPx;

  // Normalized pinhole camera coordinates
  const xCam = (safeU - intrinsics.cx) / fxPx;
  const yCam = (safeV - intrinsics.cy) / fyPx;

  // Map camera axes to level aircraft frame (Right = +X, Forward = +Y, Up = +Z)
  // At pure nadir (-90 deg pitch, 0 roll): +xCam -> Right, -yCam -> Forward, +zCam(1) -> Down (-Z)
  const r0 = xCam;
  const f0 = -yCam;
  const u0 = -1.0;

  // 2. Apply gimbal Pitch tilt relative to nadir (pitchDeg = -90 => tilt = 0)
  const tiltRad = (90.0 + telemetry.pitchDeg) * DEG_TO_RAD;
  const cosT = Math.cos(tiltRad);
  const sinT = Math.sin(tiltRad);
  const r1 = r0;
  const f1 = f0 * cosT - u0 * sinT;
  const u1 = f0 * sinT + u0 * cosT;

  // 3. Apply Roll rotation around Forward axis
  const rollRad = telemetry.rollDeg * DEG_TO_RAD;
  const cosR = Math.cos(rollRad);
  const sinR = Math.sin(rollRad);
  const r2 = r1 * cosR + u1 * sinR;
  const f2 = f1;
  const u2 = -r1 * sinR + u1 * cosR;

  // 4. Apply Yaw rotation (compass heading clockwise from North) into world ENU
  const yawRad = telemetry.yawDeg * DEG_TO_RAD;
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);
  const rayEast = r2 * cosY + f2 * sinY;
  const rayNorth = -r2 * sinY + f2 * cosY;
  const rayUp = u2;

  // 5. Intersect downward ray with terrain ground plane (height AGL = altMeters)
  const heightAgl = Math.max(5.0, telemetry.altMeters);
  const clampedRayUp = Math.min(-0.08, rayUp); // Prevent horizon blow-up
  const lambda = -heightAgl / clampedRayUp;

  const eastOffsetM = lambda * rayEast;
  const northOffsetM = lambda * rayNorth;
  const slantRangeM = Math.sqrt(
    eastOffsetM * eastOffsetM + northOffsetM * northOffsetM + heightAgl * heightAgl
  );

  // 6. Convert ENU metric offset to WGS-84 coordinates
  const { lat, lon } = enuOffsetToLatLon(
    telemetry.lat,
    telemetry.lon,
    eastOffsetM,
    northOffsetM
  );

  return {
    lat,
    lon,
    altMeters: telemetry.groundElevationM,
    eastOffsetM,
    northOffsetM,
    slantRangeM,
  };
}

/**
 * Exact inverse of georeferencePixelToGround:
 * Projects a real-world ground point (lat, lon, groundElevation) into 2D canvas pixel coordinates (u, v)
 * given the current UAV telemetry pose and camera intrinsics.
 */
export function projectGroundToPixel(
  targetLat: number,
  targetLon: number,
  telemetry: UavTelemetry,
  intrinsics: CameraIntrinsics
): { u: number; v: number; inFront: boolean; metersPerPx: number } {
  const { eastMeters, northMeters } = latLonToEnuOffset(
    telemetry.lat,
    telemetry.lon,
    targetLat,
    targetLon
  );
  const upMeters = -Math.max(5.0, telemetry.altMeters);

  // Inverse Yaw (world ENU -> aircraft heading frame)
  const yawRad = telemetry.yawDeg * DEG_TO_RAD;
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);
  const r2 = eastMeters * cosY - northMeters * sinY;
  const f2 = eastMeters * sinY + northMeters * cosY;
  const u2 = upMeters;

  // Inverse Roll
  const rollRad = telemetry.rollDeg * DEG_TO_RAD;
  const cosR = Math.cos(rollRad);
  const sinR = Math.sin(rollRad);
  const r1 = r2 * cosR - u2 * sinR;
  const f1 = f2;
  const u1 = r2 * sinR + u2 * cosR;

  // Inverse Pitch tilt from nadir
  const tiltRad = (90.0 + telemetry.pitchDeg) * DEG_TO_RAD;
  const cosT = Math.cos(tiltRad);
  const sinT = Math.sin(tiltRad);
  const r0 = r1;
  const f0 = f1 * cosT + u1 * sinT;
  const u0 = -f1 * sinT + u1 * cosT;

  // Optical depth along camera +Z axis is -u0
  const depth = -u0;
  if (depth <= 1.0) {
    return { u: -9999, v: -9999, inFront: false, metersPerPx: 1 };
  }

  const xCam = r0 / depth;
  const yCam = -f0 / depth;

  const fxPx = (intrinsics.focalLengthMm / intrinsics.sensorWidthMm) * intrinsics.imageWidthPx;
  const fyPx = (intrinsics.focalLengthMm / intrinsics.sensorHeightMm) * intrinsics.imageHeightPx;

  const u = intrinsics.cx + xCam * fxPx;
  const v = intrinsics.cy + yCam * fyPx;
  const metersPerPx = depth / fxPx;

  return { u, v, inFront: true, metersPerPx };
}

/**
 * Projects the four corners of the UAV camera frame onto the ground plane to render
 * the live camera FOV footprint polygon on the Leaflet GIS map.
 */
export function computeCameraFootprint(
  telemetry: UavTelemetry,
  intrinsics: CameraIntrinsics
): [number, number][] {
  const corners: [number, number][] = [
    [0, 0],
    [intrinsics.imageWidthPx, 0],
    [intrinsics.imageWidthPx, intrinsics.imageHeightPx],
    [0, intrinsics.imageHeightPx],
  ];

  return corners.map(([u, v]) => {
    const g = georeferencePixelToGround(u, v, telemetry, intrinsics);
    return [g.lat, g.lon];
  });
}
