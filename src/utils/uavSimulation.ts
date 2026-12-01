import {
  CameraIntrinsics,
  DisasterScenario,
  ScenarioId,
  UavCanvasDetection,
  UavDetectionClass,
  UavTelemetry,
} from '../types/disaster';
import {
  DEFAULT_CAMERA_INTRINSICS,
  enuOffsetToLatLon,
  georeferencePixelToGround,
  projectGroundToPixel,
} from './georeference';

export interface ProceduralTarget {
  id: string;
  detectionClass: UavDetectionClass;
  label: string;
  baseConfidence: number;
  /** Offset in meters (East, North) from the scenario patrol anchor */
  eastM: number;
  northM: number;
  /** Physical footprint dimensions in meters for realistic rendering & bbox sizing */
  widthM: number;
  lengthM: number;
  headingDeg: number;
}

export interface ProceduralProp {
  kind: 'building_intact' | 'water_patch' | 'road_segment' | 'debris_patch' | 'tree_cluster';
  eastM: number;
  northM: number;
  widthM: number;
  lengthM: number;
  headingDeg: number;
}

export interface ScenarioUavWorld {
  anchorLat: number;
  anchorLon: number;
  groundElevationM: number;
  baseAltM: number;
  loopRadiusEastM: number;
  loopRadiusNorthM: number;
  loopDurationSec: number;
  theme: 'flood' | 'cyclone' | 'earthquake';
  targets: ProceduralTarget[];
  props: ProceduralProp[];
}

