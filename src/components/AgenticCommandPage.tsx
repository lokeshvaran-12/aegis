import React, { useRef } from 'react';
import { Map as MapIcon, ShieldAlert } from 'lucide-react';
import {
  AgentStepResult,
  DisasterScenario,
  OptimalRoutePlan,
  PriorityZoneRecommendation,
  ResourceInventory,
  TemporalMode,
} from '../types/disaster';
import { AgenticWorkflowTab } from './AgenticWorkflowTab';
import { ResourceDeploymentTab } from './ResourceDeploymentTab';

interface AgenticCommandPageProps {
  scenario: DisasterScenario;
  temporalMode: TemporalMode;
  agents: AgentStepResult[];
  isAssessmentRunning: boolean;
  assessmentCompleted: boolean;
  onRunAssessment: () => void;
  recommendations: PriorityZoneRecommendation[];
  initialInventory: ResourceInventory;
  availableInventory: ResourceInventory;
  dispatchedZoneTimes: Record<string, string>;
  activeOptimalRoute: OptimalRoutePlan | null;
  onToggleRoute: (route: OptimalRoutePlan) => void;
  onDispatchZone: (rec: PriorityZoneRecommendation) => void;
  onRecallZone: (rec: PriorityZoneRecommendation) => void;
  onResetDispatches: () => void;
  onOpenFullMap: () => void;
}

export const AgenticCommandPage: React.FC<AgenticCommandPageProps> = ({
  scenario,
  temporalMode,
  agents,
  isAssessmentRunning,
  assessmentCompleted,
  onRunAssessment,
  recommendations,
  initialInventory,
  availableInventory,
  dispatchedZoneTimes,
  activeOptimalRoute,
  onToggleRoute,
  onDispatchZone,
  onRecallZone,
  onResetDispatches,
  onOpenFullMap,
}) => {
  const deploymentRef = useRef<HTMLDivElement | null>(null);
  const workflowRef = useRef<HTMLDivElement | null>(null);

  const handleGoToDeployment = () => {
    deploymentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleGoToWorkflow = () => {
    workflowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section
      aria-label="Agentic AI Workflow and Emergency Resource Deployment Page"
      className="flex-1 h-full overflow-y-auto bg-[#090E1A]"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* Page Header Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/90">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-slate-50">
              Agentic AI Assessment &amp; Resource Deployment
            </h2>
            <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{scenario.name}</span>
              <span aria-hidden="true">·</span>
              <span className="text-rose-300 inline-flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {scenario.alertLevel}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-cyan-300">
                ISRO DMSP / TN-SDMA Sync ({temporalMode === 'post' ? 'Post-Event' : 'Baseline'})
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenFullMap}
            aria-label="Return to Full-Page GIS Map"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111827] border border-cyan-500/45 hover:border-cyan-400 text-xs font-medium text-cyan-200 transition-all cursor-pointer whitespace-nowrap"
          >
            <MapIcon className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
            <span>Open Full-Page GIS Map</span>
          </button>
        </div>

        {/* 12-Column Full-Page Split: 5-Agent Pipeline (5 cols) + Ranked Priority Zones & Dispatch (7 cols) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div ref={workflowRef} className="xl:col-span-5">
            <AgenticWorkflowTab
              scenario={scenario}
              agents={agents}
              isRunning={isAssessmentRunning}
              hasCompleted={assessmentCompleted}
              onRunAssessment={onRunAssessment}
              onGoToDeployment={handleGoToDeployment}
            />
          </div>

          <div ref={deploymentRef} className="xl:col-span-7">
            <ResourceDeploymentTab
              scenario={scenario}
              recommendations={recommendations}
              initialInventory={initialInventory}
              availableInventory={availableInventory}
              dispatchedZoneTimes={dispatchedZoneTimes}
              activeOptimalRoute={activeOptimalRoute}
              assessmentCompleted={assessmentCompleted}
              onToggleRoute={onToggleRoute}
              onDispatchZone={onDispatchZone}
              onRecallZone={onRecallZone}
              onResetDispatches={onResetDispatches}
              onGoToWorkflow={handleGoToWorkflow}
            />
          </div>
        </div>
      </div>
    </section>
  );
};
