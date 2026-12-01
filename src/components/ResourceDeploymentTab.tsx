import React, { useCallback } from 'react';
import {
  Route,
  Send,
  CheckCircle2,
  RotateCcw,
  AlertTriangle,
  Info,
  X,
} from 'lucide-react';
import {
  DisasterScenario,
  OptimalRoutePlan,
  PriorityZoneRecommendation,
  ResourceInventory,
} from '../types/disaster';

interface ResourceDeploymentTabProps {
  scenario: DisasterScenario;
  recommendations: PriorityZoneRecommendation[];
  initialInventory: ResourceInventory;
  availableInventory: ResourceInventory;
  dispatchedZoneTimes: Record<string, string>;
  activeOptimalRoute: OptimalRoutePlan | null;
  assessmentCompleted: boolean;
  onToggleRoute: (route: OptimalRoutePlan) => void;
  onDispatchZone: (rec: PriorityZoneRecommendation) => void;
  onRecallZone: (rec: PriorityZoneRecommendation) => void;
  onResetDispatches: () => void;
  onGoToWorkflow: () => void;
}

export const ResourceDeploymentTab: React.FC<ResourceDeploymentTabProps> = ({
  scenario,
  recommendations,
  initialInventory,
  availableInventory,
  dispatchedZoneTimes,
  activeOptimalRoute,
  assessmentCompleted,
  onToggleRoute,
  onDispatchZone,
  onRecallZone,
  onResetDispatches,
  onGoToWorkflow,
}) => {
  const ndrfUnitLabel =
    scenario.id === 'urban-earthquake' ? 'USAR Units' : 'NDRF Boats';
  const dispatchedCount = Object.keys(dispatchedZoneTimes).length;

  const canAfford = useCallback(
    (alloc: ResourceInventory): boolean =>
      availableInventory.ndrfBoats >= alloc.ndrfBoats &&
      availableInventory.ambulances >= alloc.ambulances &&
      availableInventory.drones >= alloc.drones &&
      availableInventory.medicalKits >= alloc.medicalKits,
    [availableInventory]
  );

  return (
    <div
      id="panel-resources"
      role="tabpanel"
      aria-labelledby="tab-resources"
      className="space-y-4"
    >
      {/* Live Resource Inventory Header */}
      <div className="bg-[#111827]/90 backdrop-blur-md border border-slate-800 rounded-xl p-3.5 space-y-3 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Live Resource Inventory
            </h3>
            <p className="text-xs font-medium text-slate-200 mt-0.5 font-mono tabular-nums">
              {dispatchedCount} of {recommendations.length} priority zones dispatched
            </p>
          </div>
          {dispatchedCount > 0 && (
            <button
              type="button"
              onClick={onResetDispatches}
              aria-label="Recall all dispatched emergency units and restore resource inventory"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-700 hover:border-cyan-400/50 text-[10px] font-medium text-slate-200 hover:text-slate-50 bg-[#090E1A] transition-all cursor-pointer"
              title="Recall all dispatched units and restore inventory"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono tabular-nums">
          {[
            {
              label: ndrfUnitLabel,
              avail: availableInventory.ndrfBoats,
              total: initialInventory.ndrfBoats,
              accent: 'text-amber-300',
            },
            {
              label: 'Ambulances',
              avail: availableInventory.ambulances,
              total: initialInventory.ambulances,
              accent: 'text-cyan-300',
            },
            {
              label: 'UAV Drones',
              avail: availableInventory.drones,
              total: initialInventory.drones,
              accent: 'text-emerald-300',
            },
            {
              label: 'Medical Kits',
              avail: availableInventory.medicalKits,
              total: initialInventory.medicalKits,
              accent: 'text-rose-300',
            },
          ].map((item) => {
            const low = item.avail <= Math.ceil(item.total * 0.25);
            return (
              <div
                key={item.label}
                className="bg-[#090E1A] border border-slate-800 rounded-lg px-2.5 py-2"
              >
                <div className="text-[10px] font-sans uppercase tracking-wider text-slate-400">
                  {item.label}
                </div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span
                    className={`text-base font-semibold ${
                      low ? 'text-rose-400' : item.accent
                    }`}
                  >
                    {item.avail}
                  </span>
                  <span className="text-[10px] text-slate-400">/ {item.total}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Gentle Hint if Agentic Assessment hasn't been run yet */}
      {!assessmentCompleted && (
        <div className="bg-[#111827]/80 backdrop-blur-md border border-slate-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-[11px]">
          <span className="text-slate-300">
            Showing baseline spatial priority model.
          </span>
          <button
            type="button"
            onClick={onGoToWorkflow}
            aria-label="Switch to Agentic Workflow tab to run 5-agent disaster audit"
            className="text-cyan-300 hover:text-cyan-200 font-semibold whitespace-nowrap cursor-pointer transition-colors"
          >
            Run 5-Agent Audit
          </button>
        </div>
      )}

      {/* Ranked Priority Zones with Explainable Breakdown & Controls */}
      <div className="space-y-3.5">
        {recommendations.map((rec) => {
          const isRouteActive = activeOptimalRoute?.zoneId === rec.zoneId;
          const dispatchTime = dispatchedZoneTimes[rec.zoneId];
          const isDispatched = Boolean(dispatchTime);
          const affordable = canAfford(rec.allocation);

          const tierColor =
            rec.priorityTier === 'P1 Critical'
              ? 'text-rose-400'
              : rec.priorityTier === 'P2 High'
                ? 'text-amber-300'
                : 'text-sky-300';

          return (
            <div
              key={rec.zoneId}
              className={`rounded-xl border bg-[#111827]/90 backdrop-blur-md p-3.5 space-y-3 transition-all duration-150 hover:-translate-y-0.5 shadow-sm ${
                isRouteActive
                  ? 'border-cyan-400/65 shadow-[0_0_20px_rgba(34,211,238,0.14)]'
                  : isDispatched
                    ? 'border-emerald-500/45 shadow-[0_0_16px_rgba(16,185,129,0.1)]'
                    : 'border-slate-800 hover:border-slate-700'
              }`}
            >
              {/* Zone Header: Tier + Score */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] font-mono">
                    <span className={`font-semibold uppercase tracking-wide ${tierColor}`}>
                      {rec.priorityTier}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-slate-100 tabular-nums font-semibold">
                      Score {rec.score}/100
                    </span>
                  </div>
                  <h4 className="text-xs font-semibold text-slate-50 mt-1 leading-snug">
                    {rec.zoneName}
                  </h4>
                </div>
                {isDispatched && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-emerald-300 shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Dispatched</span>
                  </span>
                )}
              </div>

              {/* Explainable "Why this priority?" Breakdown */}
              <div className="rounded-lg bg-[#090E1A] border border-slate-800 p-3 space-y-2.5">
                <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider font-semibold text-slate-400">
                  <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                  <span>Why this priority?</span>
                </div>
                <p className="text-[11px] text-slate-200 leading-relaxed">
                  {rec.whySummary}
                </p>

                {/* 4-Factor Score Math Strip */}
                <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-slate-800/80 font-mono tabular-nums text-[10px]">
                  <div>
                    <div className="text-[9px] uppercase tracking-wider text-slate-400">Pop</div>
                    <div className="text-slate-100 mt-0.5">{rec.scoreBreakdown.populationExposure}/30</div>
                  </div>
                  <div>
                    <div className="text-[9px] uppercase tracking-wider text-slate-400">Stranded</div>
                    <div className="text-rose-300 mt-0.5">{rec.scoreBreakdown.strandedCivilians}/30</div>
                  </div>
                  <div>
                    <div className="text-[9px] uppercase tracking-wider text-slate-400">Damage</div>
                    <div className="text-amber-300 mt-0.5">{rec.scoreBreakdown.structuralDamage}/25</div>
                  </div>
                  <div>
                    <div className="text-[9px] uppercase tracking-wider text-slate-400">Access</div>
                    <div className="text-cyan-300 mt-0.5">{rec.scoreBreakdown.accessSeverance}/15</div>
                  </div>
                </div>
              </div>

              {/* Recommended Teams, Equipment & Allocation */}
              <div className="space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400">Assigned Unit</span>
                  <span className="text-slate-100 font-medium text-right truncate max-w-[200px]" title={rec.recommendedTeam}>
                    {rec.recommendedTeam}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400">Staging Origin</span>
                  <span className="text-slate-200 text-right truncate max-w-[200px]" title={rec.route.originFacilityName}>
                    {rec.route.originFacilityName}
                  </span>
                </div>
                <div className="text-[10px] text-slate-300 leading-snug pt-0.5">
                  <span className="uppercase tracking-wider text-slate-400">Equipment: </span>
                  {rec.equipmentList.join(' · ')}
                </div>

                {/* Allocation Package Numbers */}
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-1 font-mono text-[10px] tabular-nums text-cyan-200">
                  <span>{rec.allocation.ndrfBoats} {ndrfUnitLabel}</span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span>{rec.allocation.ambulances} Amb</span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span>{rec.allocation.drones} UAV</span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span>{rec.allocation.medicalKits} Kits</span>
                </div>
              </div>

              {/* Route Avoidance Summary */}
              <div className="text-[10px] text-slate-400 border-t border-slate-800/80 pt-2.5 space-y-0.5">
                <div className="flex items-center justify-between font-mono tabular-nums text-cyan-300">
                  <span>Detour: {rec.route.distanceKm.toFixed(1)} km · ETA {rec.route.etaMinutes} min</span>
                  <span>Clear Corridor</span>
                </div>
                <div className="truncate text-slate-400" title={`Avoids: ${rec.route.avoidedHazard}`}>
                  Avoids: {rec.route.avoidedHazard}
                </div>
              </div>

              {/* Action Controls: Optimal Accessible Route + Dispatch Team */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onToggleRoute(rec.route)}
                  aria-pressed={isRouteActive}
                  aria-label={
                    isRouteActive
                      ? `Hide optimal accessible route to ${rec.zoneName}`
                      : `Show optimal accessible route to ${rec.zoneName}`
                  }
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-medium border transition-all cursor-pointer whitespace-nowrap ${
                    isRouteActive
                      ? 'bg-cyan-500/20 border-cyan-400/65 text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.18)]'
                      : 'bg-[#090E1A] border-slate-700 hover:border-cyan-400/55 text-slate-100'
                  }`}
                >
                  {isRouteActive ? (
                    <>
                      <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Hide Route</span>
                    </>
                  ) : (
                    <>
                      <Route className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
                      <span>Optimal Route</span>
                    </>
                  )}
                </button>

                {isDispatched ? (
                  <button
                    type="button"
                    onClick={() => onRecallZone(rec)}
                    aria-label={`Recall dispatched team from ${rec.zoneName}`}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-medium font-mono tabular-nums border border-emerald-500/45 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 transition-all cursor-pointer whitespace-nowrap"
                    title={`Dispatched at ${dispatchTime}. Click to recall unit.`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Recall ({dispatchTime.slice(0, 5)})</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onDispatchZone(rec)}
                    disabled={!affordable}
                    aria-label={
                      affordable
                        ? `Dispatch emergency response team to ${rec.zoneName}`
                        : `Insufficient resource reserves to dispatch to ${rec.zoneName}`
                    }
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-semibold transition-all duration-150 whitespace-nowrap ${
                      affordable
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 active:scale-[0.99] text-slate-950 shadow-[0_0_14px_rgba(16,185,129,0.25)] cursor-pointer'
                        : 'bg-slate-800/80 border border-slate-700 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {affordable ? (
                      <>
                        <Send className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>Dispatch Team</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3 h-3 text-rose-400 shrink-0" aria-hidden="true" />
                        <span>Low Reserve</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
