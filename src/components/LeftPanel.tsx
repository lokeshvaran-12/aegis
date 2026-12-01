import React, { useEffect, useMemo, useState } from 'react';
import {
  Cpu,
  Pause,
  Play,
  Radio,
  Zap,
  Activity,
  Gauge,
  Map as MapIcon,
} from 'lucide-react';
import {
  DisasterScenario,
  EdgeInferenceMetrics,
  TemporalMode,
  UavCanvasDetection,
  UavLiveState,
} from '../types/disaster';
import { UavFeedWidget, UavSimClock } from './UavFeedWidget';

interface LeftPanelProps {
  scenario: DisasterScenario;
  temporalMode: TemporalMode;
  selectedUavDetectionId: string | null;
  onSelectUavDetection: (detection: UavCanvasDetection) => void;
  onUavStateUpdate: (state: UavLiveState) => void;
  simClockRef: React.MutableRefObject<UavSimClock>;
  uavIsPlaying: boolean;
  onUavPlayingChange: (playing: boolean) => void;
  onOpenFullMap: () => void;
}

export const LeftPanel: React.FC<LeftPanelProps> = ({
  scenario,
  temporalMode,
  selectedUavDetectionId,
  onSelectUavDetection,
  onUavStateUpdate,
  simClockRef,
  uavIsPlaying,
  onUavPlayingChange,
  onOpenFullMap,
}) => {
  const [telemetryPaused, setTelemetryPaused] = useState(false);
  const [edgeState, setEdgeState] = useState<{
    metrics: EdgeInferenceMetrics;
    fpsHistory: number[];
  }>({
    fpsHistory: [
      29.1, 29.8, 30.2, 29.5, 30.4, 28.9, 29.7, 30.1, 29.6, 30.0, 29.4, 30.3,
    ],
    metrics: {
      fps: 29.8,
      latencyMs: 16.4,
      modelName: 'YOLOv8-Edge-INT8',
      powerDrawW: 12.6,
      maxPowerW: 15.0,
      gpuTempC: 54.2,
      gpuUtilPct: 76,
      memoryUsedGb: 4.8,
      memoryTotalGb: 8.0,
      framesProcessed: 18420,
    },
  });

  // Simulate realistic Jetson Orin Nano telemetry jitter with pure atomic state updates
  useEffect(() => {
    if (telemetryPaused) return;
    const interval = window.setInterval(() => {
      setEdgeState(({ metrics: prev, fpsHistory: hist }) => {
        const loadBias = temporalMode === 'post' ? 1 : -0.4;
        const nextFps = Number(
          Math.max(26.5, Math.min(31.8, prev.fps + (Math.random() - 0.5) * 1.4)).toFixed(1)
        );
        const nextLatency = Number(
          Math.max(
            13.2,
            Math.min(21.4, 16.2 + loadBias + (30 - nextFps) * 0.9 + (Math.random() - 0.5) * 0.8)
          ).toFixed(1)
        );
        const nextPower = Number(
          Math.max(10.4, Math.min(14.6, 12.2 + loadBias * 0.6 + (Math.random() - 0.5) * 0.6)).toFixed(
            1
          )
        );
        const nextTemp = Number(
          Math.max(49.0, Math.min(62.5, prev.gpuTempC + (Math.random() - 0.48) * 0.5)).toFixed(1)
        );
        const nextUtil = Math.round(
          Math.max(64, Math.min(91, 75 + loadBias * 5 + (Math.random() - 0.5) * 6))
        );

        return {
          fpsHistory: [...hist.slice(1), nextFps],
          metrics: {
            ...prev,
            fps: nextFps,
            latencyMs: nextLatency,
            powerDrawW: nextPower,
            gpuTempC: nextTemp,
            gpuUtilPct: nextUtil,
            framesProcessed: prev.framesProcessed + Math.round(nextFps),
          },
        };
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [telemetryPaused, temporalMode]);

  const { metrics, fpsHistory } = edgeState;

  const sparklinePoints = useMemo(
    () =>
      fpsHistory
        .map((val, idx) => {
          const x = (idx / Math.max(1, fpsHistory.length - 1)) * 180;
          const normalized = (val - 24) / 10;
          const y = 32 - Math.max(2, Math.min(30, normalized * 30));
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' '),
    [fpsHistory]
  );

  const powerPct = Math.min(100, (metrics.powerDrawW / metrics.maxPowerW) * 100);

  const edgePipelineCard = (
    <div className="bg-[#111827]/90 backdrop-blur-md border border-slate-800 rounded-xl p-4 space-y-3.5 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-cyan-400" aria-hidden="true" />
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-200">
            Edge Inference Pipeline
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setTelemetryPaused((p) => !p)}
          aria-pressed={telemetryPaused}
          aria-label={
            telemetryPaused
              ? 'Resume Jetson Orin Nano edge telemetry stream'
              : 'Pause Jetson Orin Nano edge telemetry stream'
          }
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:text-slate-50 bg-[#090E1A] border border-slate-800 hover:border-cyan-400/50 rounded-lg transition-all cursor-pointer"
          title={telemetryPaused ? 'Resume live telemetry' : 'Pause live telemetry'}
        >
          {telemetryPaused ? (
            <>
              <Play className="w-3 h-3 text-emerald-400" aria-hidden="true" />
              <span>Resume</span>
            </>
          ) : (
            <>
              <Pause className="w-3 h-3 text-slate-300" aria-hidden="true" />
              <span>Pause</span>
            </>
          )}
        </button>
      </div>

      {/* Hardware & Model Header */}
      <div className="bg-[#090E1A] border border-slate-800 rounded-lg p-3 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[11px] uppercase tracking-wider text-slate-400">
            NVIDIA Jetson Orin Nano
          </span>
          <span className="font-mono text-emerald-400 font-semibold tabular-nums">
            {telemetryPaused ? 'Paused' : 'Nominal'}
          </span>
        </div>
        <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
          <span className="text-[11px] uppercase tracking-wider text-slate-400">Model</span>
          <span className="font-mono font-semibold text-cyan-200">{metrics.modelName}</span>
        </div>
      </div>

      {/* Primary 2x2 Telemetry Readouts */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="bg-[#090E1A] border border-slate-800 hover:border-slate-700 transition-colors rounded-lg p-3">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400">
            <span>Throughput</span>
            <Activity className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
          </div>
          <div className="mt-1.5 flex items-baseline">
            <span className="text-xl font-mono font-semibold tabular-nums text-slate-50">
              {metrics.fps.toFixed(1)}
            </span>
            <span className="text-[11px] font-mono text-slate-400 ml-1">FPS</span>
          </div>
        </div>

        <div className="bg-[#090E1A] border border-slate-800 hover:border-slate-700 transition-colors rounded-lg p-3">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400">
            <span>Latency</span>
            <Gauge className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
          </div>
          <div className="mt-1.5 flex items-baseline">
            <span className="text-xl font-mono font-semibold tabular-nums text-slate-50">
              {metrics.latencyMs.toFixed(1)}
            </span>
            <span className="text-[11px] font-mono text-slate-400 ml-1">ms</span>
          </div>
        </div>

        <div className="bg-[#090E1A] border border-slate-800 hover:border-slate-700 transition-colors rounded-lg p-3">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400">
            <span>Power</span>
            <Zap className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
          </div>
          <div className="mt-1.5 flex items-baseline">
            <span className="text-xl font-mono font-semibold tabular-nums text-slate-50">
              {metrics.powerDrawW.toFixed(1)}
            </span>
            <span className="text-[11px] font-mono text-slate-400 ml-1">
              / {metrics.maxPowerW}W
            </span>
          </div>
        </div>

        <div className="bg-[#090E1A] border border-slate-800 hover:border-slate-700 transition-colors rounded-lg p-3">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400">
            <span>GPU Temp</span>
            <Radio className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
          </div>
          <div className="mt-1.5 flex items-baseline">
            <span className="text-xl font-mono font-semibold tabular-nums text-slate-50">
              {metrics.gpuTempC.toFixed(1)}
            </span>
            <span className="text-[11px] font-mono text-slate-400 ml-1">°C</span>
          </div>
        </div>
      </div>

      {/* FPS Stability Sparkline & Resource Bars */}
      <div className="bg-[#090E1A] border border-slate-800 rounded-lg p-3 space-y-3">
        <div>
          <div className="flex items-center justify-between text-[11px] mb-1.5">
            <span className="uppercase tracking-wider text-slate-400">FPS Stability (12s)</span>
            <span className="font-mono tabular-nums text-cyan-300 text-[11px]">
              {metrics.framesProcessed.toLocaleString()} frames
            </span>
          </div>
          <svg
            viewBox="0 0 180 34"
            className="w-full h-9 overflow-visible"
            role="img"
            aria-label="Edge GPU FPS stability trend"
          >
            <line x1="0" y1="17" x2="180" y2="17" stroke="#1E293B" strokeDasharray="2 2" strokeWidth="1" />
            <polyline
              fill="none"
              stroke="#22D3EE"
              strokeWidth="1.8"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={sparklinePoints}
            />
          </svg>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className="uppercase tracking-wider text-slate-400">TensorRT Compute</span>
              <span className="font-mono tabular-nums text-slate-200">{metrics.gpuUtilPct}%</span>
            </div>
            <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-300"
                style={{ width: `${metrics.gpuUtilPct}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className="uppercase tracking-wider text-slate-400">Power (15W Mode)</span>
              <span className="font-mono tabular-nums text-slate-200">
                {powerPct.toFixed(0)}%
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  powerPct > 90 ? 'bg-rose-500' : 'bg-amber-400'
                }`}
                style={{ width: `${powerPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <section
      aria-label="Multimodal UAV Feed and Edge Inference Page"
      className="flex-1 h-full overflow-y-auto bg-[#090E1A]"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* Page Header Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/90">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-slate-50">
              Multimodal UAV Feed &amp; Edge Inference
            </h2>
            <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
              {scenario.uavMission.callsign} · {scenario.name} · Downlink{' '}
              <span className="text-cyan-300">{scenario.uavMission.linkMbps} Mbps</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenFullMap}
            aria-label="Return to Full-Page GIS Map"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111827] border border-cyan-500/45 hover:border-cyan-400 text-xs font-medium text-cyan-200 transition-all cursor-pointer"
          >
            <MapIcon className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
            <span>Open Full-Page GIS Map</span>
          </button>
        </div>

        {/* 12-Column Full-Page UAV & Edge Layout */}
        <UavFeedWidget
          scenario={scenario}
          selectedDetectionId={selectedUavDetectionId}
          onSelectUavDetection={onSelectUavDetection}
          onUavStateUpdate={onUavStateUpdate}
          simClockRef={simClockRef}
          isPlaying={uavIsPlaying}
          onPlayingChange={onUavPlayingChange}
          edgePipelineSlot={edgePipelineCard}
        />
      </div>
    </section>
  );
};
