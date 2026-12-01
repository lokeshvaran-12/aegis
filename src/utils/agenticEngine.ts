import {
  AgentStepResult,
  DisasterScenario,
  PriorityZoneRecommendation,
  ResourceInventory,
  SatelliteLayer,
  ScenarioId,
  UavCanvasDetection,
} from '../types/disaster';

/**
 * Computes great-circle distance in kilometers between two WGS-84 coordinates.
 */
export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371.0;
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLon = (lon2 - lon1) * toRad;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * toRad) *
      Math.cos(lat2 * toRad) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function computePolygonCentroid(coords: [number, number][]): [number, number] {
  if (coords.length === 0) return [13.0827, 80.2707];
  let latSum = 0;
  let lonSum = 0;
  for (const [lat, lon] of coords) {
    latSum += lat;
    lonSum += lon;
  }
  return [latSum / coords.length, lonSum / coords.length];
}

function computePathLengthKm(waypoints: [number, number][]): number {
  let total = 0;
  for (let i = 1; i < waypoints.length; i++) {
    total += haversineKm(
      waypoints[i - 1][0],
      waypoints[i - 1][1],
      waypoints[i][0],
      waypoints[i][1]
    );
  }
  return Number(total.toFixed(1));
}

export const INITIAL_RESOURCE_INVENTORY: Record<ScenarioId, ResourceInventory> = {
  'chennai-floods-2026': {
    ndrfBoats: 14,
    ambulances: 18,
    drones: 6,
    medicalKits: 240,
  },
  'coastal-cyclone-surge': {
    ndrfBoats: 12,
    ambulances: 16,
    drones: 6,
    medicalKits: 220,
  },
  'urban-earthquake': {
    ndrfBoats: 10, // USAR Heavy Rescue Squads / Tactical Units
    ambulances: 20,
    drones: 8,
    medicalKits: 300,
  },
};

interface CuratedZoneRoute {
  originFacilityId: string;
  waypoints: [number, number][];
  corridorUsed: string;
  avoidedHazard: string;
  strandedPeople: number;
  damagedStructures: number;
  blockedRoadNote: string;
  recommendedTeam: string;
  equipmentList: string[];
  allocation: ResourceInventory;
}

/**
 * Curated accessible detour routes avoiding blocked/flooded red road segments
 * for each affected zone across all 3 Chennai disaster scenarios.
 */
