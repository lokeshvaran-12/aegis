import React from 'react';
import { Map as MapIcon } from 'lucide-react';
import { DisasterScenario, UavCanvasDetection } from '../types/disaster';
import { AccuracyExportTab } from './AccuracyExportTab';

interface AccuracyExportPageProps {
  scenario: DisasterScenario;
  uavDetections: UavCanvasDetection[];
  onOpenFullMap: () => void;
}

export const AccuracyExportPage: React.FC<AccuracyExportPageProps> = ({
  scenario,
  uavDetections,
  onOpenFullMap,
}) => {
  return (
    <section
      aria-label="Georeferencing Accuracy Evaluation and GIS Data Export Page"
      className="flex-1 h-full overflow-y-auto bg-[#090E1A]"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* Page Header Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/90">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-slate-50">
              Georeferencing Accuracy Audit &amp; Structured GIS Export
            </h2>
            <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
              {scenario.name} · {scenario.shortCode} · ISRO DMSP Survey Validation &amp; GeoJSON / CSV Package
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

        {/* Full-Page 12-Column Accuracy & Export Workspace */}
        <AccuracyExportTab scenario={scenario} uavDetections={uavDetections} />
      </div>
    </section>
  );
};
