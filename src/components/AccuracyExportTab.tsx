import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  Code2,
  Copy,
  Check,
  AlertTriangle,
} from 'lucide-react';
import {
  DisasterScenario,
  UavCanvasDetection,
} from '../types/disaster';
import {
  buildCsvContent,
  buildExportDetectionRecords,
  buildGeoJsonFeatureCollection,
  evaluateGeoreferencingAccuracy,
  triggerFileDownload,
} from '../utils/accuracyExport';

interface AccuracyExportTabProps {
  scenario: DisasterScenario;
  uavDetections: UavCanvasDetection[];
}

export const AccuracyExportTab: React.FC<AccuracyExportTabProps> = ({
  scenario,
  uavDetections,
}) => {
  const [showRawGeoJson, setShowRawGeoJson] = useState<boolean>(false);
  const [copiedJson, setCopiedJson] = useState<boolean>(false);
  const [downloadFeedback, setDownloadFeedback] = useState<'geojson' | 'csv' | null>(null);
  const feedbackTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      feedbackTimersRef.current.forEach((id) => window.clearTimeout(id));
      feedbackTimersRef.current = [];
    };
  }, []);

  // Stabilize records cleanly by scenario + UAV detection IDs so table & preview do not flicker at 10 Hz
  const stableDetectionsKey = `${scenario.id}:${uavDetections.map((d) => d.id).join(',')}`;

  const { records, accuracy, geoJsonString } = useMemo(() => {
    const builtRecords = buildExportDetectionRecords(scenario, uavDetections);
    const evalSummary = evaluateGeoreferencingAccuracy(builtRecords);
    const featureCollection = buildGeoJsonFeatureCollection(
      scenario,
      builtRecords,
      evalSummary
    );
    return {
      records: builtRecords,
      accuracy: evalSummary,
      geoJsonString: JSON.stringify(featureCollection, null, 2),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stableDetectionsKey]);

  const handleDownloadGeoJson = useCallback(() => {
    const filename = `aegis-isro-${scenario.shortCode.toLowerCase()}-detections.geojson`;
    triggerFileDownload(geoJsonString, filename, 'application/geo+json;charset=utf-8');
    setDownloadFeedback('geojson');
    feedbackTimersRef.current.push(
      window.setTimeout(() => setDownloadFeedback(null), 2000)
    );
  }, [geoJsonString, scenario.shortCode]);

  const handleDownloadCsv = useCallback(() => {
    const csv = buildCsvContent(records);
    const filename = `aegis-isro-${scenario.shortCode.toLowerCase()}-detections.csv`;
    triggerFileDownload(csv, filename, 'text/csv;charset=utf-8');
    setDownloadFeedback('csv');
    feedbackTimersRef.current.push(
      window.setTimeout(() => setDownloadFeedback(null), 2000)
    );
  }, [records, scenario.shortCode]);

  const handleCopyGeoJson = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(geoJsonString);
      setCopiedJson(true);
      feedbackTimersRef.current.push(
        window.setTimeout(() => setCopiedJson(false), 1800)
      );
    } catch {
      // Ignore clipboard permission errors in sandboxed iframes
    }
  }, [geoJsonString]);

  const meanBarPct = Math.min(
    100,
    (accuracy.meanErrorMeters / accuracy.targetThresholdMeters) * 100
  );

  return (
    <div
      id="panel-accuracy"
      role="tabpanel"
      aria-labelledby="tab-accuracy"
      className="space-y-5"
    >
      {/* Section 1: Georeferencing Accuracy Evaluation Summary Bar */}
      <div className="bg-[#111827]/90 backdrop-blur-md border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Georeferencing Accuracy Audit
            </h3>
            <p className="text-xs text-slate-300 mt-0.5 font-mono tabular-nums">
              Haversine positional error vs RTK Ground-Truth Survey ({accuracy.sampleCount} targets)
            </p>
          </div>

          {/* PASS / FAIL Target Badge */}
          <div
            className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-lg border ${
              accuracy.meetsTarget
                ? 'bg-emerald-500/12 border-emerald-500/45 text-emerald-300 shadow-[0_0_14px_rgba(16,185,129,0.12)]'
                : 'bg-rose-500/12 border-rose-500/45 text-rose-300'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
              {accuracy.meetsTarget ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
              )}
              <span>
                {accuracy.meetsTarget
                  ? 'PASS: Meets <= 10m Target'
                  : 'FAIL: Exceeds 10m Target'}
              </span>
            </span>
            <span className="font-mono text-xs font-semibold tabular-nums border-l border-emerald-500/35 pl-2.5">
              {accuracy.meanErrorMeters.toFixed(2)} m
            </span>
          </div>
        </div>

        {/* 3-Column Metrics + Threshold Bar */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-7 grid grid-cols-3 gap-2.5 font-mono tabular-nums">
            <div className="bg-[#090E1A] border border-slate-800 rounded-lg px-3 py-2.5">
              <div className="text-[10px] font-sans uppercase tracking-wider text-slate-400">Mean Error</div>
              <div className="mt-1 text-lg font-semibold text-emerald-400">
                {accuracy.meanErrorMeters.toFixed(2)}
                <span className="text-xs text-slate-400 ml-1">m</span>
              </div>
            </div>

            <div className="bg-[#090E1A] border border-slate-800 rounded-lg px-3 py-2.5">
              <div className="text-[10px] font-sans uppercase tracking-wider text-slate-400">RMSE</div>
              <div className="mt-1 text-lg font-semibold text-cyan-300">
                {accuracy.rmseMeters.toFixed(2)}
                <span className="text-xs text-slate-400 ml-1">m</span>
              </div>
            </div>

            <div className="bg-[#090E1A] border border-slate-800 rounded-lg px-3 py-2.5">
              <div className="text-[10px] font-sans uppercase tracking-wider text-slate-400">Max Error</div>
              <div className="mt-1 text-lg font-semibold text-amber-300">
                {accuracy.maxErrorMeters.toFixed(2)}
                <span className="text-xs text-slate-400 ml-1">m</span>
              </div>
            </div>
          </div>

          <div className="md:col-span-5 bg-[#090E1A] border border-slate-800 rounded-lg px-3.5 py-3">
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400 mb-2">
              <span>0.0 m</span>
              <span className="text-emerald-400 font-medium">
                Mean: {accuracy.meanErrorMeters.toFixed(2)} m
              </span>
              <span>Limit: 10.0 m</span>
            </div>
            <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-300"
                style={{ width: `${meanBarPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main 12-Column Split: Comparison Table (7 cols) + Structured Export & GeoJSON Preview (5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Sample Detections Comparison Table */}
        <div className="xl:col-span-7 bg-[#111827]/90 backdrop-blur-md border border-slate-800 rounded-xl overflow-hidden shadow-sm">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-300">
              Estimated vs Ground-Truth Survey ({accuracy.samples.length} Targets)
            </span>
            <span className="font-mono text-[11px] text-cyan-300 tabular-nums">
              Haversine (m)
            </span>
          </div>

          <div className="max-h-[480px] overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-[#0D1322] border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                <tr>
                  <th className="py-2.5 px-4">Target</th>
                  <th className="py-2.5 px-3">Estimated (Lat, Lon)</th>
                  <th className="py-2.5 px-3">Ground-Truth (Lat, Lon)</th>
                  <th className="py-2.5 px-4 text-right">Error (m)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono text-xs tabular-nums">
                {accuracy.samples.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-800/50 transition-colors">
                    <td className="py-2.5 px-4 align-top">
                      <div className="text-slate-100 font-medium">{row.id}</div>
                      <div className="text-[11px] text-slate-400 font-sans">
                        {row.objectClass}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-200 align-top">
                      {row.estimatedLat.toFixed(5)}°, {row.estimatedLon.toFixed(5)}°
                    </td>
                    <td className="py-2.5 px-3 text-slate-300 align-top">
                      {row.groundTruthLat.toFixed(5)}°, {row.groundTruthLon.toFixed(5)}°
                    </td>
                    <td className="py-2.5 px-4 text-right align-top font-semibold">
                      <span
                        className={
                          row.errorMeters <= 5.0
                            ? 'text-emerald-400'
                            : row.errorMeters <= 10.0
                              ? 'text-amber-300'
                              : 'text-rose-400'
                        }
                      >
                        {row.errorMeters.toFixed(2)} m
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section 2: Structured Data Export (GeoJSON & CSV) */}
        <div className="xl:col-span-5 bg-[#111827]/90 backdrop-blur-md border border-slate-800 rounded-xl p-4 space-y-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Structured GIS Data Export
              </h3>
              <p className="text-xs text-slate-300 mt-0.5 font-mono tabular-nums">
                {records.length} georeferenced records · 12 DMSP schema fields
              </p>
            </div>
            <span className="font-mono text-[11px] text-cyan-300">EPSG:4326</span>
          </div>

          {/* Exact Schema Field Reference */}
          <p className="text-[11px] font-mono text-slate-300 bg-[#090E1A] border border-slate-800 rounded-lg px-3 py-2.5 leading-relaxed">
            id · object_class · confidence · bbox_x · bbox_y · bbox_w · bbox_h · latitude · longitude · altitude_m · damage_level · timestamp
          </p>

          {/* Download Buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleDownloadGeoJson}
              aria-label={`Download ${records.length} georeferenced detections as GeoJSON`}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-gradient-to-r from-cyan-500 to-sky-400 hover:from-cyan-400 hover:to-sky-300 active:scale-[0.99] text-slate-950 text-xs font-semibold shadow-[0_0_14px_rgba(6,182,212,0.22)] transition-all cursor-pointer whitespace-nowrap"
            >
              {downloadFeedback === 'geojson' ? (
                <>
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Downloaded</span>
                </>
              ) : (
                <>
                  <FileJson className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Download GeoJSON</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              aria-label={`Download ${records.length} georeferenced detections as CSV`}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#090E1A] border border-slate-700 hover:border-cyan-400/60 text-slate-100 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
            >
              {downloadFeedback === 'csv' ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>Downloaded</span>
                </>
              ) : (
                <>
                  <FileSpreadsheet className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
                  <span>Download CSV</span>
                </>
              )}
            </button>
          </div>

          {/* Preview Raw GeoJSON Toggle */}
          <button
            type="button"
            onClick={() => setShowRawGeoJson((v) => !v)}
            aria-expanded={showRawGeoJson}
            aria-label={showRawGeoJson ? 'Hide raw GeoJSON FeatureCollection preview' : 'Preview raw GeoJSON FeatureCollection'}
            className={`w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
              showRawGeoJson
                ? 'border-cyan-400/50 bg-cyan-500/12 text-cyan-200'
                : 'border-slate-800 bg-[#090E1A] hover:border-slate-600 text-slate-200'
            }`}
          >
            <Code2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{showRawGeoJson ? 'Hide Raw GeoJSON' : 'Preview Raw GeoJSON'}</span>
          </button>

          {showRawGeoJson && (
            <div className="rounded-xl border border-slate-800 bg-[#050810] overflow-hidden">
              <div className="px-3.5 py-2 border-b border-slate-800 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-300">
                <span>FeatureCollection ({records.length} features)</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleCopyGeoJson}
                    aria-label="Copy raw GeoJSON FeatureCollection to clipboard"
                    className="inline-flex items-center gap-1 text-slate-200 hover:text-cyan-300 cursor-pointer transition-colors"
                  >
                    {copiedJson ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadGeoJson}
                    aria-label="Download GeoJSON FeatureCollection file"
                    className="inline-flex items-center gap-1 text-slate-200 hover:text-cyan-300 cursor-pointer transition-colors"
                    title="Download GeoJSON file"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <pre className="p-3.5 max-h-[300px] overflow-auto text-[11px] font-mono text-cyan-200/90 leading-relaxed whitespace-pre">
                {geoJsonString}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