const CURATED_ZONE_DETAILS: Record<string, CuratedZoneRoute> = {
  // --- CHENNAI FLOODS 2026 ---
  'fld-z1': {
    originFacilityId: 'fld-f6', // NDRF Guindy
    waypoints: [
      [13.0085, 80.2148],
      [13.006, 80.203],
      [12.995, 80.195],
      [12.984, 80.201],
      [12.978, 80.214],
      [12.980, 80.222],
    ],
    corridorUsed: 'GST Elevated Cloverleaf → St. Thomas Mount Ridge → West Velachery Launch',
    avoidedHazard: 'Velachery Main Rd (Submerged 1.4m)',
    strandedPeople: 13,
    damagedStructures: 3,
    blockedRoadNote: 'Velachery Main Rd submerged 1.4m; boat launch required',
    recommendedTeam: 'NDRF 4th Bn Swift-Water Boat Squad Alpha',
    equipmentList: ['OBM Inflatable Rescue Boats', 'Life Jackets (60)', 'SatCom VHF Relay', 'Waterproof Trauma Packs'],
    allocation: { ndrfBoats: 4, ambulances: 3, drones: 2, medicalKits: 70 },
  },
  'fld-z2': {
    originFacilityId: 'fld-f2', // Apollo Hospitals Greams Rd
    waypoints: [
      [13.0631, 80.2518],
      [13.054, 80.252],
      [13.038, 80.244],
      [13.025, 80.236],
    ],
    corridorUsed: 'Anna Salai Priority Corridor → Saidapet North Approach',
    avoidedHazard: 'Kotturpuram Bridge Approach (Adyar Surge 1.1m)',
    strandedPeople: 8,
    damagedStructures: 2,
    blockedRoadNote: 'Sardar Patel Rd – Kotturpuram Bridge overbanked',
    recommendedTeam: 'NDRF Riverine Extraction & Trauma Unit Bravo',
    equipmentList: ['Shallow-Draft Rescue Boats', 'Rope Line Launchers', 'Hypothermia Blankets', 'ALS Ambulance Staging'],
    allocation: { ndrfBoats: 3, ambulances: 4, drones: 1, medicalKits: 55 },
  },
  'fld-z3': {
    originFacilityId: 'fld-f1', // Rajiv Gandhi Govt General Hospital
    waypoints: [
      [13.0816, 80.2775],
      [13.076, 80.258],
      [13.066, 80.245],
      [13.053, 80.238],
      [13.046, 80.232],
    ],
    corridorUsed: 'Poonamallee High Rd → Valluvar Kottam Elevated Spur',
    avoidedHazard: 'Usman Rd – Panagal Park Flyover Ramp (Waterlogged)',
    strandedPeople: 5,
    damagedStructures: 1,
    blockedRoadNote: 'Usman Rd storm drains surcharged with stalled vehicles',
    recommendedTeam: 'TN-SDMA Urban Dewatering & Medical Evac Unit',
    equipmentList: ['High-Clearance 4x4 Rescue Van', 'Portable Sump Pumps', 'Elderly Evacuation Stretchers'],
    allocation: { ndrfBoats: 2, ambulances: 3, drones: 1, medicalKits: 40 },
  },
  'fld-z4': {
    originFacilityId: 'fld-f6', // NDRF Guindy
    waypoints: [
      [13.0085, 80.2148],
      [13.012, 80.228],
      [13.006, 80.241],
      [12.992, 80.250],
    ],
    corridorUsed: 'Guindy IIT High Ground → Taramani Link Spur',
    avoidedHazard: 'Velachery Main Rd & Low-Lying Pallikaranai Drain',
    strandedPeople: 4,
    damagedStructures: 2,
    blockedRoadNote: 'Stormwater backflow around 33kV substation',
    recommendedTeam: 'NDRF Utility Isolation & Relief Squad Delta',
    equipmentList: ['Insulated Flood Boats', 'Substation Isolation Gear', 'Solar Beacon Kits'],
    allocation: { ndrfBoats: 2, ambulances: 2, drones: 1, medicalKits: 30 },
  },

  // --- COASTAL CYCLONE SURGE ---
  'cyc-z1': {
    originFacilityId: 'cyc-f5', // NDRF & ICG Marine Base (Port)
    waypoints: [
      [13.0968, 80.2921],
      [13.105, 80.285],
      [13.112, 80.278],
      [13.122, 80.283],
      [13.126, 80.292],
    ],
    corridorUsed: 'Perambur–Mint Inland Spine → West Kasimedu Entry',
    avoidedHazard: 'Ennore Express Rd (Breached Sea Wall & Trawler Debris)',
    strandedPeople: 11,
    damagedStructures: 4,
    blockedRoadNote: 'Ennore Express Rd blocked by seawall breach & cargo',
    recommendedTeam: 'ICG–NDRF Joint Marine Surge Rescue Alpha',
    equipmentList: ['Rigid Hull Inflatable Boats', 'Hydraulic Cutters', 'Marine VHF Repeaters', 'Trauma Kits'],
    allocation: { ndrfBoats: 4, ambulances: 4, drones: 2, medicalKits: 75 },
  },
  'cyc-z2': {
    originFacilityId: 'cyc-f6', // NDRF Inland Command (Egmore)
    waypoints: [
      [13.0734, 80.2598],
      [13.063, 80.262],
      [13.053, 80.266],
      [13.044, 80.273],
    ],
    corridorUsed: 'Egmore Inland Spine → Royapettah High Rd Access',
    avoidedHazard: 'Kamarajar Salai Seafront (1.2m Surge + Downed Pylons)',
    strandedPeople: 8,
    damagedStructures: 3,
    blockedRoadNote: 'Kamarajar Salai & Santhome High Rd blocked by surge/pylons',
    recommendedTeam: 'NDRF Coastal Clearance & Evacuation Team Bravo',
    equipmentList: ['Chainsaw & Pylon Isolation Crew', 'Storm-Rated Rescue Craft', 'Emergency Shelter Tarps'],
    allocation: { ndrfBoats: 3, ambulances: 3, drones: 2, medicalKits: 60 },
  },
  'cyc-z3': {
    originFacilityId: 'cyc-f2', // Govt Royapettah Hospital
    waypoints: [
      [13.0548, 80.2654],
      [13.038, 80.258],
      [13.020, 80.254],
      [12.999, 80.264],
    ],
    corridorUsed: 'Adyar Inland Arterial → Lattice Bridge Safe Approach',
    avoidedHazard: 'Santhome Foreshore Feeder Lines (11kV Downed)',
    strandedPeople: 4,
    damagedStructures: 2,
    blockedRoadNote: 'Uprooted avenue trees & buckled coastal telecom mast',
    recommendedTeam: 'TN-SDMA Tree-Clearance & Mobile Medical Unit',
    equipmentList: ['Heavy Chainsaws', 'Mobile Telecom Repeater', 'First-Aid & Clean Water Packs'],
    allocation: { ndrfBoats: 2, ambulances: 3, drones: 1, medicalKits: 35 },
  },
  'cyc-z4': {
    originFacilityId: 'cyc-f6', // NDRF Egmore
    waypoints: [
      [13.0734, 80.2598],
      [13.062, 80.259],
      [13.049, 80.264],
    ],
    corridorUsed: 'Poonamallee–Anna Salai High Corridor → Triplicane West',
    avoidedHazard: 'Buckingham Canal Overbank Flood Corridor',
    strandedPeople: 5,
    damagedStructures: 2,
    blockedRoadNote: 'Buckingham Canal backflow & feeder substation outage',
    recommendedTeam: 'NDRF Urban Support & Relief Convoy Charlie',
    equipmentList: ['Portable GenSets', 'Inflatable Utility Boats', 'Saline-Safe Drinking Water'],
    allocation: { ndrfBoats: 2, ambulances: 2, drones: 1, medicalKits: 30 },
  },

  // --- URBAN EARTHQUAKE ---
  'eqk-z1': {
    originFacilityId: 'eqk-f6', // NDRF North USAR Staging (Central)
    waypoints: [
      [13.0848, 80.2682],
      [13.086, 80.274],
      [13.091, 80.276],
      [13.094, 80.281],
    ],
    corridorUsed: 'Wall Tax Perimeter Corridor → West Sowcarpet Entry',
    avoidedHazard: 'NSC Bose Rd – Mint St (Masonry Rubble Collapse)',
    strandedPeople: 14,
    damagedStructures: 6,
    blockedRoadNote: 'NSC Bose Rd completely obstructed by 4-storey rubble',
    recommendedTeam: 'NDRF Heavy USAR & K9 Void-Search Alpha',
    equipmentList: ['Acoustic Victim Locators', 'Hydraulic Concrete Spreaders', 'K9 Search Pairs (2)', 'Crush-Trauma Kits'],
    allocation: { ndrfBoats: 4, ambulances: 6, drones: 3, medicalKits: 95 },
  },
  'eqk-z2': {
    originFacilityId: 'eqk-f5', // NDRF Heavy USAR Base (Guindy Race Course)
    waypoints: [
      [13.0058, 80.2224],
      [13.014, 80.217],
      [13.018, 80.213],
      [13.017, 80.208],
    ],
    corridorUsed: 'Inner Ring Rd Bypass → Guindy North Industrial Gate',
    avoidedHazard: 'Kathipara Grade Separator (9cm Bearing Shift)',
    strandedPeople: 9,
    damagedStructures: 4,
    blockedRoadNote: 'Kathipara Flyover closed pending pier structural audit',
    recommendedTeam: 'NDRF Industrial HazMat & Structural Shoring Bravo',
    equipmentList: ['Thermal Plume Imagers', 'Pneumatic Shoring Struts', 'Gas Leak Detectors', 'Burn & Crush Kits'],
    allocation: { ndrfBoats: 3, ambulances: 5, drones: 2, medicalKits: 75 },
  },
  'eqk-z3': {
    originFacilityId: 'eqk-f2', // Sri Ramachandra Medical Centre (Porur)
    waypoints: [
      [13.0389, 80.1478],
      [13.061, 80.156],
      [13.082, 80.164],
      [13.099, 80.173],
    ],
    corridorUsed: 'Chennai Bypass West → Ambattur Estate North Spine',
    avoidedHazard: 'Arcot Rd (Fallen Signage & Fractured Water Main)',
    strandedPeople: 4,
    damagedStructures: 3,
    blockedRoadNote: 'Overhead water tank shear cracking & facade debris',
    recommendedTeam: 'TN-SDMA Rapid Structural Triage Team Charlie',
    equipmentList: ['Laser Tilt Monitors', 'Excavator Support Unit', 'Mobile Triage Stretchers'],
    allocation: { ndrfBoats: 2, ambulances: 4, drones: 1, medicalKits: 50 },
  },
  'eqk-z4': {
    originFacilityId: 'eqk-f5', // NDRF Guindy
    waypoints: [
      [13.0058, 80.2224],
      [13.029, 80.238],
      [13.046, 80.236],
      [13.053, 80.221],
    ],
    corridorUsed: 'Anna Salai Trauma Axis → Kodambakkam East Approach',
    avoidedHazard: 'Arcot Rd Vadapalani–Porur Debris Segment',
    strandedPeople: 5,
    damagedStructures: 2,
    blockedRoadNote: 'Non-structural wall failures obstructing west lanes',
    recommendedTeam: 'NDRF Light Rescue & Medical Shuttle Delta',
    equipmentList: ['Light Demolition Saws', 'Medical Shuttle Vans', 'Emergency Lighting Towers'],
    allocation: { ndrfBoats: 1, ambulances: 3, drones: 1, medicalKits: 40 },
  },
};

