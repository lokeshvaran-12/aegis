import React, { useState } from 'react';
import {
  Play,
  RotateCcw,
  CheckCircle2,
  Clock,
  Loader2,
  ChevronDown,
  ChevronRight,
  ArrowRight,
} from 'lucide-react';
import { AgentStepResult, DisasterScenario } from '../types/disaster';

interface AgenticWorkflowTabProps {
  scenario: DisasterScenario;
  agents: AgentStepResult[];
  isRunning: boolean;
  hasCompleted: boolean;
  onRunAssessment: () => void;
  onGoToDeployment: () => void;
}

export const AgenticWorkflowTab: React.FC<AgenticWorkflowTabProps> = ({
  scenario,
  agents,
  isRunning,
  hasCompleted,
  onRunAssessment,
  onGoToDeployment,
}) => {
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});

  const completedCount = agents.filter((a) => a.status === 'completed').length;
  const runningAgent = agents.find((a) => a.status === 'running');

  const toggleLogs = (id: string) => {
    setCollapsedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const liveAnnouncement = isRunning && runningAgent
    ? `Running agent ${runningAgent.order} of ${agents.length}: ${runningAgent.name}.`
    : hasCompleted
      ? `All 5 assessment agents completed for ${scenario.name}. Resource deployment recommendations are ready.`
      : `${completedCount} of ${agents.length} agents completed for ${scenario.name}.`;

  return (
    <div
      id="panel-workflow"
      role="tabpanel"
      aria-labelledby="tab-workflow"
      className="space-y-4"
    >
      {/* Screen-reader live region announcing step-by-step agent transitions */}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Execution Control Header */}
      <div className="bg-[#111827]/90 backdrop-blur-md border border-slate-800 rounded-xl p-3.5 space-y-3 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Multi-Agent Assessment Pipeline
            </h3>
            <p className="text-xs font-medium text-slate-100 mt-1">
              5 specialised agents synced to {scenario.name}
            </p>
          </div>
          <span className="font-mono text-xs font-semibold tabular-nums text-cyan-300 shrink-0">
            {completedCount}/5
          </span>
        </div>

        {/* Progress Bar */}
        <div
          role="progressbar"
          aria-label="Agentic assessment progress"
          aria-valuemin={0}
          aria-valuemax={agents.length}
          aria-valuenow={completedCount}
          className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden"
        >
          <div
            className={`h-full transition-all duration-300 ${
              hasCompleted
                ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                : 'bg-gradient-to-r from-cyan-500 to-sky-400'
            }`}
            style={{
              width: `${
                ((completedCount + (runningAgent ? 0.45 : 0)) / Math.max(1, agents.length)) * 100
              }%`,
            }}
          />
        </div>

        {/* Primary Action Button */}
        <button
          type="button"
          onClick={onRunAssessment}
          disabled={isRunning}
          aria-label={
            isRunning
              ? `Running agent ${runningAgent?.order ?? completedCount + 1} of 5`
              : hasCompleted
                ? 'Re-run 5-agent disaster assessment'
                : 'Run 5-agent disaster assessment'
          }
          className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all duration-150 cursor-pointer ${
            isRunning
              ? 'bg-cyan-500/15 border border-cyan-400/50 text-cyan-200 shadow-[0_0_16px_rgba(34,211,238,0.18)] cursor-wait'
              : 'bg-gradient-to-r from-cyan-500 to-sky-400 hover:from-cyan-400 hover:to-sky-300 active:scale-[0.99] text-slate-950 shadow-[0_0_18px_rgba(6,182,212,0.28)]'
          }`}
        >
          {isRunning ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              <span>
                Running Agent {runningAgent?.order ?? completedCount + 1} of 5…
              </span>
            </>
          ) : hasCompleted ? (
            <>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Re-run Agentic Assessment</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>Run Agentic Assessment</span>
            </>
          )}
        </button>
      </div>

      {/* Completion Callout -> Jump to Resource Deployment */}
      {hasCompleted && !isRunning && (
        <div className="bg-emerald-500/10 backdrop-blur-md border border-emerald-500/40 rounded-xl p-3.5 flex items-center justify-between gap-2.5 shadow-[0_0_18px_rgba(16,185,129,0.1)]">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-emerald-300">
              Assessment Complete
            </p>
            <p className="text-[11px] text-slate-200 mt-0.5">
              Priority zones, routes &amp; dispatch allocations ready.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToDeployment}
            aria-label="Open Resource Deployment tab"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-[11px] font-semibold text-emerald-200 transition-all shrink-0 cursor-pointer whitespace-nowrap"
          >
            <span>Deploy</span>
            <ArrowRight className="w-3 h-3" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* 5 Specialised Agents Vertical Stepper / Timeline with aria-live status log */}
      <div className="relative space-y-3" aria-live="polite" aria-relevant="additions text">
        {agents.map((agent, index) => {
          const isCollapsed = collapsedIds[agent.id] ?? false;
          const showLogs =
            (agent.status === 'running' || agent.status === 'completed') && !isCollapsed;
          const isLast = index === agents.length - 1;

          const cardClass =
            agent.status === 'running'
              ? 'border-cyan-400/55 bg-[#111827]/95 shadow-[0_0_20px_rgba(34,211,238,0.12)]'
              : agent.status === 'completed'
                ? 'border-emerald-500/35 bg-[#111827]/90 hover:border-emerald-500/50'
                : 'border-slate-800 bg-[#111827]/65 hover:border-slate-700';

          const railColor =
            agent.status === 'completed'
              ? 'bg-emerald-500/55'
              : agent.status === 'running'
                ? 'bg-cyan-400/55'
                : 'bg-slate-800';

          return (
            <div key={agent.id} className="relative flex items-stretch gap-3">
              {/* Vertical Timeline Rail & Glowing Status Dot */}
              <div className="flex flex-col items-center shrink-0 pt-3">
                {agent.status === 'running' ? (
                  <span
                    className="relative flex h-5 w-5 items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <span className="animate-ping absolute inline-flex h-5 w-5 rounded-full bg-cyan-400 opacity-50" />
                    <span className="relative inline-flex h-3 w-3 rounded-full bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.9)]" />
                  </span>
                ) : agent.status === 'completed' ? (
                  <span
                    className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 border border-emerald-400 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.4)] shrink-0"
                    aria-hidden="true"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  </span>
                ) : (
                  <span
                    className="flex h-5 w-5 items-center justify-center rounded-full bg-[#090E1A] border border-slate-700 font-mono text-[10px] font-semibold text-slate-400 tabular-nums shrink-0"
                    aria-hidden="true"
                  >
                    {agent.order}
                  </span>
                )}

                {!isLast && (
                  <div
                    className={`w-px flex-1 mt-1.5 -mb-4 transition-colors duration-300 ${railColor}`}
                    aria-hidden="true"
                  />
                )}
              </div>

              {/* Agent Stepper Card */}
              <div
                className={`flex-1 min-w-0 rounded-xl border backdrop-blur-md transition-all duration-150 ${cardClass}`}
              >
                {/* Agent Card Header */}
                <button
                  type="button"
                  onClick={() => toggleLogs(agent.id)}
                  aria-expanded={showLogs}
                  aria-label={`${agent.name} status ${agent.status}. Toggle reasoning logs`}
                  className="w-full px-3.5 py-2.5 text-left flex items-start justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-100 leading-snug">
                      {agent.name}
                    </p>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400 mt-0.5">
                      {agent.roleTag}
                    </p>
                  </div>

                  {/* Live Status Indicator (Text + Icon, Non-Hue-Only) */}
                  <div className="flex items-center gap-1.5 shrink-0 mt-0.5">
                    {agent.status === 'completed' && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Done</span>
                      </span>
                    )}
                    {agent.status === 'running' && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-cyan-300">
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                        <span>Running</span>
                      </span>
                    )}
                    {agent.status === 'pending' && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-400">
                        <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>Pending</span>
                      </span>
                    )}

                    {agent.status !== 'pending' &&
                      (isCollapsed ? (
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                      ))}
                  </div>
                </button>

                {/* Reasoning Logs & Summary */}
                {showLogs && (
                  <div className="px-3.5 pb-3.5 pt-2.5 border-t border-slate-800/80 space-y-2.5">
                    <p className="text-[11px] font-medium text-slate-100 leading-relaxed">
                      {agent.summary}
                    </p>
                    <ul className="space-y-1.5 bg-[#090E1A]/80 border border-slate-800/80 rounded-lg p-2.5">
                      {agent.reasoningLogs.map((line, idx) => (
                        <li
                          key={idx}
                          className="text-[11px] text-slate-300 leading-snug flex items-start gap-1.5"
                        >
                          <span className="font-mono text-[10px] text-cyan-400 mt-0.5 shrink-0" aria-hidden="true">
                            &rsaquo;
                          </span>
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 tabular-nums">
                      <span>
                        {agent.status === 'completed'
                          ? `Verified in ${agent.durationMs} ms`
                          : 'Synthesizing telemetry…'}
                      </span>
                      <span className="text-cyan-300/80">DMSP-AGENT-0{agent.order}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
