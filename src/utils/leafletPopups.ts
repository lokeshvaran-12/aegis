import {
  CriticalFacility,
  DamageZone,
  GeoDetection,
  OptimalRoutePlan,
  RoadSegment,
  TemporalMode,
  UavCanvasDetection,
  UavDetectionClass,
} from '../types/disaster';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  style?: Partial<CSSStyleDeclaration>,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (style) {
    Object.assign(node.style, style);
  }
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

function makeMetricCell(
  label: string,
  value: string,
  valueColor = '#E2E8F0',
  mono = true
): HTMLDivElement {
  const wrap = el('div');
  wrap.appendChild(el('div', { fontSize: '10px', color: '#94A3B8' }, label));
  wrap.appendChild(
    el(
      'div',
      {
        fontFamily: mono ? "'IBM Plex Mono', monospace" : 'inherit',
        fontSize: '11px',
        color: valueColor,
        fontWeight: '600',
      },
      value
    )
  );
  return wrap;
}

function makeKeyValueLine(
  label: string,
  value: string,
  valueColor = '#E2E8F0',
  monoValue = false
): HTMLDivElement {
  const line = el('div', { fontSize: '11px', color: valueColor });
  line.appendChild(el('span', { color: '#94A3B8' }, `${label}: `));
  line.appendChild(
    el(
      'span',
      {
        color: valueColor,
        fontFamily: monoValue ? "'IBM Plex Mono', monospace" : 'inherit',
      },
      value
    )
  );
  return line;
}

export function getUavClassColor(cls: UavDetectionClass): string {
  switch (cls) {
    case 'Person':
      return '#F43F5E';
    case 'Vehicle':
      return '#F59E0B';
    case 'Damaged_Building':
      return '#FB7185';
    case 'Blocked_Road':
      return '#EF4444';
  }
}

export function createZonePopupNode(
  zone: DamageZone,
  temporalMode: TemporalMode
): HTMLElement {
  const severityColor =
    temporalMode === 'pre'
      ? '#94A3B8'
      : zone.severity === 'critical'
        ? '#FB7185'
        : zone.severity === 'moderate'
          ? '#FBBF24'
          : '#34D399';

  const severityLabel =
    temporalMode === 'pre'
      ? 'Baseline Reference'
      : zone.severity === 'critical'
        ? 'Critical Zone'
        : zone.severity === 'moderate'
          ? 'Moderate Impact'
          : 'Safe / Staging Zone';

  const root = el('div', { padding: '12px 14px', fontSize: '12px', lineHeight: '1.45' });
  root.appendChild(
    el(
      'div',
      { fontWeight: '600', color: '#F8FAFC', fontSize: '13px', marginBottom: '4px', paddingRight: '18px' },
      zone.name
    )
  );
  root.appendChild(
    el(
      'div',
      { fontFamily: "'IBM Plex Mono', monospace", fontSize: '11px', color: severityColor, fontWeight: '600', marginBottom: '8px' },
      severityLabel
    )
  );

  const grid = el('div', {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '8px',
    padding: '8px 0',
    borderTop: '1px solid #1E293B',
    borderBottom: '1px solid #1E293B',
    marginBottom: '8px',
  });
  grid.appendChild(makeMetricCell('Polygon Area', `${zone.areaSqKm.toFixed(1)} km²`));
  grid.appendChild(
    makeMetricCell(
      'Est. Exposed Pop.',
      temporalMode === 'pre' ? 'Baseline' : zone.estimatedAffectedPop.toLocaleString()
    )
  );
  root.appendChild(grid);

  root.appendChild(
    makeKeyValueLine(
      'Assessment',
      temporalMode === 'pre'
        ? 'Pre-event reference sector monitored by ISRO DMSP.'
        : zone.primaryHazard,
      '#CBD5E1'
    )
  );
  root.appendChild(
    el(
      'div',
      { fontSize: '11px', color: '#94A3B8', fontFamily: "'IBM Plex Mono', monospace", marginTop: '4px' },
      temporalMode === 'pre' ? 'Archive Reference Pass' : zone.changeDelta
    )
  );

  return root;
}

