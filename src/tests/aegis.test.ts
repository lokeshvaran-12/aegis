import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS } from '../data/scenarios';
import {
  DEFAULT_CAMERA_INTRINSICS,
  computeCameraFootprint,
  georeferencePixelToGround,
  projectGroundToPixel,
} from '../utils/georeference';
import {
  CSV_COLUMNS,
  ExportDetectionRecord,
  buildCsvContent,
  buildExportDetectionRecords,
  buildGeoJsonFeatureCollection,
  escapeCsvCell,
  evaluateAccuracyFromPairs,
  evaluateGeoreferencingAccuracy,
  haversineMeters,
} from '../utils/accuracyExport';
import {
  sanitizeSatelliteLayer,
  sanitizeScenarioId,
  sanitizeTemporalMode,
} from '../utils/validation';
import { UavTelemetry } from '../types/disaster';

const REQUIRED_SCHEMA_FIELDS = [
  'id',
  'object_class',
  'confidence',
  'bbox_x',
  'bbox_y',
  'bbox_w',
  'bbox_h',
  'latitude',
  'longitude',
  'altitude_m',
  'damage_level',
  'timestamp',
] as const;

const CHENNAI_TELEMETRY: UavTelemetry = {
  lat: 13.0827,
  lon: 80.2707,
  altMeters: 120.0,
  groundElevationM: 6.4,
  rollDeg: 0,
  pitchDeg: -90,
  yawDeg: 0,
  groundSpeedMs: 18.0,
  frameIndex: 42,
  timestamp: '2026-11-30T10:00:00+05:30',
};

test('Pinhole georeferencing maps principal point at pure nadir directly to UAV GNSS nadir coordinate', () => {
  const ground = georeferencePixelToGround(
    DEFAULT_CAMERA_INTRINSICS.cx,
    DEFAULT_CAMERA_INTRINSICS.cy,
    CHENNAI_TELEMETRY,
    DEFAULT_CAMERA_INTRINSICS
  );

  assert.ok(Math.abs(ground.lat - CHENNAI_TELEMETRY.lat) < 1e-7);
  assert.ok(Math.abs(ground.lon - CHENNAI_TELEMETRY.lon) < 1e-7);
  assert.equal(ground.altMeters, CHENNAI_TELEMETRY.groundElevationM);
  assert.ok(Math.abs(ground.slantRangeM - CHENNAI_TELEMETRY.altMeters) < 1e-4);
});

test('Pinhole georeferencing off-nadir pixels stays within valid WGS-84 bounds and round-trips accurately', () => {
  const obliqueTelemetry: UavTelemetry = {
    ...CHENNAI_TELEMETRY,
    rollDeg: 2.5,
    pitchDeg: -78.0,
    yawDeg: 135.0,
  };

  const u = 480;
  const v = 140;
  const ground = georeferencePixelToGround(
    u,
    v,
    obliqueTelemetry,
    DEFAULT_CAMERA_INTRINSICS
  );

  // Valid WGS-84 ranges & local Chennai neighbourhood (< 1 km from UAV)
  assert.ok(ground.lat >= -90 && ground.lat <= 90);
  assert.ok(ground.lon >= -180 && ground.lon <= 180);
  assert.ok(Number.isFinite(ground.altMeters));
  const distFromUav = haversineMeters(
    obliqueTelemetry.lat,
    obliqueTelemetry.lon,
    ground.lat,
    ground.lon
  );
  assert.ok(distFromUav > 5 && distFromUav < 500, `Unexpected ground offset: ${distFromUav} m`);

  // Round-trip inverse projection back to pixel space should match (u, v) within 0.05 px
  const back = projectGroundToPixel(
    ground.lat,
    ground.lon,
    obliqueTelemetry,
    DEFAULT_CAMERA_INTRINSICS
  );
  assert.equal(back.inFront, true);
  assert.ok(Math.abs(back.u - u) < 0.05, `Expected u~${u}, got ${back.u}`);
  assert.ok(Math.abs(back.v - v) < 0.05, `Expected v~${v}, got ${back.v}`);

  // Footprint returns 4 valid WGS-84 corners
  const footprint = computeCameraFootprint(obliqueTelemetry, DEFAULT_CAMERA_INTRINSICS);
  assert.equal(footprint.length, 4);
  for (const [lat, lon] of footprint) {
    assert.ok(Number.isFinite(lat) && lat >= -90 && lat <= 90);
    assert.ok(Number.isFinite(lon) && lon >= -180 && lon <= 180);
  }
});

