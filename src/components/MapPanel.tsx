import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  Clock,
  Crosshair,
  Eye,
  EyeOff,
  Layers,
  MapPin,
  Navigation,
  Pause,
  Play,
  Radar,
  RotateCcw,
  Route,
  Satellite,
  AlertTriangle,
  Video,
  Bot,
  FileCheck2,
  X,
} from 'lucide-react';
import {
  AppPage,
  CriticalFacility,
  DisasterScenario,
  GeoDetection,
  MapLayerVisibility,
  OptimalRoutePlan,
  PriorityTier,
  PriorityZoneRecommendation,
  SatelliteLayer,
  TemporalMode,
  UavCanvasDetection,
  UavLiveState,
} from '../types/disaster';
import {
  createDetectionPopupNode,
  createFacilityPopupNode,
  createOptimalRoutePopupNode,
  createRoadPopupNode,
  createUavDetectionPopupNode,
  createZonePopupNode,
  getUavClassColor,
} from '../utils/leafletPopups';

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    L?: any;
  }
}

interface MapPanelProps {
  isVisible: boolean;
  scenario: DisasterScenario;
  temporalMode: TemporalMode;
  onTemporalModeChange: (mode: TemporalMode) => void;
  satelliteLayer: SatelliteLayer;
  onSatelliteLayerChange: (layer: SatelliteLayer) => void;
  layerVisibility: MapLayerVisibility;
  onToggleLayer: (key: keyof MapLayerVisibility) => void;
  selectedDetection: GeoDetection | null;
  onSelectDetection?: (detection: GeoDetection | null) => void;
  uavLiveState: UavLiveState | null;
  uavIsPlaying: boolean;
  onUavPlayingChange: (playing: boolean) => void;
  focusedUavDetection: UavCanvasDetection | null;
  focusRequestSeq: number;
  onSelectUavDetection?: (detection: UavCanvasDetection) => void;
  recommendations: PriorityZoneRecommendation[];
  dispatchedZoneTimes: Record<string, string>;
  activeOptimalRoute: OptimalRoutePlan | null;
  onToggleRoute: (route: OptimalRoutePlan) => void;
  onClearOptimalRoute: () => void;
  onNavigatePage: (page: AppPage) => void;
}

const SATELLITE_OPTIONS: { id: SatelliteLayer; label: string; shortLabel: string }[] = [
  { id: 'optical', label: 'High-Res Optical', shortLabel: 'Optical' },
  { id: 'sar', label: 'SAR (Cloud/Night)', shortLabel: 'SAR' },
  { id: 'hyperspectral', label: 'Hyperspectral', shortLabel: 'Hyper' },
];

const TRANSPARENT_TILE =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

const CHENNAI_DEFAULT_CENTER: [number, number] = [13.0827, 80.2707];

const SAFE_PRIORITY_BADGE: Record<PriorityTier, string> = {
  'P1 Critical': 'P1 Critical',
  'P2 High': 'P2 High',
  'P3 Medium': 'P3 Medium',
};

function getFacilityIconHtml(facility: CriticalFacility): string {
  if (facility.type === 'hospital') {
    return `<div style="width:28px;height:28px;border-radius:6px;background:#0B1120;border:1.8px solid #38BDF8;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 10px rgba(0,0,0,0.65);"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#38BDF8" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></div>`;
  }
  if (facility.type === 'shelter') {
    return `<div style="width:28px;height:28px;border-radius:6px;background:#0B1120;border:1.8px solid #10B981;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 10px rgba(0,0,0,0.65);"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M9.5 20v-6h5v6"/></svg></div>`;
  }
  return `<div style="width:28px;height:28px;border-radius:6px;background:#0B1120;border:1.8px solid #F59E0B;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 10px rgba(0,0,0,0.65);"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l7 4v6c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-4z"/><path d="M12 8v4M12 16h.01"/></svg></div>`;
}

function getDetectionIconHtml(det: GeoDetection): string {
  const color =
    det.detectionClass === 'Person'
      ? '#F43F5E'
      : det.detectionClass === 'Vehicle'
        ? '#F59E0B'
        : '#FB7185';
  const glyph =
    det.detectionClass === 'Person'
      ? `<circle cx="12" cy="7" r="2.6"/><path d="M7.5 19v-2.5a4.5 4.5 0 0 1 9 0V19"/>`
      : det.detectionClass === 'Vehicle'
        ? `<rect x="4" y="10" width="16" height="6" rx="1.5"/><path d="M6.5 10l1.8-3.5h7.4L17.5 10"/><circle cx="7.5" cy="17.5" r="1.2"/><circle cx="16.5" cy="17.5" r="1.2"/>`
        : `<path d="M4 20h16M6 20V8l6-4 6 4v12"/><path d="M10 12l4 4M14 12l-4 4"/>`;

  return `<div style="width:24px;height:24px;border-radius:9999px;background:#070B14;border:2px solid ${color};display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 3px rgba(7,11,20,0.65),0 2px 8px rgba(0,0,0,0.7);"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${glyph}</svg></div>`;
}

