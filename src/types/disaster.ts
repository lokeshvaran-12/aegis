export type ScenarioId =
  | 'chennai-floods-2026'
  | 'coastal-cyclone-surge'
  | 'urban-earthquake';

export type TemporalMode = 'pre' | 'post';

export type SatelliteLayer = 'optical' | 'sar' | 'hyperspectral';

export type RightPanelTab = 'workflow' | 'resources' | 'accuracy';

export type AppPage = 'map' | 'uav' | 'workflow' | 'accuracy';

export type ZoneSeverity = 'critical' | 'moderate' | 'safe';

export type FacilityType = 'hospital' | 'shelter' | 'ndrf';

export type RoadStatus = 'accessible' | 'blocked';

export type DetectionClass = 'Person' | 'Vehicle' | 'Damaged Building';

export interface MapLayerVisibility {
  zones: boolean;
  facilities: boolean;
  roads: boolean;
  detections: boolean;
}

export interface DamageZone {
  id: string;
  name: string;
  severity: ZoneSeverity;
  areaSqKm: number;
  estimatedAffectedPop: number;
  primaryHazard: string;
  sensorSource: string;
  changeDelta: string;
  coordinates: [number, number][];
}

export interface CriticalFacility {
  id: string;
  name: string;
  type: FacilityType;
  lat: number;
  lon: number;
  status: 'Operational' | 'High Load' | 'Standby' | 'Deployed';
  capacityInfo: string;
  powerBackup: string;
  contactChannel: string;
}

export interface RoadSegment {
  id: string;
  name: string;
  status: RoadStatus;
  lengthKm: number;
  conditionNote: string;
  clearanceEta: string;
  coordinates: [number, number][];
}

export interface GeoDetection {
  id: string;
  detectionClass: DetectionClass;
  subLabel: string;
  confidence: number;
  lat: number;
  lon: number;
  altMeters: number;
  timestamp: string;
  uavUnit: string;
  priority: 'Critical' | 'High' | 'Medium';
}

export interface DisasterScenario {
  id: ScenarioId;
  name: string;
  shortCode: string;
  dateLabel: string;
  alertLevel: 'Red Alert' | 'Severe Warning' | 'Emergency';
  center: [number, number];
  zoom: number;
  summary: string;
  isroSatellites: {
    optical: string;
    sar: string;
    hyperspectral: string;
  };
  uavMission: {
    callsign: string;
    altitudeM: number;
    corridor: string;
    batteryPct: number;
    linkMbps: number;
  };
  zones: DamageZone[];
  facilities: CriticalFacility[];
  roads: RoadSegment[];
  detections: GeoDetection[];
}

export interface EdgeInferenceMetrics {
  fps: number;
  latencyMs: number;
  modelName: string;
  powerDrawW: number;
  maxPowerW: number;
  gpuTempC: number;
  gpuUtilPct: number;
  memoryUsedGb: number;
  memoryTotalGb: number;
  framesProcessed: number;
}

export type UavDetectionClass =
  | 'Person'
  | 'Vehicle'
  | 'Damaged_Building'
  | 'Blocked_Road';

export interface CameraIntrinsics {
  focalLengthMm: number;
  sensorWidthMm: number;
  sensorHeightMm: number;
  imageWidthPx: number;
  imageHeightPx: number;
  cx: number;
  cy: number;
}

export interface UavTelemetry {
  lat: number;
  lon: number;
  altMeters: number;
  groundElevationM: number;
  rollDeg: number;
  pitchDeg: number;
  yawDeg: number;
  groundSpeedMs: number;
  frameIndex: number;
  timestamp: string;
}

export interface GroundCoordinate {
  lat: number;
  lon: number;
  altMeters: number;
  eastOffsetM: number;
  northOffsetM: number;
  slantRangeM: number;
}

export interface UavCanvasDetection {
  id: string;
  detectionClass: UavDetectionClass;
  label: string;
  confidence: number;
  /** 2D bounding box in canvas pixel coordinates (640x400 reference) */
  bbox: {
    x: number;
    y: number;
    w: number;
    h: number;
  };
  /** Bounding box pixel centre (u, v) */
  pixelCenter: {
    u: number;
    v: number;
  };
  /** Estimated real-world ground coordinate via pinhole projection */
  georef: GroundCoordinate;
  inFrame: boolean;
  timestamp: string;
  uavUnit: string;
}

export interface UavLiveState {
  telemetry: UavTelemetry;
  intrinsics: CameraIntrinsics;
  footprint: [number, number][];
  detections: UavCanvasDetection[];
}

export type AgentRunStatus = 'pending' | 'running' | 'completed';

export interface AgentStepResult {
  id: string;
  order: number;
  name: string;
  roleTag: string;
  status: AgentRunStatus;
  durationMs: number;
  summary: string;
  reasoningLogs: string[];
}

export interface ResourceInventory {
  ndrfBoats: number;
  ambulances: number;
  drones: number;
  medicalKits: number;
}

export type PriorityTier = 'P1 Critical' | 'P2 High' | 'P3 Medium';

export interface OptimalRoutePlan {
  zoneId: string;
  zoneName: string;
  priorityTier: PriorityTier;
  originFacilityName: string;
  originType: FacilityType;
  originCoords: [number, number];
  targetCoords: [number, number];
  waypoints: [number, number][];
  distanceKm: number;
  etaMinutes: number;
  corridorUsed: string;
  avoidedHazard: string;
}

export interface PriorityZoneRecommendation {
  zoneId: string;
  zoneName: string;
  priorityTier: PriorityTier;
  score: number;
  whySummary: string;
  scoreBreakdown: {
    populationExposure: number;
    strandedCivilians: number;
    structuralDamage: number;
    accessSeverance: number;
  };
  metrics: {
    exposedPop: number;
    strandedPeopleCount: number;
    damagedStructuresCount: number;
    blockedRoadNote: string;
  };
  recommendedTeam: string;
  equipmentList: string[];
  allocation: ResourceInventory;
  route: OptimalRoutePlan;
}


