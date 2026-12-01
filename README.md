# Aegis-ISRO: Agentic AI Disaster Assessment & Emergency Response System

An operational dark-mode Disaster Management Command Centre aligned with **ISRO's Disaster Management Support Programme (DMSP)** and **NRSC Bhuvan** geospatial workflows. Aegis-ISRO combines multisource satellite change detection, real-time annotated UAV photogrammetry with pinhole-camera georeferencing, a 5-agent explainable response workflow, and verified GIS data export.

---

## ISRO DMSP Alignment

- **Multisource Earth Observation Fusion**: Supports switching between **High-Res Optical** (Cartosat-3), **SAR** (EOS-04 / RISAT-1A cloud- and night-penetrating backscatter), and **Hyperspectral** (HySIS) layers alongside **Pre-Disaster vs. Post-Disaster Change Detection**.
- **Edge-to-Command UAV Photogrammetry**: Simulates an embedded **NVIDIA Jetson Orin Nano** running `YOLOv8-Edge-INT8` on an aerial UAV flyover, projecting 2D bounding-box pixel centres `(u, v)` into WGS-84 ground coordinates `(Lat, Lon, Alt)` using calibrated pinhole camera intrinsics (`f`, sensor dimensions, principal point `cx, cy`), gimbal orientation (`Roll, Pitch, Yaw`), and UAV GNSS altitude.
- **Georeferencing Accuracy Target (`<= 10 m`)**: Continuously evaluates estimated WGS-84 coordinates against RTK ground-truth survey coordinates via the exact Haversine formula, reporting Mean Positional Error, RMSE, and Max Error.
- **Standardised DMSP GIS Exports**: Exports RFC 7946 **GeoJSON FeatureCollections** (EPSG:4326) and RFC 4180 **CSV** tables containing all 12 required schema fields (`id`, `object_class`, `confidence`, `bbox_x`, `bbox_y`, `bbox_w`, `bbox_h`, `latitude`, `longitude`, `altitude_m`, `damage_level`, `timestamp`) with CSV formula-injection neutralization.

---

## Architecture

```text
src/
├── App.tsx                       # Root 3-column Command Centre state & scenario orchestration
├── index.css                     # Tailwind CSS v4 tokens, Leaflet dark theme, WCAG AA focus styles
├── types/disaster.ts             # Domain types for scenarios, UAV telemetry, agents, and GIS layers
├── data/scenarios.ts             # 3 Chennai DMSP scenarios (Floods 2026, Cyclone Surge, Earthquake)
├── utils/
│   ├── georeference.ts           # Pinhole camera projection, inverse projection & FOV footprint math
│   ├── uavSimulation.ts          # Procedural HTML5 Canvas aerial flyover & live detection renderer
│   ├── agenticEngine.ts          # 5-agent pipeline, explainable priority scoring & detour routing
│   ├── accuracyExport.ts         # Haversine accuracy audit, GeoJSON & CSV builders
│   ├── leafletPopups.ts          # DOM-safe Leaflet popup builders (no innerHTML interpolation)
│   └── validation.ts             # Allowlist & finite-bounds sanitizers for UI and telemetry inputs
├── components/
│   ├── HeaderBar.tsx             # Scenario selector, multi-temporal & multisource satellite toggles
│   ├── LeftPanel.tsx             # UAV feed container + Jetson Orin Nano edge telemetry widget
│   ├── UavFeedWidget.tsx         # Live procedural UAV Canvas, playback controls & intrinsics panel
│   ├── MapPanel.tsx              # Leaflet v1.9.4 GIS map with zones, roads, facilities & drone FOV
│   ├── RightPanel.tsx            # Keyboard-accessible 3-tab Agentic Command interface
│   ├── AgenticWorkflowTab.tsx    # 5 specialised AI agents with live aria-live status logs
│   ├── ResourceDeploymentTab.tsx # Ranked zones, explainable scoring, routes & live dispatch inventory
│   └── AccuracyExportTab.tsx     # <= 10m accuracy audit table, GeoJSON/CSV download & raw preview
└── tests/
    └── aegis.test.ts             # Automated unit test suite (node:test + tsx)
```

---

## Running Locally

### Prerequisites
- Node.js 20+ and npm (or Bun)

### Start the Development Server
```bash
npm install
npm run dev
```
The application runs on `http://localhost:3000`.

### Run Unit Tests
```bash
npm test
```
Executes `tsx --test src/tests/*.test.ts`, validating:
1. Pinhole-camera pixel-to-ground projection, round-trip accuracy, and telemetry sanitization.
2. Haversine distance and Mean Positional Error `<= 10 m` PASS/FAIL threshold evaluation.
3. RFC 7946 GeoJSON FeatureCollection and RFC 4180 CSV export formatters (including all 12 required schema fields and CSV formula-injection neutralization).
4. Scenario, temporal mode, and satellite layer allowlist validation.

### Type-Check & Production Build
```bash
npm run lint
npm run build
```