function getUavDetectionIconHtml(det: UavCanvasDetection, highlighted: boolean): string {
  const color = highlighted ? '#34D399' : getUavClassColor(det.detectionClass);
  const ring = highlighted
    ? 'box-shadow:0 0 0 4px rgba(16,185,129,0.35),0 2px 10px rgba(0,0,0,0.8);'
    : 'box-shadow:0 0 0 2px rgba(7,11,20,0.75),0 2px 8px rgba(0,0,0,0.7);';
  const size = highlighted ? 26 : 20;
  const glyph =
    det.detectionClass === 'Person'
      ? `<circle cx="12" cy="7.5" r="2.5"/><path d="M7.5 19v-2a4.5 4.5 0 0 1 9 0v2"/>`
      : det.detectionClass === 'Vehicle'
        ? `<rect x="4" y="10" width="16" height="6" rx="1.5"/><path d="M7 10l1.6-3.2h6.8L17 10"/>`
        : det.detectionClass === 'Blocked_Road'
          ? `<path d="M4 12h16M8 7l8 10M16 7L8 17"/>`
          : `<path d="M4 20h16M6 20V9l6-4 6 4v11"/><path d="M10 13l4 4M14 13l-4 4"/>`;

  return `<div style="width:${size}px;height:${size}px;border-radius:5px;background:#070B14;border:2px solid ${color};display:flex;align-items:center;justify-content:center;${ring}"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${glyph}</svg></div>`;
}

function getDroneIconHtml(yawDeg: number): string {
  const safeYaw = Number.isFinite(yawDeg) ? yawDeg.toFixed(1) : '0.0';
  return `<div style="width:36px;height:36px;display:flex;align-items:center;justify-content:center;transform:rotate(${safeYaw}deg);transition:transform 90ms linear;"><svg width="32" height="32" viewBox="0 0 32 32" fill="none" style="filter:drop-shadow(0 2px 6px rgba(0,0,0,0.85));"><circle cx="8" cy="8" r="3.5" stroke="#34D399" stroke-width="1.5" fill="rgba(16,185,129,0.22)"/><circle cx="24" cy="8" r="3.5" stroke="#34D399" stroke-width="1.5" fill="rgba(16,185,129,0.22)"/><circle cx="8" cy="24" r="3.5" stroke="#34D399" stroke-width="1.5" fill="rgba(16,185,129,0.22)"/><circle cx="24" cy="24" r="3.5" stroke="#34D399" stroke-width="1.5" fill="rgba(16,185,129,0.22)"/><line x1="10.5" y1="10.5" x2="21.5" y2="21.5" stroke="#E2E8F0" stroke-width="1.8"/><line x1="21.5" y1="10.5" x2="10.5" y2="21.5" stroke="#E2E8F0" stroke-width="1.8"/><polygon points="16,4 19,12 16,10.5 13,12" fill="#10B981"/><rect x="13.5" y="13" width="5" height="6" rx="1.5" fill="#0B1120" stroke="#34D399" stroke-width="1.5"/></svg></div>`;
}