const SCENARIO_WORLDS: Record<ScenarioId, ScenarioUavWorld> = {
  'chennai-floods-2026': {
    anchorLat: 12.9845,
    anchorLon: 80.2215,
    groundElevationM: 6.4,
    baseAltM: 118,
    loopRadiusEastM: 145,
    loopRadiusNorthM: 105,
    loopDurationSec: 44,
    theme: 'flood',
    targets: [
      {
        id: 'UAV-FLD-P01',
        detectionClass: 'Person',
        label: 'Stranded Rooftop Group (4)',
        baseConfidence: 96.2,
        eastM: 132,
        northM: 28,
        widthM: 6.5,
        lengthM: 6.5,
        headingDeg: 15,
      },
      {
        id: 'UAV-FLD-V01',
        detectionClass: 'Vehicle',
        label: 'Submerged City Bus',
        baseConfidence: 94.8,
        eastM: 58,
        northM: 98,
        widthM: 4.5,
        lengthM: 11.5,
        headingDeg: 92,
      },
      {
        id: 'UAV-FLD-R01',
        detectionClass: 'Blocked_Road',
        label: 'Flooded Arterial (1.6m Depth)',
        baseConfidence: 93.4,
        eastM: -42,
        northM: 94,
        widthM: 26,
        lengthM: 13,
        headingDeg: 85,
      },
      {
        id: 'UAV-FLD-B01',
        detectionClass: 'Damaged_Building',
        label: 'Compound Wall & Ground Collapse',
        baseConfidence: 91.7,
        eastM: -138,
        northM: 22,
        widthM: 18,
        lengthM: 15,
        headingDeg: 10,
      },
      {
        id: 'UAV-FLD-P02',
        detectionClass: 'Person',
        label: 'Civilians on Inflatable Raft (3)',
        baseConfidence: 95.1,
        eastM: -95,
        northM: -78,
        widthM: 6.0,
        lengthM: 6.0,
        headingDeg: 40,
      },
      {
        id: 'UAV-FLD-V02',
        detectionClass: 'Vehicle',
        label: 'Stranded Emergency Ambulance',
        baseConfidence: 92.6,
        eastM: 18,
        northM: -102,
        widthM: 4.2,
        lengthM: 7.4,
        headingDeg: 100,
      },
      {
        id: 'UAV-FLD-B02',
        detectionClass: 'Damaged_Building',
        label: 'Flooded 33kV Substation Roof',
        baseConfidence: 90.8,
        eastM: 118,
        northM: -68,
        widthM: 17,
        lengthM: 14,
        headingDeg: 25,
      },
      {
        id: 'UAV-FLD-R02',
        detectionClass: 'Blocked_Road',
        label: 'Culvert Washout Segment',
        baseConfidence: 94.0,
        eastM: 148,
        northM: -15,
        widthM: 22,
        lengthM: 12,
        headingDeg: 8,
      },
    ],
    props: [
      { kind: 'road_segment', eastM: 0, northM: 96, widthM: 380, lengthM: 14, headingDeg: 0 },
      { kind: 'road_segment', eastM: 0, northM: -98, widthM: 380, lengthM: 13, headingDeg: 0 },
      { kind: 'road_segment', eastM: 145, northM: 0, widthM: 13, lengthM: 260, headingDeg: 0 },
      { kind: 'road_segment', eastM: -140, northM: 0, widthM: 13, lengthM: 260, headingDeg: 0 },
      { kind: 'water_patch', eastM: -20, northM: 88, widthM: 140, lengthM: 75, headingDeg: 12 },
      { kind: 'water_patch', eastM: 90, northM: -45, widthM: 135, lengthM: 85, headingDeg: -15 },
      { kind: 'water_patch', eastM: -105, northM: -55, widthM: 115, lengthM: 80, headingDeg: 20 },
      { kind: 'building_intact', eastM: 92, northM: 52, widthM: 22, lengthM: 16, headingDeg: 5 },
      { kind: 'building_intact', eastM: 168, northM: 58, widthM: 24, lengthM: 18, headingDeg: 0 },
      { kind: 'building_intact', eastM: 10, northM: 56, widthM: 26, lengthM: 16, headingDeg: 2 },
      { kind: 'building_intact', eastM: -88, northM: 56, widthM: 20, lengthM: 18, headingDeg: 0 },
      { kind: 'building_intact', eastM: -175, northM: -20, widthM: 24, lengthM: 18, headingDeg: 8 },
      { kind: 'building_intact', eastM: -35, northM: -58, widthM: 22, lengthM: 16, headingDeg: 0 },
      { kind: 'building_intact', eastM: 64, northM: -135, widthM: 24, lengthM: 18, headingDeg: 4 },
      { kind: 'building_intact', eastM: 182, northM: -52, widthM: 20, lengthM: 22, headingDeg: 0 },
    ],
  },

  'coastal-cyclone-surge': {
    anchorLat: 13.0465,
    anchorLon: 80.2795,
    groundElevationM: 3.2,
    baseAltM: 132,
    loopRadiusEastM: 135,
    loopRadiusNorthM: 115,
    loopDurationSec: 44,
    theme: 'cyclone',
    targets: [
      {
        id: 'UAV-CYC-P01',
        detectionClass: 'Person',
        label: 'Stranded Harbour Crew (5)',
        baseConfidence: 95.6,
        eastM: 128,
        northM: 35,
        widthM: 6.5,
        lengthM: 6.5,
        headingDeg: 10,
      },
      {
        id: 'UAV-CYC-R01',
        detectionClass: 'Blocked_Road',
        label: 'Surge Sand & Downed Pylon',
        baseConfidence: 94.5,
        eastM: 40,
        northM: 108,
        widthM: 28,
        lengthM: 14,
        headingDeg: 82,
      },
      {
        id: 'UAV-CYC-B01',
        detectionClass: 'Damaged_Building',
        label: 'Sheared Tin Roof Warehouse',
        baseConfidence: 93.8,
        eastM: -82,
        northM: 88,
        widthM: 22,
        lengthM: 16,
        headingDeg: 6,
      },
      {
        id: 'UAV-CYC-V01',
        detectionClass: 'Vehicle',
        label: 'Overturned Cargo Container',
        baseConfidence: 96.4,
        eastM: -132,
        northM: -10,
        widthM: 5.0,
        lengthM: 12.5,
        headingDeg: 35,
      },
      {
        id: 'UAV-CYC-P02',
        detectionClass: 'Person',
        label: 'Evacuees Signalling on Pier (3)',
        baseConfidence: 92.9,
        eastM: -55,
        northM: -102,
        widthM: 6.0,
        lengthM: 6.0,
        headingDeg: 0,
      },
      {
        id: 'UAV-CYC-B02',
        detectionClass: 'Damaged_Building',
        label: 'Collapsed Fish Auction Shed',
        baseConfidence: 92.2,
        eastM: 68,
        northM: -96,
        widthM: 20,
        lengthM: 15,
        headingDeg: -8,
      },
      {
        id: 'UAV-CYC-V02',
        detectionClass: 'Vehicle',
        label: 'Debris-Pinned Patrol SUV',
        baseConfidence: 90.4,
        eastM: 136,
        northM: -36,
        widthM: 4.2,
        lengthM: 6.8,
        headingDeg: 14,
      },
    ],
    props: [
      { kind: 'water_patch', eastM: 165, northM: 0, widthM: 150, lengthM: 340, headingDeg: 4 },
      { kind: 'road_segment', eastM: 65, northM: 0, widthM: 14, lengthM: 320, headingDeg: 4 },
      { kind: 'road_segment', eastM: 0, northM: 108, widthM: 340, lengthM: 13, headingDeg: 0 },
      { kind: 'road_segment', eastM: 0, northM: -104, widthM: 340, lengthM: 13, headingDeg: 0 },
      { kind: 'debris_patch', eastM: -110, northM: 45, widthM: 55, lengthM: 40, headingDeg: 20 },
      { kind: 'building_intact', eastM: -30, northM: 62, widthM: 22, lengthM: 16, headingDeg: 0 },
      { kind: 'building_intact', eastM: -158, northM: 55, widthM: 24, lengthM: 18, headingDeg: 3 },
      { kind: 'building_intact', eastM: -90, northM: -52, widthM: 22, lengthM: 18, headingDeg: 0 },
      { kind: 'building_intact', eastM: 20, northM: -55, widthM: 20, lengthM: 16, headingDeg: 5 },
    ],
  },

  'urban-earthquake': {
    anchorLat: 13.0928,
    anchorLon: 80.2820,
    groundElevationM: 8.5,
    baseAltM: 98,
    loopRadiusEastM: 125,
    loopRadiusNorthM: 95,
    loopDurationSec: 42,
    theme: 'earthquake',
    targets: [
      {
        id: 'UAV-EQK-B01',
        detectionClass: 'Damaged_Building',
        label: 'Pancake Collapse — 4-Storey Block',
        baseConfidence: 97.4,
        eastM: 118,
        northM: 18,
        widthM: 21,
        lengthM: 17,
        headingDeg: 4,
      },
      {
        id: 'UAV-EQK-P01',
        detectionClass: 'Person',
        label: 'Thermal Void Signature (3 Survivors)',
        baseConfidence: 92.8,
        eastM: 76,
        northM: 74,
        widthM: 6.2,
        lengthM: 6.2,
        headingDeg: 0,
      },
      {
        id: 'UAV-EQK-R01',
        detectionClass: 'Blocked_Road',
        label: 'Masonry Rubble Blocked Street',
        baseConfidence: 95.3,
        eastM: -24,
        northM: 92,
        widthM: 24,
        lengthM: 12,
        headingDeg: 90,
      },
      {
        id: 'UAV-EQK-V01',
        detectionClass: 'Vehicle',
        label: 'Crushed Delivery Truck',
        baseConfidence: 94.1,
        eastM: -116,
        northM: 34,
        widthM: 4.4,
        lengthM: 9.2,
        headingDeg: 18,
      },
      {
        id: 'UAV-EQK-B02',
        detectionClass: 'Damaged_Building',
        label: 'Sheared Industrial Roof Truss',
        baseConfidence: 95.0,
        eastM: -86,
        northM: -72,
        widthM: 22,
        lengthM: 16,
        headingDeg: -6,
      },
      {
        id: 'UAV-EQK-P02',
        detectionClass: 'Person',
        label: 'Injured Workers Courtyard (7)',
        baseConfidence: 96.0,
        eastM: 32,
        northM: -90,
        widthM: 7.5,
        lengthM: 6.8,
        headingDeg: 12,
      },
      {
        id: 'UAV-EQK-R02',
        detectionClass: 'Blocked_Road',
        label: 'Overpass Expansion Joint Slip',
        baseConfidence: 93.2,
        eastM: 120,
        northM: -42,
        widthM: 22,
        lengthM: 12,
        headingDeg: 5,
      },
    ],
    props: [
      { kind: 'road_segment', eastM: 0, northM: 92, widthM: 340, lengthM: 13, headingDeg: 0 },
      { kind: 'road_segment', eastM: 0, northM: -92, widthM: 340, lengthM: 13, headingDeg: 0 },
      { kind: 'road_segment', eastM: 122, northM: 0, widthM: 13, lengthM: 250, headingDeg: 0 },
      { kind: 'road_segment', eastM: -120, northM: 0, widthM: 13, lengthM: 250, headingDeg: 0 },
      { kind: 'debris_patch', eastM: 98, northM: 42, widthM: 48, lengthM: 38, headingDeg: 18 },
      { kind: 'debris_patch', eastM: -68, northM: -52, widthM: 52, lengthM: 40, headingDeg: -14 },
      { kind: 'building_intact', eastM: 45, northM: 48, widthM: 22, lengthM: 16, headingDeg: 0 },
      { kind: 'building_intact', eastM: -62, northM: 48, widthM: 20, lengthM: 18, headingDeg: 0 },
      { kind: 'building_intact', eastM: 158, northM: 36, widthM: 22, lengthM: 20, headingDeg: 0 },
      { kind: 'building_intact', eastM: -158, northM: -22, widthM: 20, lengthM: 22, headingDeg: 0 },
      { kind: 'building_intact', eastM: -12, northM: -46, widthM: 24, lengthM: 16, headingDeg: 0 },
      { kind: 'building_intact', eastM: 72, northM: -48, widthM: 20, lengthM: 18, headingDeg: 0 },
    ],
  },
};

