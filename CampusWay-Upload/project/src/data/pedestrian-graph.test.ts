import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  BUILD_OPTIONS,
  buildPedestrianGraphData,
  classifySegments,
  detectStationaryStops,
  haversineMeters,
  parseTrackGpx,
  parseWaypointsGpx,
  simplifySampleIndices,
} from './survey-source/build-pedestrian-graph.mjs';
import { PEDESTRIAN_GRAPH, PEDESTRIAN_GRAPH_REPORT } from './pedestrian-graph';

const sourceDirectory = fileURLToPath(new URL('./survey-source/', import.meta.url));
const trackXml = readFileSync(`${sourceDirectory}SOURCE_track_and_markers_original.gpx`, 'utf8');
const markersXml = readFileSync(`${sourceDirectory}SOURCE_markers_original.gpx`, 'utf8');
const locations = JSON.parse(
  readFileSync(fileURLToPath(new URL('./campusway_locations.json', import.meta.url)), 'utf8')
).locations;

function buildFromSurvey() {
  return buildPedestrianGraphData({ trackXml, markersXml, locations });
}

function geometryLength(geometry: [number, number][]): number {
  let total = 0;
  for (let i = 0; i < geometry.length - 1; i += 1) total += haversineMeters(geometry[i], geometry[i + 1]);
  return total;
}

function polygonLine(coordinates: Array<[number, number]>): number {
  let total = 0;
  for (let i = 0; i < coordinates.length - 1; i += 1) {
    total += haversineMeters(coordinates[i], coordinates[i + 1]);
  }
  return total;
}