export const MapPanel: React.FC<MapPanelProps> = ({
  isVisible,
  scenario,
  temporalMode,
  onTemporalModeChange,
  satelliteLayer,
  onSatelliteLayerChange,
  layerVisibility,
  onToggleLayer,
  selectedDetection,
  onSelectDetection,
  uavLiveState,
  uavIsPlaying,
  onUavPlayingChange,
  focusedUavDetection,
  focusRequestSeq,
  onSelectUavDetection,
  recommendations,
  dispatchedZoneTimes,
  activeOptimalRoute,
  onToggleRoute,
  onClearOptimalRoute,
  onNavigatePage,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const layersRef = useRef<{
    zones: any;
    facilities: any;
    roads: any;
    detections: any;
    uavDetections: any;
    highlight: any;
    optimalRoute: any;
  } | null>(null);
  const droneMarkerRef = useRef<any>(null);
  const fovPolygonRef = useRef<any>(null);
  const uavMarkersByIdRef = useRef<Map<string, any>>(new Map());

  const [leafletReady, setLeafletReady] = useState<boolean>(
    typeof window !== 'undefined' && Boolean(window.L)
  );
  const [mapError, setMapError] = useState<string | null>(null);
  const [cursorCoords, setCursorCoords] = useState<{ lat: number; lon: number }>({
    lat: CHENNAI_DEFAULT_CENTER[0],
    lon: CHENNAI_DEFAULT_CENTER[1],
  });
  const [layerDrawerOpen, setLayerDrawerOpen] = useState<boolean>(true);
  const [routesDrawerOpen, setRoutesDrawerOpen] = useState<boolean>(false);

  // Wait for deferred Leaflet CDN script with cleanup
  useEffect(() => {
    if (window.L) {
      setLeafletReady(true);
      return;
    }
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      if (window.L) {
        setLeafletReady(true);
        window.clearInterval(timer);
      } else if (attempts > 60) {
        setMapError('Leaflet GIS engine failed to load from jsDelivr CDN.');
        window.clearInterval(timer);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, []);

  // Initialize Leaflet map once with full listener and resource cleanup on unmount
  useEffect(() => {
    if (!leafletReady || !mapContainerRef.current || mapInstanceRef.current) return;

    const L = window.L;
    if (!L) return;

    const map = L.map(mapContainerRef.current, {
      center: CHENNAI_DEFAULT_CENTER,
      zoom: 12,
      zoomControl: false,
      preferCanvas: true,
    });

    L.control.zoom({ position: 'topleft' }).addTo(map);

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 18,
        attribution: 'Imagery © Esri · ISRO DMSP GIS Overlay',
        errorTileUrl: TRANSPARENT_TILE,
      }
    ).addTo(map);

    L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/dark_only_labels/{z}/{y}/{x}{r}.png',
      {
        subdomains: 'abcd',
        maxZoom: 18,
        opacity: 0.9,
        errorTileUrl: TRANSPARENT_TILE,
      }
    ).addTo(map);

    const zones = L.layerGroup().addTo(map);
    const roads = L.layerGroup().addTo(map);
    const facilities = L.layerGroup().addTo(map);
    const detections = L.layerGroup().addTo(map);
    const uavDetections = L.layerGroup().addTo(map);
    const highlight = L.layerGroup().addTo(map);
    const optimalRoute = L.layerGroup().addTo(map);

    const fovPolygon = L.polygon([], {
      color: '#10B981',
      weight: 1.5,
      dashArray: '4 4',
      fillColor: '#10B981',
      fillOpacity: 0.1,
      interactive: false,
    }).addTo(map);

    const droneMarker = L.marker(CHENNAI_DEFAULT_CENTER, {
      icon: L.divIcon({
        className: 'custom-div-icon',
        html: getDroneIconHtml(0),
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      }),
      zIndexOffset: 1000,
    }).addTo(map);

    droneMarker.bindTooltip('Active Survey UAV', {
      direction: 'top',
      offset: [0, -18],
      className: 'aegis-tooltip',
    });

    fovPolygonRef.current = fovPolygon;
    droneMarkerRef.current = droneMarker;
    layersRef.current = {
      zones,
      roads,
      facilities,
      detections,
      uavDetections,
      highlight,
      optimalRoute,
    };
    mapInstanceRef.current = map;

    const handleMouseMove = (e: any) => {
      if (e?.latlng) {
        setCursorCoords({ lat: e.latlng.lat, lon: e.latlng.lng });
      }
    };
    map.on('mousemove', handleMouseMove);

    const resizeObserver = new ResizeObserver(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize({ animate: false });
      }
    });
    resizeObserver.observe(mapContainerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.off('mousemove', handleMouseMove);
      map.stop();
      map.remove();
      mapInstanceRef.current = null;
      layersRef.current = null;
      droneMarkerRef.current = null;
      fovPolygonRef.current = null;
      uavMarkersByIdRef.current.clear();
    };
  }, [leafletReady]);

  // Recalculate Leaflet container geometry whenever the Full-Page Map becomes visible
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !isVisible) return;
    const rafId = window.requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [isVisible]);

  // Smoothly fly to scenario center when disaster scenario switches
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (isVisible) {
      map.invalidateSize({ animate: false });
    }
    map.flyTo(scenario.center, scenario.zoom, {
      duration: 0.75,
      easeLinearity: 0.25,
    });
  }, [scenario.id, scenario.center, scenario.zoom, isVisible]);

  // Render scenario geospatial layers using safe DOM popup nodes
  useEffect(() => {
    const L = window.L;
    const map = mapInstanceRef.current;
    const groups = layersRef.current;
    if (!L || !map || !groups) return;

    groups.zones.clearLayers();
    groups.roads.clearLayers();
    groups.facilities.clearLayers();
    groups.detections.clearLayers();

    if (layerVisibility.zones) {
      scenario.zones.forEach((zone) => {
        const isPre = temporalMode === 'pre';
        const style = isPre
          ? {
              color: '#64748B',
              weight: 1.4,
              dashArray: '5 5',
              fillColor: '#334155',
              fillOpacity: 0.1,
            }
          : zone.severity === 'critical'
            ? { color: '#F43F5E', weight: 2, fillColor: '#F43F5E', fillOpacity: 0.28 }
            : zone.severity === 'moderate'
              ? { color: '#F59E0B', weight: 1.8, fillColor: '#F59E0B', fillOpacity: 0.22 }
              : { color: '#10B981', weight: 1.8, fillColor: '#10B981', fillOpacity: 0.18 };

        const poly = L.polygon(zone.coordinates, style);
        poly.bindTooltip(
          `${zone.name} (${isPre ? 'Baseline' : zone.severity.toUpperCase()})`,
          { sticky: true, className: 'aegis-tooltip' }
        );
        poly.bindPopup(createZonePopupNode(zone, temporalMode), {
          className: 'aegis-popup',
          maxWidth: 310,
        });
        poly.addTo(groups.zones);
      });
    }

    if (layerVisibility.roads) {
      scenario.roads.forEach((road) => {
        const isBlocked = temporalMode === 'post' && road.status === 'blocked';
        const lineColor = isBlocked ? '#F43F5E' : '#10B981';

        L.polyline(road.coordinates, {
          color: '#070B14',
          weight: isBlocked ? 7 : 6,
          opacity: 0.75,
          interactive: false,
        }).addTo(groups.roads);

        const polyline = L.polyline(road.coordinates, {
          color: lineColor,
          weight: isBlocked ? 4 : 3.5,
          opacity: 0.95,
          dashArray: isBlocked ? '8 6' : undefined,
        });

        const statusLabel = isBlocked ? 'Blocked / Flooded' : 'Accessible Corridor';
        polyline.bindTooltip(`${road.name} — ${statusLabel}`, {
          sticky: true,
          className: 'aegis-tooltip',
        });
        polyline.bindPopup(createRoadPopupNode(road, temporalMode), {
          className: 'aegis-popup',
          maxWidth: 300,
        });
        polyline.addTo(groups.roads);
      });
    }

    if (layerVisibility.facilities) {
      scenario.facilities.forEach((fac) => {
        const icon = L.divIcon({
          className: 'custom-div-icon',
          html: getFacilityIconHtml(fac),
          iconSize: [28, 28],
          iconAnchor: [14, 14],
          popupAnchor: [0, -14],
        });

        const marker = L.marker([fac.lat, fac.lon], { icon });
        marker.bindTooltip(fac.name, {
          direction: 'top',
          offset: [0, -14],
          className: 'aegis-tooltip',
        });
        marker.bindPopup(createFacilityPopupNode(fac), {
          className: 'aegis-popup',
          maxWidth: 310,
        });
        marker.addTo(groups.facilities);
      });
    }

    if (layerVisibility.detections && temporalMode === 'post') {
      scenario.detections.forEach((det) => {
        const icon = L.divIcon({
          className: 'custom-div-icon',
          html: getDetectionIconHtml(det),
          iconSize: [24, 24],
          iconAnchor: [12, 12],
          popupAnchor: [0, -12],
        });

        const marker = L.marker([det.lat, det.lon], { icon });
        marker.bindTooltip(`${det.detectionClass} (${det.confidence.toFixed(1)}%)`, {
          direction: 'top',
          offset: [0, -12],
          className: 'aegis-tooltip',
        });
        marker.bindPopup(createDetectionPopupNode(det), {
          className: 'aegis-popup',
          maxWidth: 320,
        });
        marker.on('click', () => {
          onSelectDetection?.(det);
        });
        marker.addTo(groups.detections);
      });
    }
  }, [scenario, temporalMode, layerVisibility, leafletReady, onSelectDetection]);

  // Sync live moving Drone Marker, camera ground FOV footprint, and UAV-georeferenced markers
  useEffect(() => {
    const L = window.L;
    const groups = layersRef.current;
    const droneMarker = droneMarkerRef.current;
    const fovPolygon = fovPolygonRef.current;
    if (!L || !groups || !droneMarker || !fovPolygon || !uavLiveState) return;

    const { telemetry, footprint, detections } = uavLiveState;

    droneMarker.setLatLng([telemetry.lat, telemetry.lon]);
    const droneEl = droneMarker.getElement();
    if (droneEl) {
      const inner = droneEl.firstElementChild as HTMLElement | null;
      if (inner) {
        inner.style.transform = `rotate(${telemetry.yawDeg.toFixed(1)}deg)`;
      }
    }
    droneMarker.setTooltipContent(
      `${scenario.uavMission.callsign} · Alt ${telemetry.altMeters.toFixed(1)}m · Yaw ${telemetry.yawDeg.toFixed(0)}°`
    );

    fovPolygon.setLatLngs(footprint);

    const shouldShow = layerVisibility.detections && temporalMode === 'post';
    const existingMap = uavMarkersByIdRef.current;

    if (!shouldShow) {
      groups.uavDetections.clearLayers();
      existingMap.clear();
      return;
    }

    const activeIds = new Set(detections.map((d) => d.id));
    for (const [id, marker] of existingMap.entries()) {
      if (!activeIds.has(id)) {
        groups.uavDetections.removeLayer(marker);
        existingMap.delete(id);
      }
    }

    detections.forEach((det) => {
      const isHighlighted = focusedUavDetection?.id === det.id;
      const existing = existingMap.get(det.id);

      if (existing) {
        existing.setLatLng([det.georef.lat, det.georef.lon]);
        if (existing.getPopup() && (det.inFrame || existing.isPopupOpen())) {
          existing.setPopupContent(createUavDetectionPopupNode(det));
        }
        if (existing._isHighlighted !== isHighlighted) {
          existing._isHighlighted = isHighlighted;
          existing.setIcon(
            L.divIcon({
              className: 'custom-div-icon',
              html: getUavDetectionIconHtml(det, isHighlighted),
              iconSize: isHighlighted ? [26, 26] : [20, 20],
              iconAnchor: isHighlighted ? [13, 13] : [10, 10],
              popupAnchor: [0, -13],
            })
          );
          existing.setZIndexOffset(isHighlighted ? 900 : 400);
        }
      } else {
        const marker = L.marker([det.georef.lat, det.georef.lon], {
          icon: L.divIcon({
            className: 'custom-div-icon',
            html: getUavDetectionIconHtml(det, isHighlighted),
            iconSize: isHighlighted ? [26, 26] : [20, 20],
            iconAnchor: isHighlighted ? [13, 13] : [10, 10],
            popupAnchor: [0, -13],
          }),
          zIndexOffset: isHighlighted ? 900 : 400,
        });
        marker._isHighlighted = isHighlighted;
        marker.bindTooltip(
          `[UAV] ${det.detectionClass} (${det.confidence.toFixed(1)}%)`,
          { direction: 'top', offset: [0, -12], className: 'aegis-tooltip' }
        );
        marker.bindPopup(createUavDetectionPopupNode(det), {
          className: 'aegis-popup',
          maxWidth: 320,
        });
        marker.on('click', () => {
          onSelectUavDetection?.(det);
        });
        marker.addTo(groups.uavDetections);
        existingMap.set(det.id, marker);
      }
    });
  }, [
    uavLiveState,
    scenario.uavMission.callsign,
    layerVisibility.detections,
    temporalMode,
    focusedUavDetection,
    onSelectUavDetection,
    leafletReady,
  ]);

  // Pan & Highlight exact georeferenced marker on detection click
  useEffect(() => {
    const L = window.L;
    const map = mapInstanceRef.current;
    const groups = layersRef.current;
    if (!L || !map || !groups) return;

    groups.highlight.clearLayers();
    if (!focusedUavDetection) return;

    const { lat, lon } = focusedUavDetection.georef;

    L.circleMarker([lat, lon], {
      radius: 22,
      color: '#34D399',
      weight: 2,
      dashArray: '4 4',
      fillColor: '#10B981',
      fillOpacity: 0.14,
      interactive: false,
    }).addTo(groups.highlight);

    L.circleMarker([lat, lon], {
      radius: 12,
      color: '#F8FAFC',
      weight: 1.5,
      fillOpacity: 0,
      interactive: false,
    }).addTo(groups.highlight);

    map.invalidateSize({ animate: false });
    map.flyTo([lat, lon], Math.max(map.getZoom(), 16), {
      duration: 0.65,
      easeLinearity: 0.25,
    });

    const marker = uavMarkersByIdRef.current.get(focusedUavDetection.id);
    if (marker && map.hasLayer(marker)) {
      marker.openPopup();
    }
  }, [focusedUavDetection, focusRequestSeq, leafletReady]);

  // Render Optimal Accessible Route polyline avoiding blocked/flooded roads
  useEffect(() => {
    const L = window.L;
    const map = mapInstanceRef.current;
    const groups = layersRef.current;
    if (!L || !map || !groups) return;

    groups.optimalRoute.clearLayers();
    if (!activeOptimalRoute) return;

    const { waypoints, priorityTier } = activeOptimalRoute;
    const safeBadgeLabel = SAFE_PRIORITY_BADGE[priorityTier] ?? 'Priority';

    L.polyline(waypoints, {
      color: '#070B14',
      weight: 10,
      opacity: 0.85,
      lineCap: 'round',
      lineJoin: 'round',
      interactive: false,
    }).addTo(groups.optimalRoute);

    const routeLine = L.polyline(waypoints, {
      color: '#22D3EE',
      weight: 5,
      opacity: 0.98,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(groups.optimalRoute);

    L.polyline(waypoints, {
      color: '#ECFEFF',
      weight: 2,
      dashArray: '6 10',
      opacity: 0.9,
      interactive: false,
    }).addTo(groups.optimalRoute);

    routeLine.bindPopup(createOptimalRoutePopupNode(activeOptimalRoute), {
      className: 'aegis-popup',
      maxWidth: 320,
    });

    const startPt = waypoints[0];
    const endPt = waypoints[waypoints.length - 1];

    L.marker(startPt, {
      icon: L.divIcon({
        className: 'custom-div-icon',
        html: `<div style="padding:2px 6px;border-radius:4px;background:#070B14;border:1.5px solid #22D3EE;color:#67E8F9;font-family:'IBM Plex Mono',monospace;font-size:10px;font-weight:600;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.75);">ORIGIN</div>`,
        iconSize: [54, 20],
        iconAnchor: [27, 26],
      }),
      interactive: false,
      zIndexOffset: 950,
    }).addTo(groups.optimalRoute);

    const destMarker = L.marker(endPt, {
      icon: L.divIcon({
        className: 'custom-div-icon',
        html: `<div style="padding:2px 7px;border-radius:4px;background:#070B14;border:1.5px solid #F43F5E;color:#FDA4AF;font-family:'IBM Plex Mono',monospace;font-size:10px;font-weight:600;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.75);">${safeBadgeLabel}</div>`,
        iconSize: [78, 20],
        iconAnchor: [39, 26],
      }),
      zIndexOffset: 960,
    }).addTo(groups.optimalRoute);

    destMarker.bindPopup(createOptimalRoutePopupNode(activeOptimalRoute), {
      className: 'aegis-popup',
      maxWidth: 320,
    });

    const bounds = L.latLngBounds(waypoints);
    map.invalidateSize({ animate: false });
    map.fitBounds(bounds, {
      padding: [68, 68],
      maxZoom: 14,
      animate: true,
    });

    destMarker.openPopup();
  }, [activeOptimalRoute, leafletReady]);

  const handleResetView = useCallback(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    map.flyTo(CHENNAI_DEFAULT_CENTER, 12, { duration: 0.6 });
  }, []);

  const handleLocateUav = useCallback(() => {
    const map = mapInstanceRef.current;
    if (!map || !uavLiveState) return;
    map.flyTo(
      [uavLiveState.telemetry.lat, uavLiveState.telemetry.lon],
      Math.max(map.getZoom(), 15),
      { duration: 0.6 }
    );
  }, [uavLiveState]);

  const activeSatelliteDescriptor =
    satelliteLayer === 'optical'
      ? scenario.isroSatellites.optical
      : satelliteLayer === 'sar'
        ? scenario.isroSatellites.sar
        : scenario.isroSatellites.hyperspectral;

  const { criticalZonesCount, blockedRoadsCount, totalDetectionsCount } = useMemo(
    () => ({
      criticalZonesCount: scenario.zones.filter((z) => z.severity === 'critical').length,
      blockedRoadsCount: scenario.roads.filter((r) => r.status === 'blocked').length,
      totalDetectionsCount:
        scenario.detections.length + (uavLiveState?.detections.length ?? 0),
    }),
    [scenario.zones, scenario.roads, scenario.detections.length, uavLiveState?.detections.length]
  );

  const filterClass =
    temporalMode === 'pre'
      ? 'temporal-pre'
      : satelliteLayer === 'sar'
        ? 'satellite-sar'
        : satelliteLayer === 'hyperspectral'
          ? 'satellite-hyperspectral'
          : 'satellite-optical';

  return (
    <section
      aria-label="Full-Page Interactive Post-Mission GIS Map"
      className="relative flex flex-col flex-1 min-w-0 h-full bg-[#060A13] overflow-hidden"
    >
      {/* Top Full-Map Sensor, Temporal & Mission Telemetry Bar */}
      <div className="shrink-0 bg-[#0D1322]/95 backdrop-blur-md border-b border-slate-800 px-4 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs z-20">
        {/* Left: Multi-Temporal + Multisource Satellite Layer Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Multi-Temporal Segmented Control */}
          <div
            className="flex items-center bg-[#090E1A] border border-slate-800 rounded-lg p-0.5"
            role="group"
            aria-label="Multi-temporal imagery comparison"
          >
            <Clock className="w-3.5 h-3.5 text-slate-400 ml-2 mr-1.5 shrink-0 hidden sm:block" aria-hidden="true" />
            <button
              type="button"
              onClick={() => onTemporalModeChange('pre')}
              aria-pressed={temporalMode === 'pre'}
              aria-label="Switch to Pre-Disaster baseline imagery"
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                temporalMode === 'pre'
                  ? 'bg-slate-700 text-slate-50 shadow-sm'
                  : 'text-slate-300 hover:text-slate-100'
              }`}
            >
              Pre-Disaster
            </button>
            <button
              type="button"
              onClick={() => onTemporalModeChange('post')}
              aria-pressed={temporalMode === 'post'}
              aria-label="Switch to Post-Disaster Change Detection imagery"
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                temporalMode === 'post'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-400/45'
                  : 'text-slate-300 hover:text-slate-100 border border-transparent'
              }`}
            >
              Post-Disaster (Change Detection)
            </button>
          </div>

          <div className="h-4 w-px bg-slate-800 hidden md:block" aria-hidden="true" />

          {/* Multisource Satellite Layer Segmented Control */}
          <div
            className="flex items-center bg-[#090E1A] border border-slate-800 rounded-lg p-0.5"
            role="group"
            aria-label="Multisource satellite sensor layer"
          >
            <Layers className="w-3.5 h-3.5 text-cyan-400/80 ml-2 mr-1.5 shrink-0 hidden sm:block" aria-hidden="true" />
            {SATELLITE_OPTIONS.map((opt) => {
              const isActive = satelliteLayer === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSatelliteLayerChange(opt.id)}
                  aria-pressed={isActive}
                  aria-label={`Select ${opt.label} satellite sensor layer`}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                      : 'text-slate-300 hover:text-slate-100 border border-transparent'
                  }`}
                >
                  {opt.id === 'sar' && (
                    <Radar className="w-3 h-3 shrink-0 hidden xl:inline" aria-hidden="true" />
                  )}
                  <span className="hidden lg:inline">{opt.label}</span>
                  <span className="lg:hidden">{opt.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Active Satellite Pass + Live Situation Readouts */}
        <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums">
          <div className="hidden 2xl:flex items-center gap-1.5 text-slate-200 font-sans font-medium whitespace-nowrap">
            <Satellite className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
            <span className="truncate max-w-[260px]">{activeSatelliteDescriptor}</span>
          </div>
          <span className="text-slate-600 hidden 2xl:inline" aria-hidden="true">·</span>
          <span className={temporalMode === 'post' ? 'text-rose-300 font-medium' : 'text-slate-300'}>
            {temporalMode === 'post' ? `${criticalZonesCount} Critical Zones` : 'Pre-Event Baseline'}
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className={temporalMode === 'post' ? 'text-amber-300 font-medium' : 'text-emerald-300'}>
            {temporalMode === 'post'
              ? `${blockedRoadsCount} Roads Blocked`
              : `${scenario.roads.length} Roads Clear`}
          </span>
          <span className="text-slate-600 hidden sm:inline" aria-hidden="true">·</span>
          <span className="text-cyan-300 font-medium hidden sm:inline">
            {temporalMode === 'post' ? `${totalDetectionsCount} Detections` : '0 Anomalies'}
          </span>
        </div>
      </div>

      {/* Main Full-Bleed Leaflet Canvas Container */}
      <div className={`relative flex-1 w-full min-h-0 ${filterClass}`}>
        <div
          ref={mapContainerRef}
          role="region"
          aria-label={`Interactive Leaflet GIS Map for ${scenario.name}`}
          className="w-full h-full z-0"
        />

        {mapError && (
          <div
            role="alert"
            className="absolute inset-0 z-20 flex items-center justify-center bg-[#090E1A]/95 backdrop-blur-sm p-6"
          >
            <div className="max-w-sm border border-rose-500/40 bg-[#111827] rounded-xl p-5 text-center shadow-2xl">
              <AlertTriangle className="w-6 h-6 text-rose-400 mx-auto mb-2" aria-hidden="true" />
              <p className="text-sm font-semibold text-slate-100">GIS Engine Load Error</p>
              <p className="text-xs text-slate-300 mt-1">{mapError}</p>
            </div>
          </div>
        )}

        {/* Top-Right Floating Full-Map Controls & Drawers */}
        <div
          className="absolute top-3 right-3 z-[400] flex flex-col items-end gap-2 max-w-[calc(100%-64px)]"
          role="region"
          aria-label="Map Navigation, Priority Route, and Layer Controls"
        >
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            {activeOptimalRoute && (
              <button
                type="button"
                onClick={onClearOptimalRoute}
                aria-label="Clear active optimal accessible route from map"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-950/90 backdrop-blur-md border border-cyan-400/60 hover:border-cyan-300 text-xs font-medium text-cyan-200 transition-all shadow-lg cursor-pointer whitespace-nowrap"
                title="Clear active optimal accessible detour route"
              >
                <Route className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
                <span>Clear Route</span>
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onUavPlayingChange(!uavIsPlaying)}
              aria-pressed={uavIsPlaying}
              aria-label={uavIsPlaying ? 'Pause live UAV flight telemetry on map' : 'Resume live UAV flight telemetry on map'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/90 backdrop-blur-md border border-slate-700/90 hover:border-emerald-400/60 text-xs font-medium text-slate-100 transition-all shadow-lg cursor-pointer whitespace-nowrap"
              title="Play or pause live UAV drone movement across the map"
            >
              {uavIsPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                  <span>UAV Live</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  <span>UAV Paused</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleLocateUav}
              aria-label="Pan map to active survey UAV GNSS position"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/90 backdrop-blur-md border border-cyan-500/45 hover:border-cyan-400 text-xs font-medium text-cyan-200 transition-all shadow-lg cursor-pointer whitespace-nowrap"
              title="Pan map to active UAV live GNSS position"
            >
              <Navigation className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
              <span>Locate UAV</span>
            </button>

            <button
              type="button"
              onClick={handleResetView}
              aria-label="Reset map center to Chennai coordinates"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/90 backdrop-blur-md border border-slate-700/90 hover:border-slate-500 text-xs font-medium text-slate-200 transition-all shadow-lg cursor-pointer whitespace-nowrap"
              title="Reset map center to Chennai (13.0827, 80.2707)"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />
              <span>Chennai</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRoutesDrawerOpen((v) => !v);
                setLayerDrawerOpen(false);
              }}
              aria-expanded={routesDrawerOpen}
              aria-label={routesDrawerOpen ? 'Close Priority Routes quick plotter' : 'Open Priority Routes quick plotter'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg backdrop-blur-md border text-xs font-medium transition-all shadow-lg cursor-pointer whitespace-nowrap ${
                routesDrawerOpen || activeOptimalRoute
                  ? 'bg-cyan-950/90 border-cyan-400/60 text-cyan-200'
                  : 'bg-slate-900/90 border-slate-700/90 hover:border-cyan-400/50 text-slate-100'
              }`}
            >
              <Route className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
              <span>Priority Routes</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setLayerDrawerOpen((v) => !v);
                setRoutesDrawerOpen(false);
              }}
              aria-expanded={layerDrawerOpen}
              aria-label={layerDrawerOpen ? 'Collapse GIS layers panel' : 'Expand GIS layers panel'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg backdrop-blur-md border text-xs font-medium transition-all shadow-lg cursor-pointer whitespace-nowrap ${
                layerDrawerOpen
                  ? 'bg-slate-800/95 border-cyan-400/50 text-slate-50'
                  : 'bg-slate-900/90 border-slate-700/90 hover:border-cyan-400/50 text-slate-100'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
              <span>GIS Layers</span>
            </button>
          </div>

          {/* Floating GIS Layers Drawer */}
          {layerDrawerOpen && (
            <div className="w-68 rounded-xl bg-slate-900/90 border border-slate-800 p-3.5 shadow-[0_12px_32px_rgba(0,0,0,0.55)] backdrop-blur-md">
              <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-slate-800">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-200">
                  Post-Mission Layers
                </span>
                <span className="text-[10px] font-mono tabular-nums text-cyan-300">
                  {temporalMode === 'post' ? 'POST-EVENT' : 'BASELINE'}
                </span>
              </div>

              <div className="space-y-1.5">
                {(
                  [
                    {
                      key: 'zones' as const,
                      label: 'Flood / Damage Zones',
                      count: scenario.zones.length,
                      swatch: 'bg-rose-500/70 border border-rose-400 rounded-xs',
                    },
                    {
                      key: 'facilities' as const,
                      label: 'Critical Facilities',
                      count: scenario.facilities.length,
                      swatch: 'bg-sky-500/30 border border-sky-400 rounded-xs',
                    },
                    {
                      key: 'roads' as const,
                      label: 'Road Network Status',
                      count: scenario.roads.length,
                      swatch: 'bg-emerald-400 rounded-xs',
                    },
                    {
                      key: 'detections' as const,
                      label: 'Georeferenced Detections',
                      count: temporalMode === 'post' ? totalDetectionsCount : 0,
                      swatch: 'bg-amber-400 rounded-full',
                    },
                  ] as const
                ).map((item) => {
                  const active = layerVisibility[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => onToggleLayer(item.key)}
                      aria-pressed={active}
                      aria-label={`Toggle ${item.label} layer (${active ? 'visible' : 'hidden'})`}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left text-xs transition-all cursor-pointer ${
                        active
                          ? 'bg-slate-800/90 text-slate-100 border border-slate-700/70'
                          : 'bg-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span className={`w-2.5 h-2.5 shrink-0 ${item.swatch}`} aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span className="flex items-center gap-2 shrink-0 ml-2">
                        <span className="font-mono text-[11px] tabular-nums text-slate-300">
                          {item.count}
                        </span>
                        {active ? (
                          <Eye className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              {uavLiveState && (
                <div className="mt-2.5 pt-2.5 border-t border-slate-800 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-300">
                  <span>{scenario.uavMission.callsign}</span>
                  <span className="text-cyan-300">
                    {uavLiveState.telemetry.altMeters.toFixed(0)} m AGL · {uavLiveState.telemetry.yawDeg.toFixed(0)}°
                  </span>
                </div>
              )}

              {temporalMode === 'pre' && (
                <p className="mt-2.5 pt-2.5 border-t border-slate-800 text-[11px] text-amber-300 leading-snug">
                  Viewing Pre-Disaster baseline. Switch to Post-Disaster to inspect change-detection zones, blocked corridors, and UAV detections.
                </p>
              )}
            </div>
          )}

          {/* Floating Priority Routes Quick-Plot Drawer */}
          {routesDrawerOpen && (
            <div className="w-80 rounded-xl bg-slate-900/92 border border-slate-800 p-3.5 shadow-[0_12px_32px_rgba(0,0,0,0.55)] backdrop-blur-md space-y-2.5">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-200">
                  Optimal Accessible Routes
                </span>
                <button
                  type="button"
                  onClick={() => onNavigatePage('workflow')}
                  className="text-[11px] font-medium text-cyan-300 hover:text-cyan-200 cursor-pointer"
                >
                  Full Dispatch
                </button>
              </div>

              <div className="space-y-1.5 max-h-[260px] overflow-y-auto">
                {recommendations.map((rec) => {
                  const isActive = activeOptimalRoute?.zoneId === rec.zoneId;
                  const isDispatched = Boolean(dispatchedZoneTimes[rec.zoneId]);
                  const tierColor =
                    rec.priorityTier === 'P1 Critical'
                      ? 'text-rose-400'
                      : rec.priorityTier === 'P2 High'
                        ? 'text-amber-300'
                        : 'text-sky-300';

                  return (
                    <button
                      key={rec.zoneId}
                      type="button"
                      onClick={() => onToggleRoute(rec.route)}
                      aria-pressed={isActive}
                      aria-label={`${isActive ? 'Hide' : 'Plot'} optimal accessible route to ${rec.zoneName}`}
                      className={`w-full text-left p-2.5 rounded-lg border transition-all cursor-pointer space-y-1 ${
                        isActive
                          ? 'bg-cyan-500/15 border-cyan-400/60'
                          : 'bg-[#090E1A]/90 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums">
                        <span className={`font-semibold ${tierColor}`}>
                          {rec.priorityTier} · {rec.score}/100
                        </span>
                        <span className={isDispatched ? 'text-emerald-400' : 'text-cyan-300'}>
                          {isDispatched
                            ? 'Dispatched'
                            : `${rec.route.distanceKm.toFixed(1)} km · ${rec.route.etaMinutes}m`}
                        </span>
                      </div>
                      <div className="text-xs font-medium text-slate-100 truncate">
                        {rec.zoneName}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        From {rec.route.originFacilityName}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Bottom-Right Floating Selected Target Card (when a detection marker is selected) */}
        {selectedDetection && temporalMode === 'post' && (
          <div
            role="region"
            aria-label="Selected Map Detection Inspector"
            className="absolute bottom-3 right-3 z-[400] w-72 rounded-xl bg-slate-900/92 backdrop-blur-md border border-amber-500/50 p-3.5 shadow-[0_12px_32px_rgba(0,0,0,0.6)] space-y-2"
          >
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-mono font-semibold text-amber-300 truncate">
                Target · {selectedDetection.id}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono tabular-nums font-semibold text-emerald-400">
                  {selectedDetection.confidence.toFixed(1)}%
                </span>
                <button
                  type="button"
                  onClick={() => onSelectDetection?.(null)}
                  aria-label="Dismiss selected target inspector"
                  className="text-slate-400 hover:text-slate-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <p className="text-xs font-semibold text-slate-100 leading-snug">
              {selectedDetection.subLabel}
            </p>

            <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-300 tabular-nums">
              <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
              <span>
                {selectedDetection.lat.toFixed(5)}°N, {selectedDetection.lon.toFixed(5)}°E ·{' '}
                {selectedDetection.altMeters.toFixed(1)} m
              </span>
            </div>

            <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px]">
              <span className="font-mono text-slate-400 truncate">{selectedDetection.uavUnit}</span>
              <button
                type="button"
                onClick={() => onNavigatePage('uav')}
                className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 font-medium cursor-pointer shrink-0"
              >
                <Video className="w-3 h-3" aria-hidden="true" />
                <span>Inspect Feed</span>
              </button>
            </div>
          </div>
        )}

        {/* Bottom-Left Compact Legend & Coordinate Crosshair HUD */}
        <div className="absolute bottom-3 left-3 z-[400] flex flex-col gap-1.5 pointer-events-none max-w-[calc(100%-24px)]">
          <div className="pointer-events-auto inline-flex flex-wrap items-center gap-x-3.5 gap-y-1 px-3.5 py-2 rounded-xl bg-slate-900/90 backdrop-blur-md border border-slate-800 shadow-lg text-[11px] text-slate-200">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-rose-500/60 border border-rose-400 inline-block" aria-hidden="true" />
              Critical
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500/50 border border-amber-400 inline-block" aria-hidden="true" />
              Moderate
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500/40 border border-emerald-400 inline-block" aria-hidden="true" />
              Safe
            </span>
            <span className="text-slate-600" aria-hidden="true">|</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-0.5 bg-emerald-400 inline-block" aria-hidden="true" />
              Accessible Rd
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-0.5 border-t-2 border-dashed border-rose-400 inline-block" aria-hidden="true" />
              Blocked Rd
            </span>
            <span className="text-slate-600 hidden lg:inline" aria-hidden="true">|</span>
            <span className="hidden lg:inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-xs border border-sky-400 inline-block" aria-hidden="true" />
              Hospital
            </span>
            <span className="hidden lg:inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-xs border border-emerald-400 inline-block" aria-hidden="true" />
              Shelter
            </span>
            <span className="hidden lg:inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-xs border border-amber-400 inline-block" aria-hidden="true" />
              NDRF
            </span>
          </div>

          <div
            aria-label="Map cursor WGS-84 coordinates"
            className="inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-lg bg-slate-900/90 backdrop-blur-md border border-slate-800 shadow-lg text-[11px] font-mono tabular-nums text-slate-100"
          >
            <Crosshair className="w-3 h-3 text-cyan-400" aria-hidden="true" />
            <span>
              {cursorCoords.lat.toFixed(4)}° N, {cursorCoords.lon.toFixed(4)}° E
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-cyan-300">WGS-84</span>
          </div>
        </div>
      </div>

      {/* Bottom Scenario Brief & Quick Page Strip */}
      <div className="shrink-0 bg-[#0D1322]/95 backdrop-blur-md border-t border-slate-800 px-4 sm:px-5 py-2 flex items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
          <p className="text-slate-200 truncate" title={scenario.summary}>
            <span className="font-semibold text-slate-50 mr-1.5">{scenario.name}:</span>
            {scenario.summary}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigatePage('uav')}
            className="hidden md:inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Video className="w-3 h-3" aria-hidden="true" />
            <span>UAV Stream</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigatePage('workflow')}
            className="hidden md:inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Bot className="w-3 h-3" aria-hidden="true" />
            <span>Agentic AI</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigatePage('accuracy')}
            className="hidden lg:inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileCheck2 className="w-3 h-3" aria-hidden="true" />
            <span>Export GIS</span>
          </button>
          <span className="text-slate-700 hidden lg:inline" aria-hidden="true">|</span>
          <span className="font-mono tabular-nums text-[11px] text-slate-400 whitespace-nowrap hidden sm:inline">
            EPSG:4326 · Leaflet 1.9.4
          </span>
        </div>
      </div>
    </section>
  );
};