export function getScenarioUavWorld(scenarioId: ScenarioId): ScenarioUavWorld {
  return SCENARIO_WORLDS[scenarioId];
}

/**
 * Samples the UAV's continuous patrol flight telemetry at simulation time `simTimeSec`.
 */
export function sampleUavTelemetry(
  scenario: DisasterScenario,
  simTimeSec: number,
  frameIndex: number
): UavTelemetry {
  const world = getScenarioUavWorld(scenario.id);
  const omega = (2 * Math.PI) / world.loopDurationSec;
  const theta = simTimeSec * omega;

  // Smooth elliptical patrol orbit over the disaster epicenter
  const eastM = world.loopRadiusEastM * Math.cos(theta);
  const northM = world.loopRadiusNorthM * Math.sin(theta);

  // Velocity vector (m/s) along ellipse for accurate compass heading (Yaw)
  const vEast = -world.loopRadiusEastM * omega * Math.sin(theta);
  const vNorth = world.loopRadiusNorthM * omega * Math.cos(theta);
  const groundSpeedMs = Math.sqrt(vEast * vEast + vNorth * vNorth);

  // Compass heading: 0° = North, 90° = East, 180° = South, 270° = West
  let yawDeg = (Math.atan2(vEast, vNorth) * 180) / Math.PI;
  if (yawDeg < 0) yawDeg += 360;

  // Subtle realistic aerodynamic banking roll, forward gimbal pitch (-79° = 11° forward from nadir), and altitude oscillation
  const rollDeg = -2.4 + Math.sin(theta * 2.0) * 1.8;
  const pitchDeg = -79.2 + Math.cos(theta * 1.5) * 1.4;
  const altMeters = world.baseAltM + Math.sin(theta * 3.0) * 2.2;

  const { lat, lon } = enuOffsetToLatLon(
    world.anchorLat,
    world.anchorLon,
    eastM,
    northM
  );

  const now = new Date();
  const timestamp = now.toTimeString().slice(0, 8) + ' IST';

  return {
    lat,
    lon,
    altMeters,
    groundElevationM: world.groundElevationM,
    rollDeg,
    pitchDeg,
    yawDeg,
    groundSpeedMs,
    frameIndex,
    timestamp,
  };
}