test('Pinhole georeferencing sanitizes NaN and out-of-range telemetry parameters safely', () => {
  const malformedTelemetry: UavTelemetry = {
    lat: Number.NaN,
    lon: Number.POSITIVE_INFINITY,
    altMeters: -500,
    groundElevationM: Number.NaN,
    rollDeg: 999,
    pitchDeg: 45,
    yawDeg: Number.NaN,
    groundSpeedMs: -20,
    frameIndex: -1,
    timestamp: '',
  };

  const ground = georeferencePixelToGround(
    Number.NaN,
    Number.NEGATIVE_INFINITY,
    malformedTelemetry,
    {
      ...DEFAULT_CAMERA_INTRINSICS,
      focalLengthMm: -10,
      sensorWidthMm: 0,
    }
  );

  assert.ok(Number.isFinite(ground.lat) && ground.lat >= -90 && ground.lat <= 90);
  assert.ok(Number.isFinite(ground.lon) && ground.lon >= -180 && ground.lon <= 180);
  assert.ok(Number.isFinite(ground.altMeters));
});

test('Haversine distance computes accurate metric separation on WGS-84 sphere', () => {
  assert.equal(haversineMeters(13.0827, 80.2707, 13.0827, 80.2707), 0);

  // 0.0001 degrees of latitude is ~11.12 metres
  const dLatMeters = haversineMeters(13.0827, 80.2707, 13.0828, 80.2707);
  assert.ok(
    dLatMeters > 11.0 && dLatMeters < 11.25,
    `Expected ~11.12m, got ${dLatMeters}m`
  );
});

test('Mean Positional Error evaluation enforces <= 10m PASS/FAIL threshold accurately', () => {
  // PASS case (~4.4 m error)
  const passEval = evaluateAccuracyFromPairs(
    [
      {
        id: 'T-PASS-1',
        objectClass: 'Person',
        confidence: 95,
        estimatedLat: 13.0827,
        estimatedLon: 80.2707,
        groundTruthLat: 13.08274,
        groundTruthLon: 80.2707,
      },
    ],
    10.0
  );
  assert.equal(passEval.meetsTarget, true);
  assert.ok(passEval.meanErrorMeters > 3.5 && passEval.meanErrorMeters < 5.5);
  assert.equal(passEval.rmseMeters, passEval.meanErrorMeters);

  // FAIL case (~22.2 m error)
  const failEval = evaluateAccuracyFromPairs(
    [
      {
        id: 'T-FAIL-1',
        objectClass: 'Vehicle',
        confidence: 91,
        estimatedLat: 13.0827,
        estimatedLon: 80.2707,
        groundTruthLat: 13.0829,
        groundTruthLon: 80.2707,
      },
    ],
    10.0
  );
  assert.equal(failEval.meetsTarget, false);
  assert.ok(failEval.meanErrorMeters > 20.0);

  // All 3 disaster scenarios pass the <= 10m DMSP georeferencing target
  for (const scenario of Object.values(SCENARIOS)) {
    const records = buildExportDetectionRecords(scenario, []);
    const summary = evaluateGeoreferencingAccuracy(records);
    assert.ok(records.length > 0);
    assert.equal(
      summary.meetsTarget,
      true,
      `Scenario ${scenario.id} failed <= 10m target with ${summary.meanErrorMeters}m`
    );
    assert.ok(summary.meanErrorMeters <= 10.0);
    assert.ok(summary.rmseMeters >= summary.meanErrorMeters - 0.01);
    assert.ok(summary.maxErrorMeters >= summary.meanErrorMeters);
  }
});