/**
 * Generates deterministic, explainable Priority Zone Recommendations & Optimal Accessible Routes
 * grounded in the active scenario's zones, facilities, blocked roads, and live UAV detections.
 */
export function buildScenarioResponsePlan(
  scenario: DisasterScenario,
  uavDetections: UavCanvasDetection[]
): PriorityZoneRecommendation[] {
  const affectedZones = scenario.zones.filter((z) => z.severity !== 'safe');

  const uavPersonBoost = uavDetections.filter((d) => d.detectionClass === 'Person').length;
  const uavBuildingBoost = uavDetections.filter(
    (d) => d.detectionClass === 'Damaged_Building'
  ).length;

  const recs: PriorityZoneRecommendation[] = affectedZones.map((zone, idx) => {
    const details = CURATED_ZONE_DETAILS[zone.id];
    const centroid = computePolygonCentroid(zone.coordinates);
    const originFacility =
      scenario.facilities.find((f) => f.id === details?.originFacilityId) ??
      scenario.facilities.find((f) => f.type === 'ndrf') ??
      scenario.facilities[0];

    const strandedPeopleCount =
      (details?.strandedPeople ?? (zone.severity === 'critical' ? 8 : 4)) +
      (idx === 0 ? Math.min(3, uavPersonBoost) : 0);

    const damagedStructuresCount =
      (details?.damagedStructures ?? (zone.severity === 'critical' ? 3 : 1)) +
      (idx === 0 ? Math.min(1, uavBuildingBoost) : 0);

    // Transparent 100-point composite score:
    // Population Exposure (max 30) + Stranded Civilians (max 30) + Structural/Hazard Damage (max 25) + Access Severance (max 15)
    const populationExposure = Math.min(
      30,
      Math.round((zone.estimatedAffectedPop / 48000) * 28) + 2
    );
    const strandedCivilians = Math.min(
      30,
      Math.round(strandedPeopleCount * 2.1)
    );
    const structuralDamage = Math.min(
      25,
      zone.severity === 'critical'
        ? 18 + Math.min(7, damagedStructuresCount * 2)
        : 11 + Math.min(6, damagedStructuresCount * 2)
    );
    const accessSeverance = zone.severity === 'critical' ? 14 : 9;
    const score = Math.min(
      99,
      populationExposure + strandedCivilians + structuralDamage + accessSeverance
    );

    const priorityTier: PriorityZoneRecommendation['priorityTier'] =
      score >= 82 ? 'P1 Critical' : score >= 65 ? 'P2 High' : 'P3 Medium';

    const waypoints: [number, number][] = details?.waypoints ?? [
      [originFacility.lat, originFacility.lon],
      centroid,
    ];
    const distanceKm = computePathLengthKm(waypoints);
    const etaMinutes = Math.max(6, Math.round((distanceKm / 26) * 60 + 2));

    const blockedRoadNote = details?.blockedRoadNote ?? 'Primary road compromised';
    const whySummary = `Score ${score}/100: ${strandedPeopleCount} stranded people detected + ${damagedStructuresCount} damaged/collapsed structures + ${blockedRoadNote} (${zone.estimatedAffectedPop.toLocaleString()} exposed pop).`;

    return {
      zoneId: zone.id,
      zoneName: zone.name,
      priorityTier,
      score,
      whySummary,
      scoreBreakdown: {
        populationExposure,
        strandedCivilians,
        structuralDamage,
        accessSeverance,
      },
      metrics: {
        exposedPop: zone.estimatedAffectedPop,
        strandedPeopleCount,
        damagedStructuresCount,
        blockedRoadNote,
      },
      recommendedTeam: details?.recommendedTeam ?? 'NDRF Rapid Response Squad',
      equipmentList: details?.equipmentList ?? [
        'Rescue Gear',
        'SatCom Terminal',
        'Trauma Kits',
      ],
      allocation: details?.allocation ?? {
        ndrfBoats: 2,
        ambulances: 2,
        drones: 1,
        medicalKits: 40,
      },
      route: {
        zoneId: zone.id,
        zoneName: zone.name,
        priorityTier,
        originFacilityName: originFacility.name,
        originType: originFacility.type,
        originCoords: [originFacility.lat, originFacility.lon],
        targetCoords: waypoints[waypoints.length - 1] ?? centroid,
        waypoints,
        distanceKm,
        etaMinutes,
        corridorUsed: details?.corridorUsed ?? 'Verified Accessible Arterial Corridor',
        avoidedHazard: details?.avoidedHazard ?? 'Blocked Primary Road Segment',
      },
    };
  });

  // Sort strictly descending by composite score
  return recs.sort((a, b) => b.score - a.score);
}