export function getClassColor(cls: UavDetectionClass): string {
  switch (cls) {
    case 'Person':
      return '#F43F5E';
    case 'Vehicle':
      return '#F59E0B';
    case 'Damaged_Building':
      return '#FB7185';
    case 'Blocked_Road':
      return '#EF4444';
  }
}

/**
 * Computes all scenario targets projected into the current camera frame, and runs
 * each bounding-box pixel centre (u, v) through the REAL pinhole georeferencing engine
 * (`georeferencePixelToGround`) to estimate real-world ground (Lat, Lon, Alt).
 */
export function computeFrameDetections(
  scenario: DisasterScenario,
  telemetry: UavTelemetry,
  intrinsics: CameraIntrinsics = DEFAULT_CAMERA_INTRINSICS
): UavCanvasDetection[] {
  const world = getScenarioUavWorld(scenario.id);
  const W = intrinsics.imageWidthPx;
  const H = intrinsics.imageHeightPx;

  return world.targets.map((target, idx) => {
    const trueGround = enuOffsetToLatLon(
      world.anchorLat,
      world.anchorLon,
      target.eastM,
      target.northM
    );

    const proj = projectGroundToPixel(
      trueGround.lat,
      trueGround.lon,
      telemetry,
      intrinsics
    );

    // Physical bounding-box pixel dimensions scaled by local metersPerPx
    const pxW = Math.max(24, Math.min(130, target.widthM / Math.max(0.08, proj.metersPerPx)));
    const pxH = Math.max(22, Math.min(96, target.lengthM / Math.max(0.08, proj.metersPerPx)));
    const x = proj.u - pxW / 2;
    const y = proj.v - pxH / 2;

    const inFrame =
      proj.inFront &&
      proj.u >= 12 &&
      proj.u <= W - 12 &&
      proj.v >= 12 &&
      proj.v <= H - 12;

    // Clamped pixel center when in frame, or real projected pixel when calculating georeference
    const uCenter = Number(proj.u.toFixed(1));
    const vCenter = Number(proj.v.toFixed(1));

    // REAL GEOREFERENCING MATH:
    // If visible in camera frame, convert 2D bounding-box pixel centre (u, v) -> Ground (Lat, Lon, Alt)
    // via pinhole camera projection + UAV GNSS + Roll/Pitch/Yaw!
    const georef = inFrame
      ? georeferencePixelToGround(uCenter, vCenter, telemetry, intrinsics)
      : {
          lat: trueGround.lat,
          lon: trueGround.lon,
          altMeters: world.groundElevationM,
          eastOffsetM: 0,
          northOffsetM: 0,
          slantRangeM: telemetry.altMeters,
        };

    // Subtle realistic detector confidence fluctuation per frame
    const jitter = Math.sin(telemetry.frameIndex * 0.17 + idx * 1.9) * 0.7;
    const confidence = Number(
      Math.max(84.0, Math.min(99.2, target.baseConfidence + jitter)).toFixed(1)
    );

    return {
      id: target.id,
      detectionClass: target.detectionClass,
      label: target.label,
      confidence,
      bbox: { x, y, w: pxW, h: pxH },
      pixelCenter: { u: uCenter, v: vCenter },
      georef,
      inFrame,
      timestamp: telemetry.timestamp,
      uavUnit: scenario.uavMission.callsign,
    };
  });
}

