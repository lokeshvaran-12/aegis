import React from 'react';
import { Map, Video, Bot, FileCheck2 } from 'lucide-react';
import {
  AppPage,
  DisasterScenario,
  ScenarioId,
} from '../types/disaster';
import { SCENARIO_LIST } from '../data/scenarios';

interface HeaderBarProps {
  activePage: AppPage;
  onPageChange: (page: AppPage) => void;
  activeScenario: DisasterScenario;
  onScenarioChange: (id: ScenarioId) => void;
  isAssessmentRunning: boolean;
  assessmentCompleted: boolean;
  dispatchedCount: number;
}

const NAV_PAGES: {
  id: AppPage;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'map', label: 'GIS Map', shortLabel: 'Map', icon: Map },
  { id: 'uav', label: 'UAV & Edge', shortLabel: 'UAV', icon: Video },
  { id: 'workflow', label: 'Agentic AI & Dispatch', shortLabel: 'Agentic AI', icon: Bot },
  { id: 'accuracy', label: 'Accuracy & Export', shortLabel: 'Export', icon: FileCheck2 },
];

export const HeaderBar: React.FC<HeaderBarProps> = ({
  activePage,
  onPageChange,
  activeScenario,
  onScenarioChange,
  isAssessmentRunning,
  assessmentCompleted,
  dispatchedCount,
}) => {
  return (
    <header className="relative shrink-0 bg-[#090E1A]/95 backdrop-blur-md border-b border-slate-800 shadow-[0_1px_24px_rgba(6,182,212,0.08)] px-4 sm:px-6 h-14 flex items-center justify-between gap-4 lg:gap-8 z-30">
      {/* Subtle cyan aerospace horizon line */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-cyan-400/35 to-transparent"
        aria-hidden="true"
      />

      {/* Zone 1: Brand Wordmark */}
      <button
        type="button"
        onClick={() => onPageChange('map')}
        aria-label="Aegis-ISRO home — open Full-Page GIS Map"
        className="flex items-center gap-2.5 shrink-0 text-left cursor-pointer group"
      >
        <span className="w-8 h-8 rounded-lg bg-[#111827] border border-cyan-500/40 group-hover:border-cyan-400 shadow-[0_0_14px_rgba(6,182,212,0.14)] flex items-center justify-center shrink-0 transition-colors">
          <svg
            viewBox="0 0 24 24"
            className="w-4.5 h-4.5 text-cyan-400"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <path d="M12 2L4 5.5v6.2c0 5.1 3.4 9.6 8 10.8 4.6-1.2 8-5.7 8-10.8V5.5L12 2z" />
            <circle cx="12" cy="11.5" r="2.5" />
            <path d="M12 6v2M12 15v2M7 11.5h2M15 11.5h2" strokeLinecap="round" />
          </svg>
        </span>
        <span className="text-[15px] font-semibold tracking-tight text-slate-50 whitespace-nowrap shrink-0">
          Aegis-ISRO
        </span>
      </button>

      {/* Zone 2: Distinct 4-Page Navigation */}
      <nav
        aria-label="Primary Page Navigation"
        className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar"
      >
        {NAV_PAGES.map((page) => {
          const Icon = page.icon;
          const isActive = activePage === page.id;
          return (
            <button
              key={page.id}
              type="button"
              onClick={() => onPageChange(page.id)}
              aria-current={isActive ? 'page' : undefined}
              aria-label={`Navigate to ${page.label} page`}
              className={`relative inline-flex items-center gap-2 px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer rounded-lg ${
                isActive
                  ? 'text-cyan-200 bg-cyan-500/12'
                  : 'text-slate-300 hover:text-slate-50 hover:bg-slate-800/50'
              }`}
            >
              <Icon
                className={`w-3.5 h-3.5 shrink-0 ${
                  isActive ? 'text-cyan-400' : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              <span className="hidden md:inline">{page.label}</span>
              <span className="md:hidden">{page.shortLabel}</span>

              {page.id === 'workflow' && (isAssessmentRunning || dispatchedCount > 0 || assessmentCompleted) && (
                <span className="hidden xl:inline font-mono text-[10px] tabular-nums text-cyan-300/90">
                  {isAssessmentRunning
                    ? 'Running'
                    : dispatchedCount > 0
                      ? `${dispatchedCount} Sent`
                      : 'Ready'}
                </span>
              )}

              {isActive && (
                <span
                  className="pointer-events-none absolute inset-x-2 -bottom-[10px] h-[2px] bg-cyan-400 rounded-full"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Global Active Disaster Scenario Selector */}
      <div className="flex items-center shrink-0">
        <div className="relative">
          <select
            id="scenario-select"
            value={activeScenario.id}
            onChange={(e) => onScenarioChange(e.target.value as ScenarioId)}
            aria-label="Select Active Disaster Scenario"
            className="appearance-none bg-[#111827] border border-slate-700/90 hover:border-cyan-400/60 focus:border-cyan-400 text-slate-100 text-xs font-medium rounded-lg pl-3 pr-8 py-2 cursor-pointer transition-all whitespace-nowrap max-w-[160px] sm:max-w-[220px] truncate"
          >
            {SCENARIO_LIST.map((scenario) => (
              <option key={scenario.id} value={scenario.id} className="bg-[#111827] text-slate-100">
                {scenario.name}
              </option>
            ))}
          </select>
          <svg
            className="w-3.5 h-3.5 text-cyan-300 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
              clipRule="evenodd"
            />
          </svg>
        </div>
      </div>
    </header>
  );
};