export function createRoadPopupNode(
  road: RoadSegment,
  temporalMode: TemporalMode
): HTMLElement {
  const isBlocked = temporalMode === 'post' && road.status === 'blocked';
  const lineColor = isBlocked ? '#FB7185' : '#34D399';
  const statusLabel = isBlocked ? 'Blocked / Flooded' : 'Accessible Corridor';

  const root = el('div', { padding: '12px 14px', fontSize: '12px', lineHeight: '1.45' });
  root.appendChild(
    el(
      'div',
      { fontFamily: "'IBM Plex Mono', monospace", fontSize: '11px', fontWeight: '600', color: lineColor, marginBottom: '4px' },
      statusLabel
    )
  );
  root.appendChild(
    el(
      'div',
      { fontWeight: '600', color: '#F8FAFC', fontSize: '13px', marginBottom: '8px', paddingRight: '18px' },
      road.name
    )
  );

  const details = el('div', {
    borderTop: '1px solid #1E293B',
    paddingTop: '8px',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  });
  details.appendChild(makeKeyValueLine('Segment Length', `${road.lengthKm.toFixed(1)} km`, '#E2E8F0', true));
  details.appendChild(
    makeKeyValueLine(
      'Condition',
      temporalMode === 'pre' ? 'Pre-disaster baseline traffic nominal.' : road.conditionNote
    )
  );
  details.appendChild(
    makeKeyValueLine(
      'ETA / Status',
      temporalMode === 'pre' ? 'Nominal' : road.clearanceEta,
      '#CBD5E1',
      true
    )
  );
  root.appendChild(details);
  return root;
}

export function createFacilityPopupNode(facility: CriticalFacility): HTMLElement {
  const typeLabel =
    facility.type === 'hospital'
      ? 'Hospital / Trauma Centre'
      : facility.type === 'shelter'
        ? 'Relief Shelter Hub'
        : 'NDRF Operations Base';
  const accent =
    facility.type === 'hospital'
      ? '#38BDF8'
      : facility.type === 'shelter'
        ? '#34D399'
        : '#FBBF24';

  const root = el('div', { padding: '12px 14px', fontSize: '12px', lineHeight: '1.45' });
  root.appendChild(
    el(
      'div',
      { fontFamily: "'IBM Plex Mono', monospace", fontSize: '10px', color: accent, fontWeight: '600', marginBottom: '3px' },
      `${typeLabel} · ${facility.status}`
    )
  );
  root.appendChild(
    el(
      'div',
      { fontWeight: '600', color: '#F8FAFC', fontSize: '13px', marginBottom: '8px', paddingRight: '18px' },
      facility.name
    )
  );

  const details = el('div', {
    borderTop: '1px solid #1E293B',
    paddingTop: '8px',
    display: 'flex',
    flexDirection: 'column',
    gap: '5px',
  });
  details.appendChild(makeKeyValueLine('Capacity', facility.capacityInfo));
  details.appendChild(makeKeyValueLine('Power', facility.powerBackup));
  details.appendChild(makeKeyValueLine('Comms', facility.contactChannel, '#CBD5E1', true));
  details.appendChild(
    el(
      'div',
      { fontFamily: "'IBM Plex Mono', monospace", color: '#94A3B8', fontSize: '11px', paddingTop: '2px' },
      `${facility.lat.toFixed(4)}° N, ${facility.lon.toFixed(4)}° E`
    )
  );
  root.appendChild(details);
  return root;
}

export function createDetectionPopupNode(det: GeoDetection): HTMLElement {
  const classColor =
    det.detectionClass === 'Person'
      ? '#FB7185'
      : det.detectionClass === 'Vehicle'
        ? '#FBBF24'
        : '#FDA4AF';

  const root = el('div', { padding: '12px 14px', fontSize: '12px', lineHeight: '1.45', minWidth: '255px' });
  const header = el('div', {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: '18px',
    marginBottom: '4px',
  });
  header.appendChild(
    el(
      'span',
      { fontFamily: "'IBM Plex Mono', monospace", fontSize: '11px', fontWeight: '600', color: classColor },
      `${det.detectionClass} · ${det.priority}`
    )
  );
  header.appendChild(
    el('span', { fontFamily: "'IBM Plex Mono', monospace", fontSize: '10px', color: '#94A3B8' }, det.id)
  );
  root.appendChild(header);

  root.appendChild(
    el('div', { fontWeight: '600', color: '#F8FAFC', fontSize: '13px', marginBottom: '8px' }, det.subLabel)
  );

  const grid = el('div', {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '8px',
    padding: '8px 0',
    borderTop: '1px solid #1E293B',
    borderBottom: '1px solid #1E293B',
    marginBottom: '8px',
  });
  grid.appendChild(makeMetricCell('Class', det.detectionClass, '#F1F5F9', false));
  grid.appendChild(makeMetricCell('Confidence', `${det.confidence.toFixed(1)}%`, '#34D399'));
  grid.appendChild(makeMetricCell('Lat / Lon', `${det.lat.toFixed(4)}°, ${det.lon.toFixed(4)}°`));
  grid.appendChild(makeMetricCell('Altitude', `${det.altMeters.toFixed(1)} m AGL`));
  root.appendChild(grid);

  const footer = el('div', {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: '10px',
    color: '#94A3B8',
  });
  footer.appendChild(el('span', undefined, det.timestamp));
  footer.appendChild(el('span', undefined, det.uavUnit));
  root.appendChild(footer);

  return root;
}

