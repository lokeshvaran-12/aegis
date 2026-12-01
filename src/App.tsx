import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { SCENARIOS } from './data/scenarios';
import {
  AgentStepResult,
  AppPage,
  GeoDetection,
  MapLayerVisibility,
  OptimalRoutePlan,
  PriorityZoneRecommendation,
  ResourceInventory,
  SatelliteLayer,
  ScenarioId,
  TemporalMode,
  UavCanvasDetection,
  UavLiveState,
} from './types/disaster';
import {
  INITIAL_RESOURCE_INVENTORY,
  buildAgentWorkflowTemplate,
  buildScenarioResponsePlan,
} from './utils/agenticEngine';
import {
  DEFAULT_CAMERA_INTRINSICS,
  computeCameraFootprint,
} from './utils/georeference';
import {
  computeFrameDetections,
  sampleUavTelemetry,
} from './utils/uavSimulation';
import {
  sanitizeSatelliteLayer,
  sanitizeScenarioId,
  sanitizeTemporalMode,
} from './utils/validation';
import { HeaderBar } from './components/HeaderBar';
import { LeftPanel } from './components/LeftPanel';
import { MapPanel } from './components/MapPanel';
import { AgenticCommandPage } from './components/AgenticCommandPage';
import { AccuracyExportPage } from './components/AccuracyExportPage';
import { UavSimClock } from './components/UavFeedWidget';

function buildUavSnapshot(
  scenario: (typeof SCENARIOS)[ScenarioId],
  simTimeSec: number,
  frameIndex: number
): UavLiveState {
  const telemetry = sampleUavTelemetry(scenario, simTimeSec, frameIndex);
  const detections = computeFrameDetections(
    scenario,
    telemetry,
    DEFAULT_CAMERA_INTRINSICS
  );
  const footprint = computeCameraFootprint(telemetry, DEFAULT_CAMERA_INTRINSICS);
  return {
    telemetry,
    intrinsics: DEFAULT_CAMERA_INTRINSICS,
    footprint,
    detections,
  };
}