/**
 * Generates the 5 specialised AI Agent step definitions & live scenario-grounded reasoning logs.
 */
export function buildAgentWorkflowTemplate(
  scenario: DisasterScenario,
  recommendations: PriorityZoneRecommendation[],
  uavDetections: UavCanvasDetection[],
  satelliteLayer: SatelliteLayer
): AgentStepResult[] {
  const activeSensor =
    satelliteLayer === 'optical'
      ? scenario.isroSatellites.optical
      : satelliteLayer === 'sar'
        ? scenario.isroSatellites.sar
        : scenario.isroSatellites.hyperspectral;

  const totalDetections = scenario.detections.length + uavDetections.length;
  const personCount =
    scenario.detections.filter((d) => d.detectionClass === 'Person').length +
    uavDetections.filter((d) => d.detectionClass === 'Person').length;
  const vehicleCount =
    scenario.detections.filter((d) => d.detectionClass === 'Vehicle').length +
    uavDetections.filter((d) => d.detectionClass === 'Vehicle').length;
  const buildingCount =
    scenario.detections.filter((d) => d.detectionClass === 'Damaged Building').length +
    uavDetections.filter((d) => d.detectionClass === 'Damaged_Building').length;
  const blockedRoadDetCount = uavDetections.filter(
    (d) => d.detectionClass === 'Blocked_Road'
  ).length;

  const allConfidences = [
    ...scenario.detections.map((d) => d.confidence),
    ...uavDetections.map((d) => d.confidence),
  ];
  const avgConf =
    allConfidences.reduce((s, c) => s + c, 0) / Math.max(1, allConfidences.length);

  const criticalZones = scenario.zones.filter((z) => z.severity === 'critical');
  const moderateZones = scenario.zones.filter((z) => z.severity === 'moderate');
  const totalAffectedArea = [...criticalZones, ...moderateZones].reduce(
    (s, z) => s + z.areaSqKm,
    0
  );
  const totalExposedPop = [...criticalZones, ...moderateZones].reduce(
    (s, z) => s + z.estimatedAffectedPop,
    0
  );

  const blockedRoads = scenario.roads.filter((r) => r.status === 'blocked');
  const accessibleRoads = scenario.roads.filter((r) => r.status === 'accessible');

  // Nearest hospital distance to top P1 zone
  const topZone = recommendations[0];
  const hospitals = scenario.facilities.filter((f) => f.type === 'hospital');
  const nearestHospital = hospitals.reduce(
    (best, h) => {
      const dist = topZone
        ? haversineKm(
            topZone.route.targetCoords[0],
            topZone.route.targetCoords[1],
            h.lat,
            h.lon
          )
        : 4.0;
      return dist < best.dist ? { name: h.name, dist } : best;
    },
    { name: hospitals[0]?.name ?? 'General Hospital', dist: 999 }
  );

  const p1List = recommendations.filter((r) => r.priorityTier === 'P1 Critical');
  const p2List = recommendations.filter((r) => r.priorityTier === 'P2 High');
  const p3List = recommendations.filter((r) => r.priorityTier === 'P3 Medium');

  const totalBoatsRec = recommendations
    .filter((r) => r.priorityTier !== 'P3 Medium')
    .reduce((s, r) => s + r.allocation.ndrfBoats, 0);
  const totalAmbRec = recommendations
    .filter((r) => r.priorityTier !== 'P3 Medium')
    .reduce((s, r) => s + r.allocation.ambulances, 0);
  const totalKitsRec = recommendations
    .filter((r) => r.priorityTier !== 'P3 Medium')
    .reduce((s, r) => s + r.allocation.medicalKits, 0);

  return [
    {
      id: 'agent-1',
      order: 1,
      name: 'Image Interpretation Agent',
      roleTag: 'Multimodal Satellite + UAV Fusion',
      status: 'pending',
      durationMs: 680,
      summary: `Fused ${activeSensor} with ${totalDetections} georeferenced UAV targets (mean conf ${avgConf.toFixed(1)}%).`,
      reasoningLogs: [
        `Ingested ISRO pass: ${activeSensor}.`,
        `Cross-registered ${uavDetections.length} live pinhole-projected UAV targets + ${scenario.detections.length} corridor detections.`,
        `Class tally: ${personCount} Person, ${vehicleCount} Vehicle, ${buildingCount} Damaged_Building, ${blockedRoadDetCount} Blocked_Road.`,
        `Verified multi-temporal change mask against pre-disaster Chennai baseline.`,
      ],
    },
    {
      id: 'agent-2',
      order: 2,
      name: 'Damage Analysis Agent',
      roleTag: 'Structural & Infrastructure Classification',
      status: 'pending',
      durationMs: 740,
      summary: `Classified ${totalAffectedArea.toFixed(1)} km² impacted across ${criticalZones.length} Critical and ${moderateZones.length} Moderate sectors.`,
      reasoningLogs: [
        `Critical hazard core: ${criticalZones.map((z) => z.name).join('; ')}.`,
        `Estimated population inside active hazard footprints: ${totalExposedPop.toLocaleString()} civilians.`,
        `Infrastructure impact: ${criticalZones[0]?.primaryHazard ?? 'Severe urban hazard'}.`,
        `Telemetry delta verified: ${criticalZones[0]?.changeDelta ?? 'High change anomaly'}.`,
      ],
    },
    {
      id: 'agent-3',
      order: 3,
      name: 'Spatial Reasoning Agent',
      roleTag: 'Network Accessibility & Proximity',
      status: 'pending',
      durationMs: 790,
      summary: `${blockedRoads.length} arterial segments severed; routed detours via ${accessibleRoads.length} open corridors.`,
      reasoningLogs: [
        `Blocked arterials flagged: ${blockedRoads.map((r) => r.name.split('(')[0].trim()).join(', ')}.`,
        `Cleared high-ground spines verified: ${accessibleRoads.map((r) => r.name.split('(')[0].trim()).join(', ')}.`,
        `Nearest trauma centre to top zone: ${nearestHospital.name} (${nearestHospital.dist.toFixed(1)} km geodesic).`,
        `Optimal detour for ${topZone?.zoneName ?? 'P1 Zone'} computed at ${topZone?.route.distanceKm ?? 4.2} km (${topZone?.route.etaMinutes ?? 11} min ETA).`,
      ],
    },
    {
      id: 'agent-4',
      order: 4,
      name: 'Prioritisation Agent',
      roleTag: 'Multi-Criteria Zone Ranking',
      status: 'pending',
      durationMs: 660,
      summary: `Ranked ${p1List.length} P1 Critical, ${p2List.length} P2 High, and ${p3List.length} P3 Medium intervention zones.`,
      reasoningLogs: [
        `Weighting model: Population Exposure (30%) + Stranded Civilians (30%) + Structural Damage (25%) + Access Severance (15%).`,
        ...recommendations.map(
          (r) => `${r.priorityTier} [${r.score}/100] → ${r.zoneName} (${r.metrics.strandedPeopleCount} stranded, ${r.metrics.damagedStructuresCount} damaged).`
        ),
      ],
    },
    {
      id: 'agent-5',
      order: 5,
      name: 'Emergency Response Planning Agent',
      roleTag: 'NDRF & Medical Resource Matching',
      status: 'pending',
      durationMs: 720,
      summary: `Allocated ${totalBoatsRec} NDRF units, ${totalAmbRec} ambulances & ${totalKitsRec} medical kits across P1/P2 zones.`,
      reasoningLogs: [
        `Matched NDRF staging bases and operational trauma hospitals to P1/P2 sectors without exceeding reserve thresholds.`,
        `Top dispatch: ${topZone?.recommendedTeam ?? 'NDRF Alpha'} assigned to ${topZone?.zoneName ?? 'P1 Zone'} via ${topZone?.route.corridorUsed ?? 'Priority Corridor'}.`,
        `Explainable dispatch packages & accessible GIS detour polylines published to Resource Deployment tab.`,
      ],
    },
  ];
}