export function createUavDetectionPopupNode(det: UavCanvasDetection): HTMLElement {
  const color = getUavClassColor(det.detectionClass);

  const root = el('div', { padding: '12px 14px', fontSize: '12px', lineHeight: '1.45', minWidth: '260px' });
  const header = el('div', {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: '18px',
    marginBottom: '4px',
  });
  header.appendChild(
    el(
      'span',
      { fontFamily: "'IBM Plex Mono', monospace", fontSize: '11px', fontWeight: '600', color },
      `${det.detectionClass} · UAV Georef`
    )
  );
  header.appendChild(
    el('span', { fontFamily: "'IBM Plex Mono', monospace", fontSize: '10px', color: '#94A3B8' }, det.id)
  );
  root.appendChild(header);

  root.appendChild(
    el('div', { fontWeight: '600', color: '#F8FAFC', fontSize: '13px', marginBottom: '8px' }, det.label)
  );

  const grid = el('div', {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '8px',
    padding: '8px 0',
    borderTop: '1px solid #1E293B',
    borderBottom: '1px solid #1E293B',
    marginBottom: '8px',
  });
  grid.appendChild(makeMetricCell('Confidence', `${det.confidence.toFixed(1)}%`, '#34D399'));
  grid.appendChild(
    makeMetricCell(
      'Pixel Centre (u, v)',
      `(${det.pixelCenter.u.toFixed(1)}, ${det.pixelCenter.v.toFixed(1)})`
    )
  );
  grid.appendChild(
    makeMetricCell(
      'Est. Ground Lat / Lon',
      `${det.georef.lat.toFixed(5)}°, ${det.georef.lon.toFixed(5)}°`
    )
  );
  grid.appendChild(
    makeMetricCell(
      'Ground Alt / Range',
      `${det.georef.altMeters.toFixed(1)}m · ${det.georef.slantRangeM.toFixed(0)}m`
    )
  );
  root.appendChild(grid);

  const footer = el('div', {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: '10px',
    color: '#94A3B8',
  });
  footer.appendChild(el('span', undefined, det.timestamp));
  footer.appendChild(el('span', undefined, det.uavUnit));
  root.appendChild(footer);

  return root;
}

export function createOptimalRoutePopupNode(route: OptimalRoutePlan): HTMLElement {
  const root = el('div', { padding: '12px 14px', fontSize: '12px', lineHeight: '1.45', minWidth: '255px' });
  root.appendChild(
    el(
      'div',
      { fontFamily: "'IBM Plex Mono', monospace", fontSize: '10px', color: '#22D3EE', fontWeight: '600', marginBottom: '3px' },
      `OPTIMAL ACCESSIBLE ROUTE · ${route.priorityTier}`
    )
  );
  root.appendChild(
    el(
      'div',
      { fontWeight: '600', color: '#F8FAFC', fontSize: '13px', marginBottom: '8px', paddingRight: '18px' },
      `${route.originFacilityName} → ${route.zoneName}`
    )
  );

  const grid = el('div', {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '8px',
    padding: '7px 0',
    borderTop: '1px solid #1E293B',
    borderBottom: '1px solid #1E293B',
    marginBottom: '8px',
  });
  grid.appendChild(makeMetricCell('Detour Distance', `${route.distanceKm.toFixed(1)} km`, '#22D3EE'));
  grid.appendChild(makeMetricCell('Est. Transit ETA', `${route.etaMinutes} min`, '#34D399'));
  root.appendChild(grid);

  const corr = makeKeyValueLine('Corridor', route.corridorUsed, '#CBD5E1');
  corr.style.marginBottom = '4px';
  root.appendChild(corr);
  root.appendChild(makeKeyValueLine('Avoids', route.avoidedHazard, '#FDA4AF'));

  return root;
}