test('GeoJSON formatter emits valid RFC 7946 FeatureCollection with all 12 required schema fields', () => {
  const scenario = SCENARIOS['chennai-floods-2026'];
  const records = buildExportDetectionRecords(scenario, []);
  const accuracy = evaluateGeoreferencingAccuracy(records);
  const fc = buildGeoJsonFeatureCollection(scenario, records, accuracy);

  // Must serialize & parse as valid JSON
  const parsed = JSON.parse(JSON.stringify(fc));
  assert.equal(parsed.type, 'FeatureCollection');
  assert.equal(parsed.features.length, records.length);

  for (const feature of parsed.features) {
    assert.equal(feature.type, 'Feature');
    assert.equal(feature.geometry.type, 'Point');
    assert.equal(feature.geometry.coordinates.length, 3);
    const [lon, lat, alt] = feature.geometry.coordinates;
    assert.ok(lat >= -90 && lat <= 90);
    assert.ok(lon >= -180 && lon <= 180);
    assert.ok(Number.isFinite(alt));

    for (const field of REQUIRED_SCHEMA_FIELDS) {
      assert.ok(
        Object.prototype.hasOwnProperty.call(feature.properties, field),
        `Missing required GeoJSON property: ${field}`
      );
    }
  }
});

test('CSV formatter enforces exact 12 columns and neutralizes CSV formula injection payloads', () => {
  assert.deepEqual([...CSV_COLUMNS], [...REQUIRED_SCHEMA_FIELDS]);

  // Direct formula injection checks
  assert.equal(escapeCsvCell('=CMD("calc")'), `"'=CMD(""calc"")"`);
  assert.equal(escapeCsvCell('+SUM(A1:A2)'), `'+SUM(A1:A2)`);
  assert.equal(escapeCsvCell('-2+3'), `'-2+3`);
  assert.equal(escapeCsvCell('@HYPERLINK("http://evil")'), `"'@HYPERLINK(""http://evil"")"`);
  assert.equal(escapeCsvCell('  =1+1'), `'  =1+1`);
  assert.equal(escapeCsvCell('Safe, "Quoted" Value'), `"Safe, ""Quoted"" Value"`);

  const sampleRecord: ExportDetectionRecord = {
    id: '=DET-INJ',
    object_class: 'Person',
    confidence: 96.4,
    bbox_x: 120.5,
    bbox_y: 80.2,
    bbox_w: 32.0,
    bbox_h: 28.0,
    latitude: 13.0827,
    longitude: 80.2707,
    altitude_m: 6.4,
    damage_level: '@Critical',
    timestamp: '2026-11-30T10:15:00+05:30',
  };

  const csv = buildCsvContent([sampleRecord]);
  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.equal(lines[0], REQUIRED_SCHEMA_FIELDS.join(','));
  assert.ok(lines[1].startsWith("'=DET-INJ,Person,96.4,"));
  assert.ok(lines[1].includes("'@Critical,"));
});

test('Input sanitizers enforce strict allowlists for scenario, temporal mode, and satellite layer', () => {
  assert.equal(sanitizeScenarioId('coastal-cyclone-surge'), 'coastal-cyclone-surge');
  assert.equal(sanitizeScenarioId('__proto__'), 'chennai-floods-2026');
  assert.equal(sanitizeScenarioId('<script>alert(1)</script>'), 'chennai-floods-2026');

  assert.equal(sanitizeTemporalMode('pre'), 'pre');
  assert.equal(sanitizeTemporalMode('invalid'), 'post');

  assert.equal(sanitizeSatelliteLayer('sar'), 'sar');
  assert.equal(sanitizeSatelliteLayer('hyperspectral'), 'hyperspectral');
  assert.equal(sanitizeSatelliteLayer('unknown'), 'optical');
});
