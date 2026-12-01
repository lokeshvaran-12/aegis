import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  Play,
  Pause,
  SkipForward,
  Scan,
  ChevronDown,
  ChevronRight,
  Crosshair,
  Video,
  MapPin,
} from 'lucide-react';
import {
  DisasterScenario,
  UavCanvasDetection,
  UavDetectionClass,
  UavLiveState,
} from '../types/disaster';
import {
  DEFAULT_CAMERA_INTRINSICS,
  computeCameraFootprint,
} from '../utils/georeference';
import {
  computeFrameDetections,
  renderUavCanvasFrame,
  sampleUavTelemetry,
} from '../utils/uavSimulation';

export interface UavSimClock {
  simTimeSec: number;
  frameIndex: number;
}

interface UavFeedWidgetProps {
  scenario: DisasterScenario;
  selectedDetectionId: string | null;
  onSelectUavDetection: (detection: UavCanvasDetection) => void;
  onUavStateUpdate: (state: UavLiveState) => void;
  simClockRef: React.MutableRefObject<UavSimClock>;
  isPlaying: boolean;
  onPlayingChange: (playing: boolean) => void;
  edgePipelineSlot?: React.ReactNode;
}

const FRAME_STEP_SEC = 0.35;

function getClassTextColor(cls: UavDetectionClass): string {
  switch (cls) {
    case 'Person':
      return 'text-rose-400';
    case 'Vehicle':
      return 'text-amber-400';
    case 'Damaged_Building':
      return 'text-rose-300';
    case 'Blocked_Road':
      return 'text-red-400';
  }
}