function syntheticGpx(
  points: Array<{ lat: number; lon: number; time: string | null; hdop: number | null }>
): string {
  const body = points
    .map((point) => {
      const inner = [
        point.time ? `<time>${point.time}</time>` : '',
        point.hdop === null ? '' : `<hdop>${point.hdop}</hdop>`,
      ].join('');
      return `<trkpt lat="${point.lat}" lon="${point.lon}">${inner}</trkpt>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1"><trk><trkseg>${body}</trkseg></trk></gpx>`;
}

describe('GPX survey parsing', () => {
  const samples = parseTrackGpx(trackXml);
  const waypoints = parseWaypointsGpx(markersXml);

  it('reads all 716 original track samples without dropping any', () => {
    expect(samples).toHaveLength(716);
    expect(samples[0]).toMatchObject({ index: 1, lat: 12.9023886, lon: 77.5191475 });
    expect(samples[715]).toMatchObject({ index: 716, lat: 12.902764, lon: 77.5192114 });
  });

  it('preserves the untimed final sample as an explicit gap instead of inventing a timestamp', () => {
    expect(samples.filter((sample) => sample.timeMs === null)).toHaveLength(1);
    expect(samples[715].timeMs).toBeNull();
    expect(samples[715].hdop).toBeNull();
  });

  it('parses the original marker-only GPX waypoint export', () => {
    expect(waypoints.length).toBeGreaterThan(30);
    expect(waypoints.every((waypoint) => Number.isFinite(waypoint.lat) && Number.isFinite(waypoint.lon))).toBe(
      true
    );
  });

  it('throws when a GPX file has no track block', () => {
    expect(() => parseTrackGpx('<gpx><wpt lat="1" lon="2"></wpt></gpx>')).toThrow(/No <trk>/);
  });
});

describe('GPS gap, speed and HDOP classification', () => {
  const samples = parseTrackGpx(trackXml);
  const { segments, gaps } = classifySegments(samples);

  it('classified every consecutive sample pair once', () => {
    expect(segments).toHaveLength(715);
    expect(segments[0].fromSample).toBe(1);
    expect(segments[714].toSample).toBe(716);
  });

  it('detects the untimed GPS gap at the end of the track', () => {
    const untimed = gaps.filter((segment) => segment.issues.includes('untimed_sample'));
    expect(untimed).toHaveLength(1);
    expect(untimed[0]).toMatchObject({ fromSample: 715, toSample: 716 });
    expect(untimed[0].distanceMeters).toBeGreaterThan(20);
  });

  it('flags poor HDOP samples and never invents plausible walking speed data for the gap', () => {
    expect(gaps.length).toBe(17);
    expect(gaps.every((segment) => segment.issues.includes('poor_hdop'))).toBe(true);
    expect(segments.some((segment) => segment.speedMps !== null && segment.speedMps > 2.2)).toBe(false);
    expect(segments[714].speedMps).toBeNull();
  });

  it('detects a time gap and an implausible speed in a synthetic track', () => {
    const synthetic = parseTrackGpx(
      syntheticGpx([
        { lat: 12.9, lon: 77.5, time: '2026-01-01T00:00:00Z', hdop: 2 },
        { lat: 12.9001, lon: 77.5, time: '2026-01-01T00:00:05Z', hdop: 2 },
        { lat: 12.902, lon: 77.5, time: '2026-01-01T00:00:10Z', hdop: 2 },
        { lat: 12.9021, lon: 77.5, time: '2026-01-01T00:01:40Z', hdop: 2 },
      ])
    );
    const classified = classifySegments(synthetic);
    expect(classified.segments[1].issues).toContain('implausible_speed');
    expect(classified.segments[2].issues).toContain('time_gap');
  });
});

describe('stationary stops', () => {
  const samples = parseTrackGpx(trackXml);
  const stops = detectStationaryStops(samples, BUILD_OPTIONS);

  it('detects the long GPS pauses in the survey', () => {
    expect(stops.length).toBe(20);
    const longest = [...stops].sort((a, b) => b.durationSeconds - a.durationSeconds)[0];
    expect(longest.durationSeconds).toBeGreaterThanOrEqual(100);
    expect(longest.latitude).toBeCloseTo(12.90244, 3);
  });

  it('does not classify normal walking samples as stationary', () => {
    expect(stops.every((stop) => stop.sampleCount >= BUILD_OPTIONS.stationaryMinSamples)).toBe(true);
    expect(stops.every((stop) => stop.toSample - stop.fromSample + 1 === stop.sampleCount)).toBe(true);
  });
});

describe('trace simplification', () => {
  const samples = parseTrackGpx(trackXml);
  const kept = simplifySampleIndices(samples, BUILD_OPTIONS.simplifyToleranceMeters);

  it('keeps first/last samples and reduces GPS jitter', () => {
    expect(kept[0]).toBe(0);
    expect(kept[kept.length - 1]).toBe(samples.length - 1);
    expect(kept.length).toBeLessThan(samples.length / 4);
    expect(kept).toEqual([...kept].sort((a, b) => a - b));
  });

  it('is deterministic', () => {
    const again = simplifySampleIndices(samples, BUILD_OPTIONS.simplifyToleranceMeters);
    expect(again).toEqual(kept);
  });
});

describe('RNSIT pedestrian graph construction', () => {
  const built = buildFromSurvey();
  const { graph, report } = built;
  const nodes = graph.nodes as unknown as Array<Record<string, unknown>>;
  const edges = graph.edges as unknown as Array<Record<string, unknown>>;

  it('produces a graph whose geometry comes only from recorded samples and surveyed access snap points', () => {
    const recorded = new Set(
      parseTrackGpx(trackXml).map((sample) => `${sample.lat},${sample.lon}`)
    );
    const accessPoints = graph.accessPoints as unknown as Array<{
      nearestVerifiedGraphPoint: [number, number];
    }>;
    for (const access of accessPoints) {
      recorded.add(`${access.nearestVerifiedGraphPoint[0]},${access.nearestVerifiedGraphPoint[1]}`);
    }
    // Split nodes are projections of recorded samples onto recorded edges.
    for (const node of nodes) {
      recorded.add(`${node.latitude as number},${node.longitude as number}`);
    }
    for (const edge of edges) {
      const geometry = edge.geometry as [number, number][];
      expect(geometry.length).toBeGreaterThanOrEqual(2);
      for (const point of geometry) {
        expect(recorded.has(`${point[0]},${point[1]}`)).toBe(true);
      }
    }
  });

  it('keeps original survey files and legacy graph data untouched', () => {
    const legacy = JSON.parse(
      readFileSync(fileURLToPath(new URL('./campusway_graph.json', import.meta.url)), 'utf8')
    );
    expect(legacy.surveyTrace.sampleCount).toBe(716);
    expect(legacy.verifiedPedestrianEdges).toEqual([]);
    expect(parseTrackGpx(trackXml)).toHaveLength(716);
  });

  it('constructs a connected weighted graph with verified and unverified edges', () => {
    expect(graph.stats.gpsPoints).toBe(716);
    expect(graph.stats.gpsSegments).toBe(715);
    expect(graph.stats.verifiedEdges).toBeGreaterThan(50);
    expect(graph.stats.unverifiedEdges).toBeGreaterThan(0);
    expect(graph.stats.verifiedComponents).toBe(1);
    expect(graph.stats.junctions).toBeGreaterThanOrEqual(10);
    expect(graph.stats.endpoints).toBeGreaterThanOrEqual(2);
  });

  it('stores realistic walking distances (haversine along edge geometry)', () => {
    for (const edge of edges) {
      const geometry = edge.geometry as [number, number][];
      const computed = geometryLength(geometry);
      expect(computed).toBeGreaterThan(0);
      expect(Math.abs(computed - (edge.distanceMeters as number))).toBeLessThanOrEqual(0.2);
      expect(edge.distanceMeters as number).toBeLessThan(120);
    }
    const total = edges
      .filter((edge) => edge.routingEligible)
      .reduce((sum, edge) => sum + (edge.distanceMeters as number), 0);
    expect(total).toBeGreaterThan(1500);
    expect(total).toBeLessThan(3000);
  });

  it('keeps edge endpoints, geometry orientation and node references consistent', () => {
    const nodeIds = new Set(nodes.map((node) => node.id));
    for (const edge of edges) {
      expect(nodeIds.has(edge.from)).toBe(true);
      expect(nodeIds.has(edge.to)).toBe(true);
      const geometry = edge.geometry as [number, number][];
      const from = nodes.find((node) => node.id === edge.from)!;
      const to = nodes.find((node) => node.id === edge.to)!;
      // Trace vertices are snapped to nodes within the 7 m snap tolerance, so
      // an edge endpoint can sit up to that tolerance from the node centroid.
      const tolerance = BUILD_OPTIONS.snapToleranceMeters + 0.5;
      expect(haversineMeters(geometry[0], [from.latitude as number, from.longitude as number])).toBeLessThan(tolerance);
      expect(
        haversineMeters(geometry[geometry.length - 1], [to.latitude as number, to.longitude as number])
      ).toBeLessThan(tolerance);
    }
  });

  it('never marks an edge verified when its traversal failed geometry checks', () => {
    for (const edge of edges) {
      const verification = edge.verification as {
        traversals: Array<{ status: string; issues: string[] }>;
        reasons: string[];
      };
      const hasCleanTraversal = verification.traversals.some(
        (traversal) => traversal.status === 'verified_pedestrian_edge' && traversal.issues.length === 0
      );
      expect(edge.routingEligible).toBe(hasCleanTraversal);
      expect(edge.status).toBe(
        hasCleanTraversal ? 'verified_pedestrian_edge' : 'surveyed_unverified_segment'
      );
      if (!hasCleanTraversal) {
        expect(verification.reasons.length).toBeGreaterThan(0);
      }
    }
    const untimed = edges.filter((edge) =>
      (edge.verification as { traversals: Array<{ toSample: number }> }).traversals.some(
        (traversal) => traversal.toSample === 716
      )
    );
    expect(untimed).toHaveLength(1);
    expect(untimed[0].routingEligible).toBe(false);
    expect(
      (untimed[0].verification as { reasons: string[] }).reasons
    ).toContain('untimed_sample');
  });

  it('identifies junctions and flags suspicious intersections for manual review', () => {
    const junctions = nodes.filter((node) => node.kind === 'junction');
    expect(junctions.length).toBe(report.stats.junctions);
    for (const junction of junctions) {
      expect(junction.degree as number).toBeGreaterThanOrEqual(3);
      expect(junction.memberSamples as number[]).not.toHaveLength(0);
    }
    const suspiciousNodeIds = new Set(report.suspiciousIntersections.map((item) => item.nodeId));
    for (const item of report.suspiciousIntersections) {
      expect(item.visitSpreadMeters).toBeGreaterThan(BUILD_OPTIONS.junctionReviewSpreadMeters);
      expect(suspiciousNodeIds.has(item.nodeId)).toBe(true);
      expect(nodes.find((node) => node.id === item.nodeId)?.kind).toBe('junction');
    }
    expect(report.stats.suspiciousIntersections).toBe(report.suspiciousIntersections.length);
    // Not every junction is suspicious.
    expect(junctions.length).toBeGreaterThan(report.suspiciousIntersections.length);
  });

  it('reports disconnected sections and isolated unverified nodes', () => {
    expect(report.verifiedComponents).toHaveLength(1);
    expect(report.disconnectedComponents.length).toBeGreaterThan(0);
    expect(report.stats.isolatedVerifiedNodes).toBe(report.disconnectedComponents.length);
  });

  it('audits every CampusWay destination without inventing entrances', () => {
    const audit = report.destinationAudit as Array<{
      locationId: string;
      status: string;
      routingEligible: boolean;
      nearestVerifiedGraphDistanceMeters: number;
      markerCoordinate: [number, number];
      graphNodeId: string | null;
    }>;
    expect(audit).toHaveLength(34);
    expect(report.missingConnections.length).toBe(
      audit.filter((entry) => entry.status !== 'surveyed_access_point').length +
        report.stats.destinationsWithoutCoordinates
    );
    for (const entry of audit) {
      const location = locations.find((item: { id: string }) => item.id === entry.locationId);
      expect(location).toBeDefined();
      expect(entry.markerCoordinate[0]).toBeCloseTo(location.latitude, 6);
      expect(entry.markerCoordinate[1]).toBeCloseTo(location.longitude, 6);
      if (entry.status === 'surveyed_access_point') {
        expect(entry.routingEligible).toBe(true);
        expect(entry.nearestVerifiedGraphDistanceMeters).toBeLessThanOrEqual(
          BUILD_OPTIONS.accessOnPathMeters
        );
        expect(entry.graphNodeId).not.toBeNull();
      } else if (entry.status === 'provisional_access_point') {
        expect(entry.routingEligible).toBe(false);
        expect(entry.nearestVerifiedGraphDistanceMeters).toBeGreaterThan(
          BUILD_OPTIONS.accessOnPathMeters
        );
        expect(entry.nearestVerifiedGraphDistanceMeters).toBeLessThanOrEqual(
          BUILD_OPTIONS.accessProvisionalMeters
        );
        expect(entry.graphNodeId).toBeNull();
      } else {
        expect(entry.routingEligible).toBe(false);
        expect(entry.nearestVerifiedGraphDistanceMeters).toBeGreaterThan(
          BUILD_OPTIONS.accessProvisionalMeters
        );
      }
    }
  });

  it('reports the exact destination connectivity totals', () => {
    expect(graph.stats.destinationsAudited).toBe(41);
    expect(graph.stats.destinationsWithCoordinates).toBe(34);
    expect(graph.stats.destinationsConnected).toBe(16);
    expect(graph.stats.destinationsRequiringVerification).toBe(13);
    expect(graph.stats.destinationsDisconnected).toBe(5);
    expect(graph.stats.destinationsWithoutCoordinates).toBe(7);
  });

  it('connects each surveyed access point to an existing verified node via a real link', () => {
    const accessPoints = graph.accessPoints as unknown as Array<Record<string, unknown>>;
    const nodesById = new Map(nodes.map((node) => [node.id, node]));
    for (const access of accessPoints) {
      if (access.status !== 'surveyed_access_point') continue;
      const node = nodesById.get(access.graphNodeId as string);
      expect(node).toBeDefined();
      const link = access.accessLinkGeometry as [number, number][];
      expect(link.length).toBeGreaterThanOrEqual(1);
      const marker = access.markerCoordinate as [number, number];
      expect(haversineMeters(link[link.length - 1], marker)).toBeLessThan(0.05);
    }
  });

  it('detects the Main Gate marker on an unverified GPS-gap segment instead of hiding it', () => {
    const accessPoints = graph.accessPoints as unknown as Array<Record<string, unknown>>;
    const mainGate = accessPoints.find((access) => access.locationId === 'main-gate');
    expect(mainGate?.status).toBe('unverified_access_point');
    expect(mainGate?.routingEligible).toBe(false);
    expect(mainGate?.nearestUnverifiedSegmentDistanceMeters as number).toBeLessThan(1);
    const missing = report.missingConnections.find((item) => item.locationId === 'main-gate');
    expect(missing?.note as string).toMatch(/failed verification/i);
  });

  it('reports destinations with coordinates missing from the survey as disconnected, not routed', () => {
    const missing = report.missingConnections.filter((item) => item.status === 'no_surveyed_coordinate');
    expect(missing).toHaveLength(7);
    expect(missing.map((item) => item.locationId)).toContain('academic-block-1');
  });

  it('is deterministic across repeated builds', () => {
    const second = buildFromSurvey();
    expect(JSON.stringify(second.graph)).toBe(JSON.stringify(graph));
    expect(JSON.stringify(second.report)).toBe(JSON.stringify(report));
  });
});

describe('graph construction from synthetic survey data', () => {
  it('marks a GPS-gap edge unverified while keeping adjacent clean edges verified', () => {
    // Zig-zag walk with turns so every corner is retained as a graph vertex.
    const gpx = syntheticGpx([
      { lat: 12.9, lon: 77.5, time: '2026-01-01T00:00:00Z', hdop: 2 },
      { lat: 12.9, lon: 77.50015, time: '2026-01-01T00:00:10Z', hdop: 2 },
      { lat: 12.9001, lon: 77.50015, time: '2026-01-01T00:00:20Z', hdop: 2 },
      { lat: 12.9001, lon: 77.5003, time: '2026-01-01T00:00:30Z', hdop: 2 },
      { lat: 12.9002, lon: 77.5003, time: '2026-01-01T00:00:40Z', hdop: 2 },
    ]);
    const built = buildPedestrianGraphData({ trackXml: gpx, markersXml, locations: [] });
    const edges = built.graph.edges as unknown as Array<{ routingEligible: boolean }>;
    expect(edges.length).toBeGreaterThan(0);
    expect(edges.every((edge) => edge.routingEligible)).toBe(true);

    // Same corners, but the third segment has a 45 s GPS time gap (threshold 12 s).
    const gapped = syntheticGpx([
      { lat: 12.9, lon: 77.5, time: '2026-01-01T00:00:00Z', hdop: 2 },
      { lat: 12.9, lon: 77.50015, time: '2026-01-01T00:00:10Z', hdop: 2 },
      { lat: 12.9001, lon: 77.50015, time: '2026-01-01T00:00:20Z', hdop: 2 },
      { lat: 12.9001, lon: 77.5003, time: '2026-01-01T00:01:05Z', hdop: 2 },
      { lat: 12.9002, lon: 77.5003, time: '2026-01-01T00:01:15Z', hdop: 2 },
    ]);
    const gappedBuilt = buildPedestrianGraphData({ trackXml: gapped, markersXml, locations: [] });
    const gappedEdges = gappedBuilt.graph.edges as unknown as Array<{
      routingEligible: boolean;
      verification: { reasons: string[] };
    }>;
    expect(gappedEdges.some((edge) => !edge.routingEligible)).toBe(true);
    const failed = gappedEdges.filter((edge) => !edge.routingEligible);
    expect(failed.some((edge) => edge.verification.reasons.includes('time_gap'))).toBe(true);
    expect(gappedEdges.some((edge) => edge.routingEligible)).toBe(true);
  });

  it('does not weld paths that are farther apart than the snap tolerance', () => {
    // Out and back along two parallel lines 20 m apart must stay two separate paths.
    const points: Array<{ lat: number; lon: number; time: string | null; hdop: number | null }> = [];
    const start = Date.parse('2026-01-01T00:00:00Z');
    for (let i = 0; i < 12; i += 1) {
      points.push({
        lat: 12.9 + i * 0.00008,
        lon: 77.5,
        time: new Date(start + i * 5000).toISOString(),
        hdop: 2,
      });
    }
    for (let i = 11; i >= 0; i -= 1) {
      points.push({
        lat: 12.9 + i * 0.00008,
        lon: 77.5002, // ~22 m east of the outbound line
        // Leave the outbound line, cross over, then walk back at walking pace.
        time: new Date(start + (12 + (11 - i)) * 5000 + 20000).toISOString(),
        hdop: 2,
      });
    }
    const built = buildPedestrianGraphData({
      trackXml: syntheticGpx(points),
      markersXml,
      locations: [],
    });
    // The two parallel lines must not collapse onto the same nodes: the graph
    // has a junction/loop only where the trace physically connects them.
    const stats = built.graph.stats as Record<string, number>;
    expect(stats.graphNodes).toBeGreaterThanOrEqual(4);
    const builtNodes = built.graph.nodes as unknown as Array<{
      id: string;
      longitude: number;
      latitude: number;
    }>;
    const edges = built.graph.edges as unknown as Array<{ from: string; to: string }>;
    const byId = new Map(builtNodes.map((node) => [node.id, node]));
    for (const edge of edges) expect(edge.from).not.toBe(edge.to);
    const left = builtNodes.filter((node) => node.longitude < 77.5001);
    const right = builtNodes.filter((node) => node.longitude > 77.5001);
    expect(left.length).toBeGreaterThanOrEqual(2);
    expect(right.length).toBeGreaterThanOrEqual(2);
    const crossingEdges = edges.filter((edge) => {
      const from = byId.get(edge.from)!;
      const to = byId.get(edge.to)!;
      return (from.longitude < 77.5001) !== (to.longitude < 77.5001);
    });
    // Only the one physically walked crossing connects the two parallel paths.
    expect(crossingEdges).toHaveLength(1);
    // The parallel path stays > 15 m away from the outbound path, so its nodes
    // were not snapped onto the outbound nodes.
    const minimumSeparation = Math.min(
      ...left.flatMap((a) =>
        right.map(
          (b) => haversineMeters([a.latitude, a.longitude], [b.latitude, b.longitude])
        )
      )
    );
    expect(minimumSeparation).toBeGreaterThan(15);
  });
});

describe('generated graph files', () => {
  it('match the structured verification report', () => {
    expect(PEDESTRIAN_GRAPH.stats.verifiedEdges).toBe(PEDESTRIAN_GRAPH_REPORT.stats.verifiedEdges);
    expect(PEDESTRIAN_GRAPH.nodes).toHaveLength(PEDESTRIAN_GRAPH_REPORT.stats.graphNodes);
    expect(PEDESTRIAN_GRAPH.edges).toHaveLength(PEDESTRIAN_GRAPH_REPORT.stats.graphEdges);
    expect(PEDESTRIAN_GRAPH.accessPoints).toHaveLength(
      PEDESTRIAN_GRAPH_REPORT.stats.destinationsWithCoordinates
    );
    expect(PEDESTRIAN_GRAPH_REPORT.gpsGaps).toHaveLength(17);
  });

  it('exposes geometry length consistent with stored distances in the shipped graph', () => {
    for (const edge of PEDESTRIAN_GRAPH.edges) {
      expect(Math.abs(geometryLength(edge.geometry) - edge.distanceMeters)).toBeLessThanOrEqual(0.2);
    }
    // sanity: every edge polyline actually has length
    expect(polygonLine(PEDESTRIAN_GRAPH.edges[0].geometry)).toBeGreaterThan(0);
  });
});