export default function App() {
  const [activePage, setActivePage] = useState<AppPage>('map');
  const [scenarioId, setScenarioId] = useState<ScenarioId>('chennai-floods-2026');
  const [temporalMode, setTemporalMode] = useState<TemporalMode>('post');
  const [satelliteLayer, setSatelliteLayer] = useState<SatelliteLayer>('optical');
  const [selectedDetection, setSelectedDetection] = useState<GeoDetection | null>(null);
  const [uavIsPlaying, setUavIsPlaying] = useState<boolean>(true);
  const simClockRef = useRef<UavSimClock>({ simTimeSec: 0, frameIndex: 0 });

  const activeScenario = SCENARIOS[scenarioId];
  const initialInventory = INITIAL_RESOURCE_INVENTORY[scenarioId];

  const [uavLiveState, setUavLiveState] = useState<UavLiveState>(() =>
    buildUavSnapshot(activeScenario, 0, 0)
  );
  const [focusedUavDetection, setFocusedUavDetection] =
    useState<UavCanvasDetection | null>(null);
  const [focusRequestSeq, setFocusRequestSeq] = useState<number>(0);

  const [layerVisibility, setLayerVisibility] = useState<MapLayerVisibility>({
    zones: true,
    facilities: true,
    roads: true,
    detections: true,
  });

  // Agentic Workflow & Resource Deployment state
  const [dispatchedZoneTimes, setDispatchedZoneTimes] = useState<
    Record<string, string>
  >({});
  const [activeOptimalRoute, setActiveOptimalRoute] =
    useState<OptimalRoutePlan | null>(null);

  const [agents, setAgents] = useState<AgentStepResult[]>(() => {
    const initialRecs = buildScenarioResponsePlan(activeScenario, []);
    return buildAgentWorkflowTemplate(activeScenario, initialRecs, [], 'optical');
  });
  const [isAssessmentRunning, setIsAssessmentRunning] = useState<boolean>(false);
  const [assessmentCompleted, setAssessmentCompleted] = useState<boolean>(false);

  const workflowTimersRef = useRef<number[]>([]);

  const clearWorkflowTimers = useCallback(() => {
    workflowTimersRef.current.forEach((id) => window.clearTimeout(id));
    workflowTimersRef.current = [];
  }, []);

  // Cleanup any active workflow step timers on unmount
  useEffect(() => {
    return () => clearWorkflowTimers();
  }, [clearWorkflowTimers]);

  // Keep live UAV telemetry moving smoothly on the Full-Page Map whenever the UAV canvas page isn't active
  useEffect(() => {
    if (activePage === 'uav' || !uavIsPlaying) return;
    const interval = window.setInterval(() => {
      simClockRef.current.simTimeSec += 0.12;
      simClockRef.current.frameIndex += 3;
      setUavLiveState(
        buildUavSnapshot(
          activeScenario,
          simClockRef.current.simTimeSec,
          simClockRef.current.frameIndex
        )
      );
    }, 120);
    return () => window.clearInterval(interval);
  }, [activePage, uavIsPlaying, activeScenario]);

  // Memoized explainable priority recommendations synced to active scenario & UAV detections
  const uavDetectionsSnapshot = uavLiveState.detections;
  const recommendations = useMemo(
    () => buildScenarioResponsePlan(activeScenario, uavDetectionsSnapshot),
    [activeScenario, uavDetectionsSnapshot.length]
  );

  // Purely derive real-time remaining inventory from initial reserves minus dispatched allocations
  const availableInventory = useMemo<ResourceInventory>(() => {
    const remaining: ResourceInventory = { ...initialInventory };
    for (const rec of recommendations) {
      if (dispatchedZoneTimes[rec.zoneId]) {
        remaining.ndrfBoats = Math.max(0, remaining.ndrfBoats - rec.allocation.ndrfBoats);
        remaining.ambulances = Math.max(0, remaining.ambulances - rec.allocation.ambulances);
        remaining.drones = Math.max(0, remaining.drones - rec.allocation.drones);
        remaining.medicalKits = Math.max(0, remaining.medicalKits - rec.allocation.medicalKits);
      }
    }
    return remaining;
  }, [initialInventory, recommendations, dispatchedZoneTimes]);

  // Reset inventory, route, UAV clock, and workflow pipeline cleanly whenever disaster scenario switches
  const handleScenarioChange = useCallback(
    (rawId: ScenarioId) => {
      const nextId = sanitizeScenarioId(rawId);
      clearWorkflowTimers();
      simClockRef.current = { simTimeSec: 0, frameIndex: 0 };
      const nextScenario = SCENARIOS[nextId];
      const nextUavState = buildUavSnapshot(nextScenario, 0, 0);
      const nextRecs = buildScenarioResponsePlan(nextScenario, nextUavState.detections);
      setScenarioId(nextId);
      setUavLiveState(nextUavState);
      setSelectedDetection(null);
      setFocusedUavDetection(null);
      setActiveOptimalRoute(null);
      setDispatchedZoneTimes({});
      setIsAssessmentRunning(false);
      setAssessmentCompleted(false);
      setAgents(
        buildAgentWorkflowTemplate(
          nextScenario,
          nextRecs,
          nextUavState.detections,
          satelliteLayer
        )
      );
    },
    [clearWorkflowTimers, satelliteLayer]
  );

  const handleTemporalModeChange = useCallback((mode: TemporalMode) => {
    setTemporalMode(sanitizeTemporalMode(mode));
  }, []);

  const handleSatelliteLayerChange = useCallback((layer: SatelliteLayer) => {
    setSatelliteLayer(sanitizeSatelliteLayer(layer));
  }, []);

  const handleToggleLayer = useCallback((key: keyof MapLayerVisibility) => {
    setLayerVisibility((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }, []);

  const handleSelectUavDetection = useCallback((det: UavCanvasDetection) => {
    setTemporalMode('post');
    setLayerVisibility((prev) => (prev.detections ? prev : { ...prev, detections: true }));
    setFocusedUavDetection(det);
    setFocusRequestSeq((seq) => seq + 1);
    setSelectedDetection({
      id: det.id,
      detectionClass:
        det.detectionClass === 'Person'
          ? 'Person'
          : det.detectionClass === 'Vehicle'
            ? 'Vehicle'
            : 'Damaged Building',
      subLabel: `${det.detectionClass} — ${det.label}`,
      confidence: det.confidence,
      lat: det.georef.lat,
      lon: det.georef.lon,
      altMeters: det.georef.altMeters,
      timestamp: det.timestamp,
      uavUnit: det.uavUnit,
      priority: det.detectionClass === 'Person' ? 'Critical' : 'High',
    });
    setActivePage('map');
  }, []);

  // Execute step-by-step 5-agent assessment pipeline (Pending -> Running -> Completed)
  const handleRunAssessment = useCallback(() => {
    clearWorkflowTimers();
    const freshTemplate = buildAgentWorkflowTemplate(
      activeScenario,
      recommendations,
      uavDetectionsSnapshot,
      satelliteLayer
    );

    setTemporalMode('post');
    setIsAssessmentRunning(true);
    setAssessmentCompleted(false);
    setAgents(freshTemplate.map((step) => ({ ...step, status: 'pending' })));

    let elapsed = 80;
    freshTemplate.forEach((step, idx) => {
      const startTimer = window.setTimeout(() => {
        setAgents((prev) =>
          prev.map((a, i) => (i === idx ? { ...a, status: 'running' } : a))
        );
      }, elapsed);
      workflowTimersRef.current.push(startTimer);

      elapsed += step.durationMs;

      const completeTimer = window.setTimeout(() => {
        setAgents((prev) =>
          prev.map((a, i) => (i === idx ? { ...a, status: 'completed' } : a))
        );
        if (idx === freshTemplate.length - 1) {
          setIsAssessmentRunning(false);
          setAssessmentCompleted(true);
        }
      }, elapsed);
      workflowTimersRef.current.push(completeTimer);

      elapsed += 120;
    });
  }, [
    activeScenario,
    recommendations,
    uavDetectionsSnapshot,
    satelliteLayer,
    clearWorkflowTimers,
  ]);

  const handleToggleRoute = useCallback((route: OptimalRoutePlan) => {
    setTemporalMode('post');
    setLayerVisibility((prev) => (prev.roads ? prev : { ...prev, roads: true }));
    setActiveOptimalRoute((prev) => {
      const next = prev?.zoneId === route.zoneId ? null : route;
      if (next) {
        setActivePage('map');
      }
      return next;
    });
  }, []);

  const handleDispatchZone = useCallback(
    (rec: PriorityZoneRecommendation) => {
      if (dispatchedZoneTimes[rec.zoneId]) return;
      if (
        availableInventory.ndrfBoats < rec.allocation.ndrfBoats ||
        availableInventory.ambulances < rec.allocation.ambulances ||
        availableInventory.drones < rec.allocation.drones ||
        availableInventory.medicalKits < rec.allocation.medicalKits
      ) {
        return;
      }
      const nowStr = new Date().toTimeString().slice(0, 8);
      setDispatchedZoneTimes((prev) => ({ ...prev, [rec.zoneId]: nowStr }));
    },
    [dispatchedZoneTimes, availableInventory]
  );

  const handleRecallZone = useCallback((rec: PriorityZoneRecommendation) => {
    setDispatchedZoneTimes((prev) => {
      if (!prev[rec.zoneId]) return prev;
      const next = { ...prev };
      delete next[rec.zoneId];
      return next;
    });
  }, []);

  const handleResetDispatches = useCallback(() => {
    setDispatchedZoneTimes({});
  }, []);

  const dispatchedCount = Object.keys(dispatchedZoneTimes).length;

  return (
    <div className="h-screen w-screen flex flex-col bg-[#090E1A] text-slate-100 overflow-hidden selection:bg-cyan-500/30 selection:text-cyan-100">
      {/* Clean Single-Row Multi-Page Command Header */}
      <HeaderBar
        activePage={activePage}
        onPageChange={setActivePage}
        activeScenario={activeScenario}
        onScenarioChange={handleScenarioChange}
        isAssessmentRunning={isAssessmentRunning}
        assessmentCompleted={assessmentCompleted}
        dispatchedCount={dispatchedCount}
      />

      {/* Active Page Viewport */}
      <main
        aria-label="Aegis-ISRO Multi-Page Workspace"
        className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#090E1A]"
      >
        {/* Page 1: Full-Page Interactive GIS Map (kept mounted for instant zero-reload switching) */}
        <div
          className={activePage === 'map' ? 'flex-1 min-h-0 flex' : 'hidden'}
          aria-hidden={activePage !== 'map'}
        >
          <MapPanel
            isVisible={activePage === 'map'}
            scenario={activeScenario}
            temporalMode={temporalMode}
            onTemporalModeChange={handleTemporalModeChange}
            satelliteLayer={satelliteLayer}
            onSatelliteLayerChange={handleSatelliteLayerChange}
            layerVisibility={layerVisibility}
            onToggleLayer={handleToggleLayer}
            selectedDetection={selectedDetection}
            onSelectDetection={setSelectedDetection}
            uavLiveState={uavLiveState}
            uavIsPlaying={uavIsPlaying}
            onUavPlayingChange={setUavIsPlaying}
            focusedUavDetection={focusedUavDetection}
            focusRequestSeq={focusRequestSeq}
            onSelectUavDetection={handleSelectUavDetection}
            recommendations={recommendations}
            dispatchedZoneTimes={dispatchedZoneTimes}
            activeOptimalRoute={activeOptimalRoute}
            onToggleRoute={handleToggleRoute}
            onClearOptimalRoute={() => setActiveOptimalRoute(null)}
            onNavigatePage={setActivePage}
          />
        </div>

        {/* Page 2: Dedicated Multimodal UAV Stream & Jetson Orin Nano Edge Inference */}
        {activePage === 'uav' && (
          <LeftPanel
            scenario={activeScenario}
            temporalMode={temporalMode}
            selectedUavDetectionId={focusedUavDetection?.id ?? null}
            onSelectUavDetection={handleSelectUavDetection}
            onUavStateUpdate={setUavLiveState}
            simClockRef={simClockRef}
            uavIsPlaying={uavIsPlaying}
            onUavPlayingChange={setUavIsPlaying}
            onOpenFullMap={() => setActivePage('map')}
          />
        )}

        {/* Page 3: Dedicated Agentic AI Assessment & Resource Deployment */}
        {activePage === 'workflow' && (
          <AgenticCommandPage
            scenario={activeScenario}
            temporalMode={temporalMode}
            agents={agents}
            isAssessmentRunning={isAssessmentRunning}
            assessmentCompleted={assessmentCompleted}
            onRunAssessment={handleRunAssessment}
            recommendations={recommendations}
            initialInventory={initialInventory}
            availableInventory={availableInventory}
            dispatchedZoneTimes={dispatchedZoneTimes}
            activeOptimalRoute={activeOptimalRoute}
            onToggleRoute={handleToggleRoute}
            onDispatchZone={handleDispatchZone}
            onRecallZone={handleRecallZone}
            onResetDispatches={handleResetDispatches}
            onOpenFullMap={() => setActivePage('map')}
          />
        )}

        {/* Page 4: Dedicated Georeferencing Accuracy Audit & GeoJSON/CSV Export */}
        {activePage === 'accuracy' && (
          <AccuracyExportPage
            scenario={activeScenario}
            uavDetections={uavDetectionsSnapshot}
            onOpenFullMap={() => setActivePage('map')}
          />
        )}
      </main>
    </div>
  );
}