export const UavFeedWidget: React.FC<UavFeedWidgetProps> = ({
  scenario,
  selectedDetectionId,
  onSelectUavDetection,
  onUavStateUpdate,
  simClockRef,
  isPlaying,
  onPlayingChange,
  edgePipelineSlot,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastRafTimestampRef = useRef<number | null>(null);
  const lastUiSyncRef = useRef<number>(0);
  const latestDetectionsRef = useRef<UavCanvasDetection[]>([]);

  const [showBoundingBoxes, setShowBoundingBoxes] = useState<boolean>(true);
  const [telemetryOpen, setTelemetryOpen] = useState<boolean>(true);
  const [hoveredDetId, setHoveredDetId] = useState<string | null>(null);

  const showBoundingBoxesRef = useRef<boolean>(showBoundingBoxes);
  const selectedDetectionIdRef = useRef<string | null>(selectedDetectionId);
  const onUavStateUpdateRef = useRef(onUavStateUpdate);

  showBoundingBoxesRef.current = showBoundingBoxes;
  selectedDetectionIdRef.current = selectedDetectionId;
  onUavStateUpdateRef.current = onUavStateUpdate;

  const [liveState, setLiveState] = useState<UavLiveState>(() => {
    const telemetry = sampleUavTelemetry(
      scenario,
      simClockRef.current.simTimeSec,
      simClockRef.current.frameIndex
    );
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
  });

  // Evaluate & render a single frame at current shared simClockRef
  const evaluateAndRender = useCallback(
    (forceStateSync: boolean, nowMs: number) => {
      const telemetry = sampleUavTelemetry(
        scenario,
        simClockRef.current.simTimeSec,
        simClockRef.current.frameIndex
      );
      const detections = computeFrameDetections(
        scenario,
        telemetry,
        DEFAULT_CAMERA_INTRINSICS
      );
      latestDetectionsRef.current = detections;

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderUavCanvasFrame(ctx, scenario, telemetry, detections, {
            showBoundingBoxes: showBoundingBoxesRef.current,
            selectedDetectionId: selectedDetectionIdRef.current,
            simTimeSec: simClockRef.current.simTimeSec,
            intrinsics: DEFAULT_CAMERA_INTRINSICS,
          });
        }
      }

      // Sync React HUD + Leaflet Drone Marker at ~10 Hz or immediately on step/scenario change
      if (forceStateSync || nowMs - lastUiSyncRef.current >= 100) {
        lastUiSyncRef.current = nowMs;
        const footprint = computeCameraFootprint(
          telemetry,
          DEFAULT_CAMERA_INTRINSICS
        );
        const nextState: UavLiveState = {
          telemetry,
          intrinsics: DEFAULT_CAMERA_INTRINSICS,
          footprint,
          detections,
        };
        setLiveState(nextState);
        onUavStateUpdateRef.current(nextState);
      }
    },
    [scenario, simClockRef]
  );

  // Immediately render current flight frame on mount or scenario switch
  useEffect(() => {
    lastRafTimestampRef.current = null;
    evaluateAndRender(true, performance.now());
  }, [scenario.id, evaluateAndRender]);

  // Re-render canvas immediately if bounding-box toggle or selection changes (never resets flight time)
  useEffect(() => {
    evaluateAndRender(false, performance.now());
  }, [showBoundingBoxes, selectedDetectionId, evaluateAndRender]);

  // Main requestAnimationFrame live playback loop
  useEffect(() => {
    if (!isPlaying) {
      lastRafTimestampRef.current = null;
      return;
    }

    let rafId = 0;
    const tick = (nowMs: number) => {
      if (lastRafTimestampRef.current !== null) {
        const dtSec = Math.min(0.1, (nowMs - lastRafTimestampRef.current) / 1000);
        simClockRef.current.simTimeSec += dtSec;
        simClockRef.current.frameIndex += 1;
      }
      lastRafTimestampRef.current = nowMs;
      evaluateAndRender(false, nowMs);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, evaluateAndRender, simClockRef]);

  const handleFrameStep = useCallback(() => {
    onPlayingChange(false);
    simClockRef.current.simTimeSec += FRAME_STEP_SEC;
    simClockRef.current.frameIndex += 1;
    evaluateAndRender(true, performance.now());
  }, [evaluateAndRender, onPlayingChange, simClockRef]);

  const hitTestCanvas = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>): UavCanvasDetection | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;

      const u = ((e.clientX - rect.left) / rect.width) * DEFAULT_CAMERA_INTRINSICS.imageWidthPx;
      const v = ((e.clientY - rect.top) / rect.height) * DEFAULT_CAMERA_INTRINSICS.imageHeightPx;

      // Prefer smallest matching in-frame bounding box (e.g., Person over Blocked_Road)
      const candidates = latestDetectionsRef.current
        .filter(
          (d) =>
            d.inFrame &&
            u >= d.bbox.x - 4 &&
            u <= d.bbox.x + d.bbox.w + 4 &&
            v >= d.bbox.y - 18 &&
            v <= d.bbox.y + d.bbox.h + 4
        )
        .sort((a, b) => a.bbox.w * a.bbox.h - b.bbox.w * b.bbox.h);

      return candidates[0] ?? null;
    },
    []
  );

  const handleCanvasClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const hit = hitTestCanvas(e);
      if (hit) {
        onSelectUavDetection(hit);
      }
    },
    [hitTestCanvas, onSelectUavDetection]
  );

  const handleCanvasMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const hit = hitTestCanvas(e);
      setHoveredDetId(hit ? hit.id : null);
    },
    [hitTestCanvas]
  );

  const sortedDetections = useMemo(
    () =>
      [...liveState.detections].sort((a, b) => {
        if (a.inFrame !== b.inFrame) return a.inFrame ? -1 : 1;
        return b.confidence - a.confidence;
      }),
    [liveState.detections]
  );

  const inFrameCount = useMemo(
    () => liveState.detections.filter((d) => d.inFrame).length,
    [liveState.detections]
  );
  const { telemetry, intrinsics } = liveState;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Primary Column (7 cols): Live Aerial UAV Video Canvas + Georeferenced Detection Table */}
      <div className="xl:col-span-7 space-y-5">
        <div className="bg-[#111827]/90 backdrop-blur-md border border-slate-800 rounded-xl p-4 space-y-3.5 shadow-sm">
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-200 min-w-0">
              <Video className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
              <span className="truncate">Annotated Aerial UAV Stream</span>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums">
              <span className="text-slate-400">Frame #{telemetry.frameIndex}</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-cyan-300 font-medium">
                {isPlaying ? 'Live Sim' : 'Paused'} · {inFrameCount} in FOV
              </span>
            </div>
          </div>

          {/* HTML5 Procedural Aerial Drone Canvas */}
          <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-[#050810] shadow-[0_8px_30px_rgba(0,0,0,0.5)]">
            <canvas
              ref={canvasRef}
              width={DEFAULT_CAMERA_INTRINSICS.imageWidthPx}
              height={DEFAULT_CAMERA_INTRINSICS.imageHeightPx}
              onClick={handleCanvasClick}
              onMouseMove={handleCanvasMouseMove}
              onMouseLeave={() => setHoveredDetId(null)}
              aria-label="Live annotated aerial UAV disaster flyover canvas"
              className={`w-full aspect-[16/10] block ${
                hoveredDetId ? 'cursor-pointer' : 'cursor-crosshair'
              }`}
            />
          </div>

          {/* Playback & Overlay Controls */}
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="UAV feed playback and overlay controls"
          >
            <button
              type="button"
              onClick={() => onPlayingChange(!isPlaying)}
              aria-label={isPlaying ? 'Pause aerial UAV simulation feed' : 'Play aerial UAV simulation feed'}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-700/90 bg-[#090E1A] hover:border-cyan-400/50 text-slate-100 transition-all cursor-pointer whitespace-nowrap"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Play</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleFrameStep}
              aria-label="Pause and step UAV feed forward by one frame"
              title="Pause and step forward one simulation frame"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-700/90 bg-[#090E1A] hover:border-cyan-400/50 text-slate-200 transition-all cursor-pointer whitespace-nowrap"
            >
              <SkipForward className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />
              <span>Frame-Step</span>
            </button>

            <button
              type="button"
              onClick={() => setShowBoundingBoxes((b) => !b)}
              aria-pressed={showBoundingBoxes}
              aria-label={
                showBoundingBoxes
                  ? 'Hide detection bounding boxes on UAV feed'
                  : 'Show detection bounding boxes on UAV feed'
              }
              className={`ml-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-all cursor-pointer whitespace-nowrap ${
                showBoundingBoxes
                  ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200 shadow-[0_0_12px_rgba(6,182,212,0.14)]'
                  : 'border-slate-700/90 bg-[#090E1A] text-slate-300 hover:text-slate-100'
              }`}
            >
              <Scan className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{showBoundingBoxes ? 'Bounding Boxes: On' : 'Bounding Boxes: Off'}</span>
            </button>
          </div>
        </div>

        {/* Georeferenced Detection Table (Click to jump to Full-Page Map & Highlight) */}
        <div className="bg-[#111827]/90 backdrop-blur-md border border-slate-800 rounded-xl overflow-hidden shadow-sm">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-300">
              Georeferenced UAV Detections ({sortedDetections.length})
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-cyan-300">
              <MapPin className="w-3 h-3" aria-hidden="true" />
              <span>Click any detection to locate on Full-Page GIS Map</span>
            </span>
          </div>

          <div className="max-h-[300px] overflow-y-auto divide-y divide-slate-800/80">
            {sortedDetections.map((det) => {
              const isSelected = det.id === selectedDetectionId;
              return (
                <button
                  key={det.id}
                  type="button"
                  onClick={() => onSelectUavDetection(det)}
                  aria-label={`Locate ${det.detectionClass} detection ${det.id} at ${det.georef.lat.toFixed(4)} North, ${det.georef.lon.toFixed(4)} East on map`}
                  className={`w-full px-4 py-2.5 text-left transition-all cursor-pointer grid grid-cols-12 items-center gap-2 ${
                    isSelected ? 'bg-cyan-500/15' : 'hover:bg-slate-800/60'
                  }`}
                >
                  <div className="col-span-4 min-w-0">
                    <div className={`text-xs font-mono font-semibold truncate ${getClassTextColor(det.detectionClass)}`}>
                      {det.detectionClass}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      {det.label}
                    </div>
                  </div>

                  <div className="col-span-4 font-mono tabular-nums text-[11px] text-slate-200 truncate">
                    {det.georef.lat.toFixed(5)}°N, {det.georef.lon.toFixed(5)}°E
                  </div>

                  <div className="col-span-2 font-mono tabular-nums text-[11px] text-slate-300 flex items-center gap-1">
                    {det.inFrame ? (
                      <>
                        <Crosshair className="w-3 h-3 text-cyan-400 shrink-0" aria-hidden="true" />
                        <span>
                          ({det.pixelCenter.u.toFixed(0)},{det.pixelCenter.v.toFixed(0)})
                        </span>
                      </>
                    ) : (
                      <span>{det.georef.altMeters.toFixed(1)} m</span>
                    )}
                  </div>

                  <div className="col-span-2 text-right font-mono tabular-nums text-[11px] flex items-center justify-end gap-1.5">
                    {det.inFrame ? (
                      <span className="text-cyan-300">FOV</span>
                    ) : (
                      <span className="text-slate-400">Trk</span>
                    )}
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-slate-100 font-semibold">{det.confidence.toFixed(1)}%</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Secondary Column (5 cols): UAV Telemetry & Intrinsics + Edge Inference Pipeline */}
      <div className="xl:col-span-5 space-y-5">
        {/* Collapsible UAV Telemetry & Camera Intrinsics Panel */}
        <div className="rounded-xl border border-slate-800 bg-[#111827]/90 backdrop-blur-md overflow-hidden shadow-sm">
          <button
            type="button"
            onClick={() => setTelemetryOpen((o) => !o)}
            aria-expanded={telemetryOpen}
            aria-label="Toggle UAV GNSS telemetry and calibrated camera intrinsics panel"
            className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-slate-100 hover:bg-slate-800/50 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-1.5 uppercase tracking-wider text-[11px]">
              {telemetryOpen ? (
                <ChevronDown className="w-4 h-4 text-cyan-400" aria-hidden="true" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-300" aria-hidden="true" />
              )}
              <span>UAV Telemetry &amp; Camera Intrinsics</span>
            </span>
            <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
              Pinhole Georef
            </span>
          </button>

          {telemetryOpen && (
            <div className="px-4 pb-4 pt-3 border-t border-slate-800/80 space-y-3.5 text-xs">
              {/* UAV GNSS */}
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
                  UAV GNSS Position
                </div>
                <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                  <div className="bg-[#090E1A] border border-slate-800 rounded-lg px-2.5 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Lat</div>
                    <div className="text-slate-100 font-semibold mt-0.5">{telemetry.lat.toFixed(5)}°</div>
                  </div>
                  <div className="bg-[#090E1A] border border-slate-800 rounded-lg px-2.5 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Lon</div>
                    <div className="text-slate-100 font-semibold mt-0.5">{telemetry.lon.toFixed(5)}°</div>
                  </div>
                  <div className="bg-[#090E1A] border border-slate-800 rounded-lg px-2.5 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Alt (AGL)</div>
                    <div className="text-cyan-300 font-semibold mt-0.5">{telemetry.altMeters.toFixed(1)} m</div>
                  </div>
                </div>
              </div>

              {/* Camera Orientation */}
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
                  Camera Orientation (Gimbal)
                </div>
                <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                  <div className="bg-[#090E1A] border border-slate-800 rounded-lg px-2.5 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Roll</div>
                    <div className="text-slate-100 font-semibold mt-0.5">{telemetry.rollDeg.toFixed(1)}°</div>
                  </div>
                  <div className="bg-[#090E1A] border border-slate-800 rounded-lg px-2.5 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Pitch</div>
                    <div className="text-slate-100 font-semibold mt-0.5">{telemetry.pitchDeg.toFixed(1)}°</div>
                  </div>
                  <div className="bg-[#090E1A] border border-slate-800 rounded-lg px-2.5 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Yaw</div>
                    <div className="text-amber-300 font-semibold mt-0.5">{telemetry.yawDeg.toFixed(1)}°</div>
                  </div>
                </div>
              </div>

              {/* Camera Intrinsics */}
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
                  Camera Intrinsics (Calibrated)
                </div>
                <div className="bg-[#090E1A] border border-slate-800 rounded-lg px-3 py-2.5 space-y-2 font-mono tabular-nums text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Focal Length (f)</span>
                    <span className="text-slate-100 font-medium">{intrinsics.focalLengthMm.toFixed(1)} mm</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Sensor W × H</span>
                    <span className="text-slate-100 font-medium">
                      {intrinsics.sensorWidthMm.toFixed(1)} × {intrinsics.sensorHeightMm.toFixed(2)} mm
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Principal Point (cx, cy)</span>
                    <span className="text-slate-100 font-medium">
                      ({intrinsics.cx.toFixed(0)}, {intrinsics.cy.toFixed(0)}) px
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Jetson Orin Nano Edge Inference Pipeline Slot */}
        {edgePipelineSlot}
      </div>
    </div>
  );
};