/**
 * Renders a complete procedural aerial UAV disaster frame onto the HTML5 Canvas,
 * including terrain, water/surge/rubble, roads, buildings, vehicles, stranded people,
 * HUD optical telemetry overlay, and optional bounding boxes with labels & confidence.
 */
export function renderUavCanvasFrame(
  ctx: CanvasRenderingContext2D,
  scenario: DisasterScenario,
  telemetry: UavTelemetry,
  detections: UavCanvasDetection[],
  options: {
    showBoundingBoxes: boolean;
    selectedDetectionId: string | null;
    simTimeSec: number;
    intrinsics?: CameraIntrinsics;
  }
): void {
  const intrinsics = options.intrinsics ?? DEFAULT_CAMERA_INTRINSICS;
  const world = getScenarioUavWorld(scenario.id);
  const W = intrinsics.imageWidthPx;
  const H = intrinsics.imageHeightPx;

  ctx.save();

  // 1. Base procedural aerial ground tone tailored to disaster scenario
  if (world.theme === 'flood') {
    ctx.fillStyle = '#14202B';
  } else if (world.theme === 'cyclone') {
    ctx.fillStyle = '#17222D';
  } else {
    ctx.fillStyle = '#1F2024';
  }
  ctx.fillRect(0, 0, W, H);

  // Helper to project a local ENU rectangle around the anchor onto canvas pixels
  const projectLocalPoint = (eastM: number, northM: number) => {
    const ll = enuOffsetToLatLon(world.anchorLat, world.anchorLon, eastM, northM);
    return projectGroundToPixel(ll.lat, ll.lon, telemetry, intrinsics);
  };

  // Draw subtle ground-projected terrain grid (25m cells) for optical parallax realism
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
  ctx.lineWidth = 1;
  for (let gx = -250; gx <= 250; gx += 35) {
    const p1 = projectLocalPoint(gx, -220);
    const p2 = projectLocalPoint(gx, 220);
    if (p1.inFront && p2.inFront) {
      ctx.beginPath();
      ctx.moveTo(p1.u, p1.v);
      ctx.lineTo(p2.u, p2.v);
      ctx.stroke();
    }
  }
  for (let gy = -220; gy <= 220; gy += 35) {
    const p1 = projectLocalPoint(-250, gy);
    const p2 = projectLocalPoint(250, gy);
    if (p1.inFront && p2.inFront) {
      ctx.beginPath();
      ctx.moveTo(p1.u, p1.v);
      ctx.lineTo(p2.u, p2.v);
      ctx.stroke();
    }
  }

  // Helper to draw a world-aligned oriented rectangle using 4 projected corners
  const drawWorldRect = (
    eastM: number,
    northM: number,
    wM: number,
    lM: number,
    headingDeg: number,
    fill: string,
    stroke?: string,
    lineWidth = 1
  ) => {
    const rad = (headingDeg * Math.PI) / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const hw = wM / 2;
    const hl = lM / 2;
    const localCorners: [number, number][] = [
      [-hw, -hl],
      [hw, -hl],
      [hw, hl],
      [-hw, hl],
    ];
    const pts = localCorners.map(([dx, dy]) =>
      projectLocalPoint(eastM + dx * c - dy * s, northM + dx * s + dy * c)
    );
    if (pts.some((p) => !p.inFront)) return null;

    ctx.beginPath();
    ctx.moveTo(pts[0].u, pts[0].v);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].u, pts[i].v);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
    return pts;
  };

  // 2. Render procedural environmental props (roads, water/surge, debris, intact buildings)
  // First: water / flood patches
  world.props
    .filter((p) => p.kind === 'water_patch')
    .forEach((p, idx) => {
      const pts = drawWorldRect(
        p.eastM,
        p.northM,
        p.widthM,
        p.lengthM,
        p.headingDeg,
        world.theme === 'cyclone'
          ? 'rgba(14, 74, 102, 0.72)'
          : 'rgba(18, 66, 88, 0.68)',
        'rgba(56, 189, 248, 0.25)',
        1.2
      );
      if (pts) {
        // Animated water shimmer ripples
        const cx = (pts[0].u + pts[2].u) / 2;
        const cy = (pts[0].v + pts[2].v) / 2;
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.16)';
        ctx.lineWidth = 1;
        for (let r = -2; r <= 2; r++) {
          const shift = Math.sin(options.simTimeSec * 2.2 + r + idx) * 8;
          ctx.beginPath();
          ctx.moveTo(cx - 28 + shift, cy + r * 14);
          ctx.lineTo(cx + 28 + shift, cy + r * 14);
          ctx.stroke();
        }
      }
    });

  // Second: road corridors
  world.props
    .filter((p) => p.kind === 'road_segment')
    .forEach((p) => {
      const pts = drawWorldRect(
        p.eastM,
        p.northM,
        p.widthM,
        p.lengthM,
        p.headingDeg,
        '#242C38',
        '#334155',
        1
      );
      if (pts) {
        // Dashed center highway line
        const midA = { u: (pts[0].u + pts[3].u) / 2, v: (pts[0].v + pts[3].v) / 2 };
        const midB = { u: (pts[1].u + pts[2].u) / 2, v: (pts[1].v + pts[2].v) / 2 };
        const midC = { u: (pts[0].u + pts[1].u) / 2, v: (pts[0].v + pts[1].v) / 2 };
        const midD = { u: (pts[3].u + pts[2].u) / 2, v: (pts[3].v + pts[2].v) / 2 };
        ctx.save();
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.26)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        if (p.widthM > p.lengthM) {
          ctx.moveTo(midA.u, midA.v);
          ctx.lineTo(midB.u, midB.v);
        } else {
          ctx.moveTo(midC.u, midC.v);
          ctx.lineTo(midD.u, midD.v);
        }
        ctx.stroke();
        ctx.restore();
      }
    });

  // Third: rubble / debris patches
  world.props
    .filter((p) => p.kind === 'debris_patch')
    .forEach((p) => {
      drawWorldRect(
        p.eastM,
        p.northM,
        p.widthM,
        p.lengthM,
        p.headingDeg,
        'rgba(87, 83, 78, 0.42)',
        'rgba(168, 162, 158, 0.2)',
        1
      );
    });

  // Fourth: intact urban buildings (rooftops with AC units / parapet shadows)
  world.props
    .filter((p) => p.kind === 'building_intact')
    .forEach((p) => {
      const pts = drawWorldRect(
        p.eastM,
        p.northM,
        p.widthM,
        p.lengthM,
        p.headingDeg,
        '#334155',
        '#475569',
        1.2
      );
      if (pts) {
        // Inner roof parapet detail
        drawWorldRect(
          p.eastM,
          p.northM,
          p.widthM * 0.72,
          p.lengthM * 0.72,
          p.headingDeg,
          '#273244',
          'rgba(148, 163, 184, 0.25)',
          0.8
        );
      }
    });

  // 3. Render procedural target objects (Blocked_Road, Damaged_Building, Vehicle, Person)
  world.targets.forEach((t, idx) => {
    const center = projectLocalPoint(t.eastM, t.northM);
    if (!center.inFront) return;
    if (center.u < -80 || center.u > W + 80 || center.v < -80 || center.v > H + 80) return;

    if (t.detectionClass === 'Blocked_Road') {
      const fill =
        world.theme === 'earthquake'
          ? 'rgba(120, 113, 108, 0.85)'
          : 'rgba(14, 116, 144, 0.78)';
      const pts = drawWorldRect(
        t.eastM,
        t.northM,
        t.widthM,
        t.lengthM,
        t.headingDeg,
        fill,
        'rgba(239, 68, 68, 0.65)',
        1.4
      );
      if (pts) {
        // Hazard chevrons / flood crest lines
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(pts[0].u, pts[0].v);
        ctx.lineTo(pts[2].u, pts[2].v);
        ctx.moveTo(pts[1].u, pts[1].v);
        ctx.lineTo(pts[3].u, pts[3].v);
        ctx.stroke();
      }
    } else if (t.detectionClass === 'Damaged_Building') {
      const pts = drawWorldRect(
        t.eastM,
        t.northM,
        t.widthM,
        t.lengthM,
        t.headingDeg,
        '#3B3338',
        '#94A3B8',
        1.2
      );
      if (pts) {
        // Structural collapse fracture lines & rubble core
        drawWorldRect(
          t.eastM + 2,
          t.northM - 1,
          t.widthM * 0.55,
          t.lengthM * 0.52,
          t.headingDeg + 12,
          '#57534E',
          'rgba(251, 113, 133, 0.55)',
          1
        );
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(pts[0].u, pts[0].v);
        ctx.lineTo(center.u + 4, center.v - 3);
        ctx.lineTo(pts[2].u, pts[2].v);
        ctx.stroke();
      }
    } else if (t.detectionClass === 'Vehicle') {
      // Vehicle chassis + windshield
      drawWorldRect(
        t.eastM,
        t.northM,
        t.widthM,
        t.lengthM,
        t.headingDeg,
        '#CBD5E1',
        '#0F172A',
        1
      );
      drawWorldRect(
        t.eastM,
        t.northM,
        t.widthM * 0.72,
        t.lengthM * 0.42,
        t.headingDeg,
        '#38BDF8',
        undefined
      );
    } else if (t.detectionClass === 'Person') {
      // Stranded civilians / thermal-optical life-vest cluster
      const pulse = 1 + Math.sin(options.simTimeSec * 4 + idx) * 0.25;
      // Raft or rooftop refuge pad
      drawWorldRect(
        t.eastM,
        t.northM,
        t.widthM * 1.15,
        t.lengthM * 1.15,
        t.headingDeg,
        world.theme === 'flood' ? 'rgba(51, 65, 85, 0.85)' : 'rgba(71, 85, 105, 0.65)',
        'rgba(148, 163, 184, 0.4)',
        0.9
      );
      // Individual civilian markers (high-vis orange/white jackets)
      const offsets: [number, number][] = [
        [-4, -2],
        [4, -1],
        [0, 4],
      ];
      offsets.forEach(([ox, oy]) => {
        ctx.beginPath();
        ctx.arc(center.u + ox, center.v + oy, 2.7 * pulse, 0, Math.PI * 2);
        ctx.fillStyle = '#FB923C';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(center.u + ox, center.v + oy, 1.3, 0, Math.PI * 2);
        ctx.fillStyle = '#FEF3C7';
        ctx.fill();
      });
    }
  });

  // 4. Draw Real-Time YOLOv8-Edge Bounding Boxes with Labels & Confidence Scores
  if (options.showBoundingBoxes) {
    detections.forEach((det) => {
      if (!det.inFrame) return;

      const color = getClassColor(det.detectionClass);
      const isSelected = det.id === options.selectedDetectionId;
      const { x, y, w, h } = det.bbox;

      // Subtle fill tint
      ctx.fillStyle = isSelected ? 'rgba(16, 185, 129, 0.18)' : `${color}1C`;
      ctx.fillRect(x, y, w, h);

      // Outer box stroke
      ctx.strokeStyle = isSelected ? '#34D399' : color;
      ctx.lineWidth = isSelected ? 2.4 : 1.5;
      ctx.strokeRect(x, y, w, h);

      // Corner tactical ticks
      const tick = Math.min(8, w * 0.25, h * 0.25);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x, y + tick); ctx.lineTo(x, y); ctx.lineTo(x + tick, y);
      ctx.moveTo(x + w - tick, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + tick);
      ctx.moveTo(x, y + h - tick); ctx.lineTo(x, y + h); ctx.lineTo(x + tick, y + h);
      ctx.moveTo(x + w - tick, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - tick);
      ctx.stroke();

      // Pixel center crosshair (u, v) used by the pinhole georeferencing engine
      ctx.strokeStyle = isSelected ? '#34D399' : '#F8FAFC';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(det.pixelCenter.u - 4, det.pixelCenter.v);
      ctx.lineTo(det.pixelCenter.u + 4, det.pixelCenter.v);
      ctx.moveTo(det.pixelCenter.u, det.pixelCenter.v - 4);
      ctx.lineTo(det.pixelCenter.u, det.pixelCenter.v + 4);
      ctx.stroke();

      // Label badge above (or inside top if near top edge)
      const labelText = `${det.detectionClass} ${det.confidence.toFixed(1)}%`;
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      const textWidth = ctx.measureText(labelText).width;
      const labelW = textWidth + 10;
      const labelH = 16;
      const labelX = Math.max(4, Math.min(W - labelW - 4, x));
      const labelY = y > 20 ? y - labelH - 2 : y + 2;

      ctx.fillStyle = 'rgba(7, 11, 20, 0.88)';
      ctx.fillRect(labelX, labelY, labelW, labelH);
      ctx.strokeStyle = isSelected ? '#34D399' : color;
      ctx.lineWidth = 1;
      ctx.strokeRect(labelX, labelY, labelW, labelH);

      ctx.fillStyle = isSelected ? '#6EE7B7' : '#F8FAFC';
      ctx.fillText(labelText, labelX + 5, labelY + 11.5);
    });
  }

  // 5. Optical Gimbal Reticle & Telemetry Scrim Overlay
  // Subtle corner frame brackets
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(12, 26); ctx.lineTo(12, 12); ctx.lineTo(26, 12);
  ctx.moveTo(W - 26, 12); ctx.lineTo(W - 12, 12); ctx.lineTo(W - 12, 26);
  ctx.moveTo(12, H - 26); ctx.lineTo(12, H - 12); ctx.lineTo(26, H - 12);
  ctx.moveTo(W - 26, H - 12); ctx.lineTo(W - 12, H - 12); ctx.lineTo(W - 12, H - 26);
  ctx.stroke();

  // Principal point (cx, cy) subtle center crosshair
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(intrinsics.cx - 12, intrinsics.cy);
  ctx.lineTo(intrinsics.cx - 4, intrinsics.cy);
  ctx.moveTo(intrinsics.cx + 4, intrinsics.cy);
  ctx.lineTo(intrinsics.cx + 12, intrinsics.cy);
  ctx.moveTo(intrinsics.cx, intrinsics.cy - 12);
  ctx.lineTo(intrinsics.cx, intrinsics.cy - 4);
  ctx.moveTo(intrinsics.cx, intrinsics.cy + 4);
  ctx.lineTo(intrinsics.cx, intrinsics.cy + 12);
  ctx.stroke();

  // Bottom translucent telemetry strip on canvas
  const grad = ctx.createLinearGradient(0, H - 36, 0, H);
  grad.addColorStop(0, 'rgba(7, 11, 20, 0)');
  grad.addColorStop(1, 'rgba(7, 11, 20, 0.85)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, H - 36, W, 36);

  ctx.font = '500 10px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText(
    `${scenario.uavMission.callsign}  HDG ${telemetry.yawDeg.toFixed(0).padStart(3, '0')}°  ALT ${telemetry.altMeters.toFixed(1)}m  FRM #${String(telemetry.frameIndex).padStart(4, '0')}`,
    16,
    H - 12
  );

  const visibleCount = detections.filter((d) => d.inFrame).length;
  const rightText = `IN-VIEW ${visibleCount} · ${telemetry.lat.toFixed(4)}°N ${telemetry.lon.toFixed(4)}°E`;
  const rightW = ctx.measureText(rightText).width;
  ctx.fillStyle = '#34D399';
  ctx.fillText(rightText, W - rightW - 16, H - 12);

  ctx.restore();
}
