import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * CampusWay pedestrian graph builder.
 *
 * Inputs (never modified):
 *   - survey-source/SOURCE_track_and_markers_original.gpx (716 walking track samples + waypoints)
 *   - survey-source/SOURCE_markers_original.gpx (waypoint-only export)
 *   - campusway_locations.json (surveyed destinations used for the access audit)
 *
 * Outputs:
 *   - campusway_pedestrian_graph.json (nodes, edges, access points)
 *   - campusway_verification_report.json (structured audit)
 *   - ../../docs/campusway-graph-verification-report.md (human readable audit)
 *
 * The builder only uses evidence present in the survey files. It never invents
 * coordinates, paths or entrances. Every derived edge keeps the sample range it
 * came from so that its verification status can be reproduced and audited.
 */

export const BUILD_OPTIONS = Object.freeze({
  simplifyToleranceMeters: 3,
  snapToleranceMeters: 7,
  maxSampleGapSeconds: 12,
  maxWalkingSpeedMps: 2.2,
  maxAcceptableHdop: 5,
  maxStepMeters: 30,
  accessOnPathMeters: 8,
  accessProvisionalMeters: 20,
  stationaryRadiusMeters: 3,
  stationaryMinSeconds: 30,
  stationaryMinSamples: 4,
  junctionReviewSpreadMeters: 3.5,
});

const EARTH_RADIUS_METERS = 6371008.8;
const REFERENCE_LAT = 12.9012;
const REFERENCE_LON = 77.518;
const METERS_PER_DEG_LAT = 111132;
const METERS_PER_DEG_LON = 111320 * Math.cos((REFERENCE_LAT * Math.PI) / 180);

const radians = (value) => (value * Math.PI) / 180;

export function haversineMeters(a, b) {
  const dLat = radians(b[0] - a[0]);
  const dLon = radians(b[1] - a[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a[0])) * Math.cos(radians(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(h));
}

function toLocalMeters(lat, lon) {
  return {
    x: (lon - REFERENCE_LON) * METERS_PER_DEG_LON,
    y: (lat - REFERENCE_LAT) * METERS_PER_DEG_LAT,
  };
}

function fromLocalMeters(point) {
  return {
    lat: REFERENCE_LAT + point.y / METERS_PER_DEG_LAT,
    lon: REFERENCE_LON + point.x / METERS_PER_DEG_LON,
  };
}

function localDistance(aLat, aLon, bLat, bLon) {
  const a = toLocalMeters(aLat, aLon);
  const b = toLocalMeters(bLat, bLon);
  return Math.hypot(a.x - b.x, a.y - b.y);
}

const round = (value, digits = 1) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

const roundCoordinate = (value) => Math.round(value * 1e7) / 1e7;

const coord = (lat, lon) => [roundCoordinate(lat), roundCoordinate(lon)];

// ---------------------------------------------------------------------------
// GPX parsing
// ---------------------------------------------------------------------------

export function parseTrackGpx(xml) {
  const trackBlock = xml.match(/<trk\b[\s\S]*?<\/trk>/)?.[0];
  if (!trackBlock) throw new Error('No <trk> block found in GPX file.');
  const samples = [];
  const pattern = /<trkpt\b([^>]*?)(?:\/>|>([\s\S]*?)<\/trkpt>)/g;
  for (const match of trackBlock.matchAll(pattern)) {
    const attributes = match[1];
    const inner = match[2] ?? '';
    const lat = Number(attributes.match(/\blat="([^"]+)"/)?.[1]);
    const lon = Number(attributes.match(/\blon="([^"]+)"/)?.[1]);
    const timeText = inner.match(/<time>([^<]+)<\/time>/)?.[1];
    const hdopText = inner.match(/<hdop>([^<]+)<\/hdop>/)?.[1];
    const eleText = inner.match(/<ele>([^<]+)<\/ele>/)?.[1];
    const timeMs = timeText ? Date.parse(timeText) : NaN;
    samples.push({
      index: samples.length + 1,
      lat,
      lon,
      timeMs: Number.isFinite(timeMs) ? timeMs : null,
      hdop: hdopText !== undefined && Number.isFinite(Number(hdopText)) ? Number(hdopText) : null,
      elevationMeters: eleText !== undefined && Number.isFinite(Number(eleText)) ? Number(eleText) : null,
    });
  }
  return samples;
}

export function parseWaypointsGpx(xml) {
  const waypoints = [];
  for (const match of xml.matchAll(/<wpt\b([^>]*)>([\s\S]*?)<\/wpt>/g)) {
    const attributes = match[1];
    const inner = match[2];
    const name = inner.match(/<name>([\s\S]*?)<\/name>/)?.[1]?.trim();
    const timeText = inner.match(/<time>([^<]+)<\/time>/)?.[1];
    waypoints.push({
      lat: Number(attributes.match(/\blat="([^"]+)"/)?.[1]),
      lon: Number(attributes.match(/\blon="([^"]+)"/)?.[1]),
      name: name ?? null,
      timeMs: timeText && Number.isFinite(Date.parse(timeText)) ? Date.parse(timeText) : null,
    });
  }
  return waypoints;
}

// ---------------------------------------------------------------------------
// Segment classification (GPS gaps, speed, HDOP)
// ---------------------------------------------------------------------------

export function classifySegments(samples, options = BUILD_OPTIONS) {
  const segments = [];
  const gaps = [];
  for (let i = 0; i < samples.length - 1; i += 1) {
    const a = samples[i];
    const b = samples[i + 1];
    const distanceMeters = haversineMeters([a.lat, a.lon], [b.lat, b.lon]);
    const issues = [];
    let dtSeconds = null;
    let speedMps = null;

    if (a.timeMs === null || b.timeMs === null) {
      issues.push('untimed_sample');
    } else {
      dtSeconds = (b.timeMs - a.timeMs) / 1000;
      if (!(dtSeconds > 0)) {
        issues.push('non_increasing_time');
      } else {
        speedMps = distanceMeters / dtSeconds;
        if (dtSeconds > options.maxSampleGapSeconds) issues.push('time_gap');
        if (speedMps > options.maxWalkingSpeedMps) issues.push('implausible_speed');
      }
    }
    if (distanceMeters > options.maxStepMeters) issues.push('large_jump');
    if (
      a.hdop === null ||
      b.hdop === null ||
      a.hdop > options.maxAcceptableHdop ||
      b.hdop > options.maxAcceptableHdop
    ) {
      issues.push('poor_hdop');
    }

    const segment = {
      fromSample: a.index,
      toSample: b.index,
      distanceMeters: round(distanceMeters, 2),
      dtSeconds: dtSeconds === null ? null : round(dtSeconds, 1),
      speedMps: speedMps === null ? null : round(speedMps, 2),
      issues,
    };
    segments.push(segment);
    if (issues.length > 0) gaps.push(segment);
  }
  return { segments, gaps };
}

// ---------------------------------------------------------------------------
// Stationary stops
// ---------------------------------------------------------------------------

export function detectStationaryStops(samples, options = BUILD_OPTIONS) {
  const stops = [];
  let cursor = 0;
  while (cursor < samples.length) {
    const anchor = samples[cursor];
    let end = cursor;
    while (
      end + 1 < samples.length &&
      localDistance(anchor.lat, anchor.lon, samples[end + 1].lat, samples[end + 1].lon) <=
        options.stationaryRadiusMeters
    ) {
      end += 1;
    }
    const count = end - cursor + 1;
    const startTime = anchor.timeMs;
    const endTime = samples[end].timeMs;
    const durationSeconds =
      startTime !== null && endTime !== null ? (endTime - startTime) / 1000 : null;
    if (count >= options.stationaryMinSamples && (durationSeconds ?? 0) >= options.stationaryMinSeconds) {
      stops.push({
        fromSample: anchor.index,
        toSample: samples[end].index,
        sampleCount: count,
        durationSeconds: round(durationSeconds ?? 0, 0),
        latitude: roundCoordinate(anchor.lat),
        longitude: roundCoordinate(anchor.lon),
      });
      cursor = end + 1;
    } else {
      cursor += 1;
    }
  }
  return stops;
}

// ---------------------------------------------------------------------------
// Douglas-Peucker simplification (retains original sample indexes)
// ---------------------------------------------------------------------------

export function simplifySampleIndices(samples, toleranceMeters) {
  const points = samples.map((sample) => toLocalMeters(sample.lat, sample.lon));
  const keep = new Uint8Array(samples.length);
  keep[0] = 1;
  keep[samples.length - 1] = 1;
  const stack = [[0, samples.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop();
    if (end <= start + 1) continue;
    const a = points[start];
    const b = points[end];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSquared = dx * dx + dy * dy;
    let maxDistance = -1;
    let maxIndex = -1;
    for (let i = start + 1; i < end; i += 1) {
      const p = points[i];
      let t = lengthSquared === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared;
      t = Math.max(0, Math.min(1, t));
      const distance = Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
      if (distance > maxDistance) {
        maxDistance = distance;
        maxIndex = i;
      }
    }
    if (maxDistance > toleranceMeters && maxIndex > start) {
      keep[maxIndex] = 1;
      stack.push([start, maxIndex], [maxIndex, end]);
    }
  }
  const indices = [];
  for (let i = 0; i < samples.length; i += 1) if (keep[i]) indices.push(i);
  return indices;
}

function projectPointOnSegment(pLat, pLon, aLat, aLon, bLat, bLon) {
  const p = toLocalMeters(pLat, pLon);
  const a = toLocalMeters(aLat, aLon);
  const b = toLocalMeters(bLat, bLon);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  let t = lengthSquared === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared;
  t = Math.max(0, Math.min(1, t));
  const projection = { x: a.x + t * dx, y: a.y + t * dy };
  const position = fromLocalMeters(projection);
  return {
    distanceMeters: Math.hypot(p.x - projection.x, p.y - projection.y),
    t,
    latitude: position.lat,
    longitude: position.lon,
  };
}

function polylineLength(geometry) {
  let total = 0;
  for (let i = 0; i < geometry.length - 1; i += 1) {
    total += haversineMeters(geometry[i], geometry[i + 1]);
  }
  return total;
}

function cleanGeometry(geometry) {
  const cleaned = [];
  for (const point of geometry) {
    const last = cleaned[cleaned.length - 1];
    if (!last || last[0] !== point[0] || last[1] !== point[1]) cleaned.push(point);
  }
  return cleaned;
}

// ---------------------------------------------------------------------------
// Graph topology construction
// ---------------------------------------------------------------------------

/**
 * Splits the simplified walking trace into a welded graph:
 *  - every retained trace vertex is snapped to the nearest existing node or
 *    edge projection within snapToleranceMeters (this merges repeated passes
 *    over the same walkway);
 *  - edges connect consecutive retained vertices and keep the full raw sample
 *    geometry between them;
 *  - every edge stores the sample ranges ("traversals") that produced it.
 */
export function buildTopology(samples, keptIndices, options = BUILD_OPTIONS) {
  const nodes = [];
  const edges = [];
  const edgeByPair = new Map();
  const vertexToNode = [];

  const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

  const findNearestNode = (lat, lon, tolerance) => {
    let best = -1;
    let bestDistance = tolerance;
    for (let i = 0; i < nodes.length; i += 1) {
      const distance = localDistance(lat, lon, nodes[i].lat, nodes[i].lon);
      if (distance <= bestDistance) {
        bestDistance = distance;
        best = i;
      }
    }
    return best;
  };

  const findNearestEdgeProjection = (lat, lon, tolerance) => {
    let best = null;
    for (let edgeIndex = 0; edgeIndex < edges.length; edgeIndex += 1) {
      const edge = edges[edgeIndex];
      for (let segment = 0; segment < edge.geom.length - 1; segment += 1) {
        const a = edge.geom[segment];
        const b = edge.geom[segment + 1];
        const projection = projectPointOnSegment(lat, lon, a[0], a[1], b[0], b[1]);
        if (
          projection.distanceMeters <= tolerance &&
          (!best || projection.distanceMeters < best.projection.distanceMeters)
        ) {
          best = { edgeIndex, segment, projection };
        }
      }
    }
    return best;
  };

  const splitEdgeAtVertex = (edgeIndex, segment, projection, sampleIndex) => {
    const edge = edges[edgeIndex];
    const splitPoint = [roundCoordinate(projection.latitude), roundCoordinate(projection.longitude)];
    const newNodeIndex = nodes.length;
    nodes.push({
      lat: splitPoint[0],
      lon: splitPoint[1],
      memberSamples: [sampleIndex],
      origin: 'trace_split',
    });
    const firstGeometry = cleanGeometry([...edge.geom.slice(0, segment + 1), splitPoint]);
    const secondGeometry = cleanGeometry([splitPoint, ...edge.geom.slice(segment + 1)]);
    const firstEdge = {
      from: edge.from,
      to: newNodeIndex,
      geom: firstGeometry,
      traversals: edge.traversals.map((t) => ({ ...t })),
      origin: 'trace_split',
    };
    const secondEdge = {
      from: newNodeIndex,
      to: edge.to,
      geom: secondGeometry,
      traversals: edge.traversals.map((t) => ({ ...t })),
      origin: 'trace_split',
    };
    // Remove the old pair mapping, insert the split edges in place.
    for (const [key, mapped] of [...edgeByPair.entries()]) {
      if (mapped === edge) edgeByPair.delete(key);
    }
    edges.splice(edgeIndex, 1, firstEdge, secondEdge);
    edgeByPair.set(pairKey(firstEdge.from, firstEdge.to), firstEdge);
    edgeByPair.set(pairKey(secondEdge.from, secondEdge.to), secondEdge);
    return newNodeIndex;
  };

  for (let k = 0; k < keptIndices.length; k += 1) {
    const keptIndex = keptIndices[k];
    const sample = samples[keptIndex];
    let mappedNode = -1;

    const nearestNode = findNearestNode(sample.lat, sample.lon, options.snapToleranceMeters);
    const nearestEdge = findNearestEdgeProjection(sample.lat, sample.lon, options.snapToleranceMeters);
    const nodeDistance =
      nearestNode >= 0
        ? localDistance(sample.lat, sample.lon, nodes[nearestNode].lat, nodes[nearestNode].lon)
        : Infinity;
    const edgeDistance = nearestEdge ? nearestEdge.projection.distanceMeters : Infinity;

    if (nearestNode >= 0 && nodeDistance <= edgeDistance) {
      mappedNode = nearestNode;
      nodes[nearestNode].memberSamples.push(sample.index);
    } else if (nearestEdge) {
      const edge = edges[nearestEdge.edgeIndex];
      const projectionPoint = [nearestEdge.projection.latitude, nearestEdge.projection.longitude];
      const distanceToStart = haversineMeters(projectionPoint, edge.geom[0]);
      const distanceToEnd = haversineMeters(projectionPoint, edge.geom[edge.geom.length - 1]);
      if (distanceToStart <= 0.75) {
        mappedNode = edge.from;
        nodes[edge.from].memberSamples.push(sample.index);
      } else if (distanceToEnd <= 0.75) {
        mappedNode = edge.to;
        nodes[edge.to].memberSamples.push(sample.index);
      } else {
        mappedNode = splitEdgeAtVertex(
          nearestEdge.edgeIndex,
          nearestEdge.segment,
          nearestEdge.projection,
          sample.index
        );
      }
    } else {
      nodes.push({
        lat: roundCoordinate(sample.lat),
        lon: roundCoordinate(sample.lon),
        memberSamples: [sample.index],
        origin: 'trace_vertex',
      });
      mappedNode = nodes.length - 1;
    }

    vertexToNode.push(mappedNode);

    if (k > 0) {
      const previousNode = vertexToNode[k - 1];
      if (previousNode === mappedNode) continue;
      const fromSampleIndex = keptIndices[k - 1];
      const toSampleIndex = keptIndex;
      const existing = edgeByPair.get(pairKey(previousNode, mappedNode));
      if (existing) {
        existing.traversals.push({ fromSampleIndex, toSampleIndex });
        continue;
      }
      const rawGeometry = [];
      for (let i = fromSampleIndex; i <= toSampleIndex; i += 1) {
        rawGeometry.push(coord(samples[i].lat, samples[i].lon));
      }
      const geometry = cleanGeometry(rawGeometry);
      if (geometry.length < 2) continue;
      const edge = {
        from: previousNode,
        to: mappedNode,
        geom: geometry,
        traversals: [{ fromSampleIndex, toSampleIndex }],
        origin: 'trace_chain',
      };
      edges.push(edge);
      edgeByPair.set(pairKey(previousNode, mappedNode), edge);
    }
  }

  return { nodes, edges, vertexToNode };
}

// ---------------------------------------------------------------------------
// Edge verification
// ---------------------------------------------------------------------------

function evaluateTraversal(samples, traversal, segmentIssues) {
  const from = samples[traversal.fromSampleIndex].index;
  const to = samples[traversal.toSampleIndex].index;
  const issues = new Set();
  for (let i = traversal.fromSampleIndex; i < traversal.toSampleIndex; i += 1) {
    for (const issue of segmentIssues[i].issues) issues.add(issue);
  }
  return {
    fromSample: from,
    toSample: to,
    status: issues.size === 0 ? 'verified_pedestrian_edge' : 'surveyed_unverified_segment',
    issues: [...issues],
  };
}

function geometryForTraversal(samples, traversal) {
  const geometry = [];
  for (let i = traversal.fromSampleIndex; i <= traversal.toSampleIndex; i += 1) {
    geometry.push(coord(samples[i].lat, samples[i].lon));
  }
  return cleanGeometry(geometry);
}

export function verifyEdges(samples, topology, segmentIssues) {
  return topology.edges.map((edge) => {
    const traversals = edge.traversals.map((traversal) =>
      evaluateTraversal(samples, traversal, segmentIssues)
    );
    const verifiedTraversals = traversals.filter((t) => t.status === 'verified_pedestrian_edge');
    const allIssues = [...new Set(traversals.flatMap((t) => t.issues))];

    // Choose the geometry from a verified traversal when one exists, otherwise
    // from the first recorded traversal (still useful for inspection).
    const candidates = edge.traversals
      .map((traversal, index) => ({ traversal, evaluation: traversals[index] }))
      .sort((left, right) => {
        const leftVerified = left.evaluation.status === 'verified_pedestrian_edge' ? 0 : 1;
        const rightVerified = right.evaluation.status === 'verified_pedestrian_edge' ? 0 : 1;
        if (leftVerified !== rightVerified) return leftVerified - rightVerified;
        return left.traversal.fromSampleIndex - right.traversal.fromSampleIndex;
      });
    const chosenTraversal = candidates[0].traversal;
    // Edges that were split during topology construction already carry the
    // split point inside edge.geom; rebuilding them from the raw traversal
    // would drop that geometry. Trace-chain edges are rebuilt from the chosen
    // traversal so the stored polyline matches its verification evidence.
    const geometry =
      edge.origin === 'trace_split'
        ? cleanGeometry(edge.geom.map((point) => coord(point[0], point[1])))
        : geometryForTraversal(samples, chosenTraversal);
    const fromNode = topology.nodes[edge.from];
    const toNode = topology.nodes[edge.to];
    if (fromNode && toNode && geometry.length >= 2) {
      // Keep the polyline oriented from edge.from to edge.to so routing can
      // walk it in either direction without guessing.
      const firstPoint = geometry[0];
      const distanceToFrom = localDistance(firstPoint[0], firstPoint[1], fromNode.lat, fromNode.lon);
      const distanceToTo = localDistance(firstPoint[0], firstPoint[1], toNode.lat, toNode.lon);
      if (distanceToTo < distanceToFrom) geometry.reverse();
    }

    const verified = verifiedTraversals.length > 0;
    return {
      from: edge.from,
      to: edge.to,
      geometry,
      distanceMeters: round(polylineLength(geometry), 1),
      status: verified ? 'verified_pedestrian_edge' : 'surveyed_unverified_segment',
      routingEligible: verified,
      verification: {
        basis: verified
          ? 'user_confirmed_walking_track_plus_geometry_checks'
          : 'user_confirmed_walking_track_failed_geometry_checks',
        traversals,
        reasons: verified ? [] : allIssues,
      },
      origin: edge.origin,
    };
  });
}

// ---------------------------------------------------------------------------
// Access point audit (destinations -> verified graph)
// ---------------------------------------------------------------------------

function nodesOnVerifiedEdges(edges, nodeCount) {
  const connected = new Set();
  for (const edge of edges) {
    if (!edge.routingEligible) continue;
    connected.add(edge.from);
    connected.add(edge.to);
  }
  return connected;
}

function nearestVerifiedFeature(edges, nodes, latitude, longitude, verifiedNodes = null) {
  if (!verifiedNodes) verifiedNodes = nodesOnVerifiedEdges(edges, nodes.length);
  let best = { distanceMeters: Infinity };
  for (let nodeIndex = 0; nodeIndex < nodes.length; nodeIndex += 1) {
    if (!verifiedNodes.has(nodeIndex)) continue;
    const distance = localDistance(latitude, longitude, nodes[nodeIndex].lat, nodes[nodeIndex].lon);
    if (distance < best.distanceMeters) {
      best = {
        distanceMeters: distance,
        kind: 'node',
        nodeIndex,
        latitude: nodes[nodeIndex].lat,
        longitude: nodes[nodeIndex].lon,
      };
    }
  }
  for (let edgeIndex = 0; edgeIndex < edges.length; edgeIndex += 1) {
    const edge = edges[edgeIndex];
    if (!edge.routingEligible) continue;
    for (let segment = 0; segment < edge.geometry.length - 1; segment += 1) {
      const a = edge.geometry[segment];
      const b = edge.geometry[segment + 1];
      const projection = projectPointOnSegment(latitude, longitude, a[0], a[1], b[0], b[1]);
      if (projection.distanceMeters < best.distanceMeters) {
        best = {
          distanceMeters: projection.distanceMeters,
          kind: 'edge',
          edgeIndex,
          segment,
          t: projection.t,
          latitude: projection.latitude,
          longitude: projection.longitude,
        };
      }
    }
  }
  return best;
}

function nearestUnverifiedFeature(edges, latitude, longitude) {
  let best = Infinity;
  for (const edge of edges) {
    if (edge.routingEligible) continue;
    for (let segment = 0; segment < edge.geometry.length - 1; segment += 1) {
      const a = edge.geometry[segment];
      const b = edge.geometry[segment + 1];
      const projection = projectPointOnSegment(latitude, longitude, a[0], a[1], b[0], b[1]);
      if (projection.distanceMeters < best) best = projection.distanceMeters;
    }
  }
  return Number.isFinite(best) ? best : null;
}

function splitEdgeAtAccess(edges, edgeIndex, segment, projection, newNodeIndex, verifiedNodes) {
  const edge = edges[edgeIndex];
  const splitPoint = [roundCoordinate(projection.latitude), roundCoordinate(projection.longitude)];
  const firstGeometry = cleanGeometry([...edge.geometry.slice(0, segment + 1), splitPoint]);
  const secondGeometry = cleanGeometry([splitPoint, ...edge.geometry.slice(segment + 1)]);
  const cloneVerification = {
    ...edge.verification,
    traversals: edge.verification.traversals.map((t) => ({ ...t, issues: [...t.issues] })),
    reasons: [...edge.verification.reasons],
  };
  const firstEdge = {
    ...edge,
    to: newNodeIndex,
    geometry: firstGeometry,
    distanceMeters: round(polylineLength(firstGeometry), 1),
    verification: cloneVerification,
  };
  const secondEdge = {
    ...edge,
    from: newNodeIndex,
    geometry: secondGeometry,
    distanceMeters: round(polylineLength(secondGeometry), 1),
    verification: {
      ...cloneVerification,
      traversals: cloneVerification.traversals.map((t) => ({ ...t, issues: [...t.issues] })),
    },
  };
  edges.splice(edgeIndex, 1, firstEdge, secondEdge);
  if (verifiedNodes) verifiedNodes.add(newNodeIndex);
}

export function auditDestinationAccess(locations, edges, nodes, options = BUILD_OPTIONS) {
  const results = [];
  const locationsWithCoordinates = locations.filter(
    (location) => location.latitude !== null && location.longitude !== null
  );
  const locationsWithoutCoordinates = locations.filter(
    (location) => location.latitude === null || location.longitude === null
  );

  const verifiedNodes = nodesOnVerifiedEdges(edges, nodes.length);

  // Process closest markers first so access splits are applied in a stable order.
  const ordered = [...locationsWithCoordinates].sort((left, right) => {
    const a = nearestVerifiedFeature(edges, nodes, left.latitude, left.longitude, verifiedNodes);
    const b = nearestVerifiedFeature(edges, nodes, right.latitude, right.longitude, verifiedNodes);
    if (a.distanceMeters !== b.distanceMeters) return a.distanceMeters - b.distanceMeters;
    return left.id.localeCompare(right.id);
  });

  const assertions = new Map(
    locationsWithCoordinates.map((location) => [
      location.id,
      nearestVerifiedFeature(edges, nodes, location.latitude, location.longitude, verifiedNodes),
    ])
  );

  for (const location of ordered) {
    const reference = assertions.get(location.id);
    const localBest = nearestVerifiedFeature(edges, nodes, location.latitude, location.longitude, verifiedNodes);
    const best = localBest.distanceMeters <= reference.distanceMeters + 0.01 ? localBest : reference;
    const unverifiedDistance = nearestUnverifiedFeature(edges, location.latitude, location.longitude);
    const markerCoordinate = coord(location.latitude, location.longitude);

    if (best.distanceMeters > options.accessProvisionalMeters) {
      results.push({
        locationId: location.id,
        locationName: location.name,
        markerCoordinate,
        nearestVerifiedGraphDistanceMeters: round(best.distanceMeters, 1),
        nearestVerifiedGraphPoint: coord(best.latitude, best.longitude),
        nearestUnverifiedSegmentDistanceMeters:
          unverifiedDistance === null ? null : round(unverifiedDistance, 1),
        graphNodeIndex: null,
        accessLinkGeometry: null,
        status: 'unverified_access_point',
        routingEligible: false,
        note:
          unverifiedDistance !== null && unverifiedDistance <= options.accessOnPathMeters
            ? 'Marker touches a surveyed segment that failed verification (GPS gap or poor HDOP), and is more than 20 m from the verified network. Manual verification required.'
            : 'Surveyed marker is more than 20 m from the verified pedestrian graph.',
      });
      continue;
    }

    if (best.distanceMeters > options.accessOnPathMeters) {
      results.push({
        locationId: location.id,
        locationName: location.name,
        markerCoordinate,
        nearestVerifiedGraphDistanceMeters: round(best.distanceMeters, 1),
        nearestVerifiedGraphPoint: coord(best.latitude, best.longitude),
        nearestUnverifiedSegmentDistanceMeters:
          unverifiedDistance === null ? null : round(unverifiedDistance, 1),
        graphNodeIndex: null,
        accessLinkGeometry: null,
        status: 'provisional_access_point',
        routingEligible: false,
        note: 'Connected only by proximity; the access path has not been surveyed. Manual verification required.',
      });
      continue;
    }

    // Within the on-path threshold: attach to the verified walkway. If the
    // projection is essentially on an existing endpoint, reuse that node
    // instead of creating a degenerate zero-length edge fragment.
    let attachmentNodeIndex = best.kind === 'node' ? best.nodeIndex : null;
    if (best.kind === 'edge') {
      const edge = edges[best.edgeIndex];
      const startDistance = haversineMeters(
        [best.latitude, best.longitude],
        edge.geometry[0]
      );
      const endDistance = haversineMeters(
        [best.latitude, best.longitude],
        edge.geometry[edge.geometry.length - 1]
      );
      if (startDistance <= 0.75) attachmentNodeIndex = edge.from;
      else if (endDistance <= 0.75) attachmentNodeIndex = edge.to;
    }

    if (attachmentNodeIndex !== null) {
      const nodeIndex = attachmentNodeIndex;
      results.push({
        locationId: location.id,
        locationName: location.name,
        markerCoordinate,
        nearestVerifiedGraphDistanceMeters: round(best.distanceMeters, 1),
        nearestVerifiedGraphPoint: coord(nodes[nodeIndex].lat, nodes[nodeIndex].lon),
        nearestUnverifiedSegmentDistanceMeters:
          unverifiedDistance === null ? null : round(unverifiedDistance, 1),
        graphNodeIndex: nodeIndex,
        accessLinkGeometry: cleanGeometry([
          coord(nodes[nodeIndex].lat, nodes[nodeIndex].lon),
          markerCoordinate,
        ]),
        status: 'surveyed_access_point',
        routingEligible: true,
        note: 'Surveyed marker lies on the verified walked network.',
      });
    } else {
      const newNodeIndex = nodes.length;
      nodes.push({
        lat: roundCoordinate(best.latitude),
        lon: roundCoordinate(best.longitude),
        memberSamples: [],
        origin: 'access_split',
      });
      splitEdgeAtAccess(edges, best.edgeIndex, best.segment, best, newNodeIndex, verifiedNodes);
      results.push({
        locationId: location.id,
        locationName: location.name,
        markerCoordinate,
        nearestVerifiedGraphDistanceMeters: round(best.distanceMeters, 1),
        nearestVerifiedGraphPoint: coord(best.latitude, best.longitude),
        nearestUnverifiedSegmentDistanceMeters:
          unverifiedDistance === null ? null : round(unverifiedDistance, 1),
        graphNodeIndex: newNodeIndex,
        accessLinkGeometry: cleanGeometry([
          coord(best.latitude, best.longitude),
          markerCoordinate,
        ]),
        status: 'surveyed_access_point',
        routingEligible: true,
        note: 'Surveyed marker reaches the verified walked network within the 8 m access threshold.',
      });
    }
  }

  const resultsById = new Map(results.map((result) => [result.locationId, result]));
  const orderedResults = locationsWithCoordinates.map((location) => resultsById.get(location.id));
  return {
    accessPoints: orderedResults,
    destinationsWithoutCoordinates: locationsWithoutCoordinates.map((location) => ({
      locationId: location.id,
      locationName: location.name,
    })),
  };
}

// ---------------------------------------------------------------------------
// Connectivity helpers
// ---------------------------------------------------------------------------

function computeComponents(nodes, edges, eligibleOnly) {
  const adjacency = nodes.map(() => []);
  for (const edge of edges) {
    if (eligibleOnly && !edge.routingEligible) continue;
    adjacency[edge.from].push(edge.to);
    adjacency[edge.to].push(edge.from);
  }
  const componentOf = new Array(nodes.length).fill(-1);
  const components = [];
  for (let i = 0; i < nodes.length; i += 1) {
    if (componentOf[i] !== -1) continue;
    const stack = [i];
    componentOf[i] = components.length;
    const memberNodes = [];
    while (stack.length > 0) {
      const current = stack.pop();
      memberNodes.push(current);
      for (const next of adjacency[current]) {
        if (componentOf[next] === -1) {
          componentOf[next] = components.length;
          stack.push(next);
        }
      }
    }
    components.push(memberNodes);
  }
  return { componentOf, components, adjacency };
}

// ---------------------------------------------------------------------------
// Main build
// ---------------------------------------------------------------------------

export function buildPedestrianGraphData({ trackXml, markersXml, locations, options = BUILD_OPTIONS }) {
  const samples = parseTrackGpx(trackXml);
  const waypoints = parseWaypointsGpx(markersXml);
  const { segments, gaps } = classifySegments(samples, options);
  const segmentIssues = segments;
  const stationaryStops = detectStationaryStops(samples, options);

  const keptIndices = simplifySampleIndices(samples, options.simplifyToleranceMeters);
  const topology = buildTopology(samples, keptIndices, options);
  const nodes = topology.nodes;
  const edges = verifyEdges(samples, topology, segmentIssues);

  const { accessPoints, destinationsWithoutCoordinates } = auditDestinationAccess(
    locations,
    edges,
    nodes,
    options
  );

  // Final node kinds based on usable edges (verified or not) so that the
  // topology is described completely, while routing only uses verified edges.
  const degreeByNode = nodes.map(() => 0);
  for (const edge of edges) {
    degreeByNode[edge.from] += 1;
    degreeByNode[edge.to] += 1;
  }
  const verifiedAdjacency = computeComponents(nodes, edges, true);
  const fullAdjacency = computeComponents(nodes, edges, false);

  const nodeRecords = nodes.map((node, index) => {
    const degree = degreeByNode[index];
    const kind = degree >= 3 ? 'junction' : degree === 1 ? 'endpoint' : 'path_point';
    const visitCoordinates = node.memberSamples
      .map((sampleIndex) => samples[sampleIndex - 1])
      .filter(Boolean)
      .map((sample) => [sample.lat, sample.lon]);
    let visitSpreadMeters = 0;
    for (const a of visitCoordinates) {
      for (const b of visitCoordinates) {
        visitSpreadMeters = Math.max(visitSpreadMeters, haversineMeters(a, b));
      }
    }
    const verifiedDegree = verifiedAdjacency.adjacency[index].length;
    return {
      id: `node_${String(index + 1).padStart(4, '0')}`,
      index,
      latitude: node.lat,
      longitude: node.lon,
      kind,
      degree,
      verifiedDegree,
      origin: node.origin,
      memberSamples: [...node.memberSamples].sort((a, b) => a - b),
      visitSpreadMeters: round(visitSpreadMeters, 1),
      verificationStatus:
        verifiedDegree > 0 ? 'connected_to_verified_edges' : 'no_verified_edge_connection',
    };
  });

  const edgeRecords = edges.map((edge, index) => ({
    id: `edge_${String(index + 1).padStart(4, '0')}`,
    index,
    from: nodeRecords[edge.from].id,
    to: nodeRecords[edge.to].id,
    fromIndex: edge.from,
    toIndex: edge.to,
    distanceMeters: edge.distanceMeters,
    status: edge.status,
    routingEligible: edge.routingEligible,
    verification: edge.verification,
    geometry: edge.geometry,
    origin: edge.origin,
  }));

  // Suspicious intersections: junctions welded across visits that are spread
  // more than the review threshold.
  const suspiciousIntersections = [];
  for (const node of nodeRecords) {
    if (node.kind !== 'junction') continue;
    if (node.visitSpreadMeters > options.junctionReviewSpreadMeters) {
      suspiciousIntersections.push({
        nodeId: node.id,
        latitude: node.latitude,
        longitude: node.longitude,
        visitSpreadMeters: node.visitSpreadMeters,
        memberSamples: node.memberSamples,
        note: 'Junction formed by welding separate passes; visits are spread beyond the tight cluster threshold. Review on site whether the paths truly meet here.',
      });
    }
  }

  const accessRecords = accessPoints.map((access) => ({
    locationId: access.locationId,
    locationName: access.locationName,
    markerCoordinate: access.markerCoordinate,
    nearestVerifiedGraphDistanceMeters: access.nearestVerifiedGraphDistanceMeters,
    nearestVerifiedGraphPoint: access.nearestVerifiedGraphPoint,
    nearestUnverifiedSegmentDistanceMeters: access.nearestUnverifiedSegmentDistanceMeters,
    graphNodeId: access.graphNodeIndex === null ? null : nodeRecords[access.graphNodeIndex].id,
    accessLinkGeometry: access.accessLinkGeometry,
    status: access.status,
    routingEligible: access.routingEligible,
    note: access.note,
  }));

  // Connected components over routing-eligible (verified) edges.
  const verifiedComponents = verifiedAdjacency.components
    .map((memberIndexes) => {
      const memberSet = new Set(memberIndexes);
      const componentEdges = edgeRecords.filter(
        (edge) => edge.routingEligible && memberSet.has(edge.fromIndex) && memberSet.has(edge.toIndex)
      );
      return {
        nodeCount: memberIndexes.length,
        edgeCount: componentEdges.length,
        nodeIds: memberIndexes.map((i) => nodeRecords[i].id),
        isIsolatedNode:
          memberIndexes.length === 1 &&
          verifiedAdjacency.adjacency[memberIndexes[0]].length === 0,
      };
    })
    .sort((left, right) => right.nodeCount - left.nodeCount);

  const disconnectedComponents = verifiedComponents.filter(
    (component) => component.isIsolatedNode || component.nodeCount < Math.max(2, nodeRecords.length * 0.15)
  );

  const isolatedVerifiedNodes = verifiedComponents
    .filter((component) => component.isIsolatedNode)
    .flatMap((component) => component.nodeIds);

  const missingConnections = [
    ...accessRecords
      .filter((access) => access.status !== 'surveyed_access_point')
      .map((access) => ({
        locationId: access.locationId,
        locationName: access.locationName,
        markerCoordinate: access.markerCoordinate,
        status: access.status,
        nearestVerifiedGraphDistanceMeters: access.nearestVerifiedGraphDistanceMeters,
        nearestUnverifiedSegmentDistanceMeters: access.nearestUnverifiedSegmentDistanceMeters,
        note: access.note,
      })),
    ...destinationsWithoutCoordinates.map((location) => ({
      locationId: location.locationId,
      locationName: location.locationName,
      markerCoordinate: null,
      status: 'no_surveyed_coordinate',
      nearestVerifiedGraphDistanceMeters: null,
      nearestUnverifiedSegmentDistanceMeters: null,
      note: 'Named on the campus plan only; no surveyed coordinate was supplied, so no access point exists.',
    })),
  ];

  const verifiedEdgeRecords = edgeRecords.filter((edge) => edge.routingEligible);
  const unverifiedEdgeRecords = edgeRecords.filter((edge) => !edge.routingEligible);

  const stats = {
    gpsPoints: samples.length,
    gpsSegments: segments.length,
    flaggedGpsSegments: gaps.length,
    stationaryStops: stationaryStops.length,
    simplifiedTraceVertices: keptIndices.length,
    graphNodes: nodeRecords.length,
    graphEdges: edgeRecords.length,
    verifiedEdges: verifiedEdgeRecords.length,
    unverifiedEdges: unverifiedEdgeRecords.length,
    verifiedNetworkLengthMeters: round(
      verifiedEdgeRecords.reduce((sum, edge) => sum + edge.distanceMeters, 0),
      1
    ),
    junctions: nodeRecords.filter((node) => node.kind === 'junction').length,
    suspiciousIntersections: suspiciousIntersections.length,
    endpoints: nodeRecords.filter((node) => node.kind === 'endpoint').length,
    verifiedComponents: verifiedComponents.filter((component) => !component.isIsolatedNode).length,
    isolatedVerifiedNodes: isolatedVerifiedNodes.length,
    destinationsAudited: locations.length,
    destinationsWithCoordinates: accessRecords.length,
    destinationsConnected: accessRecords.filter((access) => access.routingEligible).length,
    destinationsRequiringVerification: accessRecords.filter(
      (access) => access.status === 'provisional_access_point'
    ).length,
    destinationsDisconnected: accessRecords.filter(
      (access) => access.status === 'unverified_access_point'
    ).length,
    destinationsWithoutCoordinates: destinationsWithoutCoordinates.length,
  };

  const graph = {
    schemaVersion: 2,
    coordinateReferenceSystem: 'WGS84 / EPSG:4326',
    generatedFrom: 'survey-source/SOURCE_track_and_markers_original.gpx + survey-source/SOURCE_markers_original.gpx',
    verificationPolicy: {
      walkingEvidence: 'user_confirmed_walking_track',
      statement:
        'Only the user-confirmed walking GPS track is used as evidence of walkable paths. An edge is classified verified_pedestrian_edge when at least one of its recorded traversals has timed samples, no sample gap above 12 s, no implausible walking speed above 2.2 m/s, no step above 30 m and HDOP <= 5 for every contributing sample. Edges produced only by flagged samples are kept as surveyed_unverified_segment and are never routing-eligible.',
      thresholds: { ...options },
      accessPolicy:
        'A surveyed destination marker within 8 m of the verified network is attached as a surveyed_access_point (routing eligible). Markers 8-20 m away are provisional and never routing-eligible. Markers beyond 20 m or without coordinates are reported as disconnected. No coordinates or entrances are invented.',
    },
    nodes: nodeRecords.map((node) => {
      const { index, ...rest } = node;
      return {
        ...rest,
        componentIndex: verifiedAdjacency.componentOf[index],
      };
    }),
    edges: edgeRecords.map((edge) => {
      const { index, fromIndex, toIndex, ...rest } = edge;
      return {
        ...rest,
        componentIndex:
          edge.routingEligible && verifiedAdjacency.componentOf[fromIndex] === verifiedAdjacency.componentOf[toIndex]
            ? verifiedAdjacency.componentOf[fromIndex]
            : null,
      };
    }),
    accessPoints: accessRecords,
    stats: {
      ...stats,
      verifiedComponents: verifiedComponents.filter((component) => !component.isIsolatedNode).length,
    },
  };

  const report = {
    schemaVersion: 1,
    title: 'CampusWay RNSIT pedestrian graph verification report',
    generatedFrom: graph.generatedFrom,
    policy: graph.verificationPolicy,
    stats,
    gpsGaps: gaps.map((segment) => ({
      fromSample: `gps_${String(segment.fromSample).padStart(4, '0')}`,
      toSample: `gps_${String(segment.toSample).padStart(4, '0')}`,
      distanceMeters: segment.distanceMeters,
      dtSeconds: segment.dtSeconds,
      speedMps: segment.speedMps,
      issues: segment.issues,
    })),
    stationaryStops,
    unverifiedSegments: unverifiedEdgeRecords.map((edge) => ({
      edgeId: edge.id,
      from: edge.from,
      to: edge.to,
      distanceMeters: edge.distanceMeters,
      reasons: edge.verification.reasons,
      traversals: edge.verification.traversals,
    })),
    suspiciousIntersections,
    verifiedComponents: verifiedComponents
      .filter((component) => !component.isIsolatedNode)
      .map((component) => ({
        nodeCount: component.nodeCount,
        edgeCount: component.edgeCount,
        nodeIds: component.nodeIds,
      })),
    disconnectedComponents,
    missingConnections,
    destinationAudit: accessRecords.map((access) => ({
      locationId: access.locationId,
      locationName: access.locationName,
      markerCoordinate: access.markerCoordinate,
      status: access.status,
      routingEligible: access.routingEligible,
      graphNodeId: access.graphNodeId,
      nearestVerifiedGraphDistanceMeters: access.nearestVerifiedGraphDistanceMeters,
      nearestUnverifiedSegmentDistanceMeters: access.nearestUnverifiedSegmentDistanceMeters,
      note: access.note,
    })),
    surveyLimitations: [
      'The survey consists of one continuous walking track. Walkways that were not walked are absent from the graph and must not be inferred.',
      'GPS accuracy limits junction confidence: junctions formed by welding visits within 7 m are flagged as suspicious when visits are spread beyond 3.5 m.',
      'Survey waypoints are on-site markers, not confirmed building entrances. Access links within 8 m of the walked network are routing eligible; 8-20 m links require manual verification in the field.',
      'No georeferenced building footprints are available, so the graph cannot check whether a segment runs through a building.',
      'The final track sample has no timestamp (GPS gap) and is kept as an unverified segment rather than a verified edge.',
    ],
  };

  return { graph, report, samples, keptIndices, accessPoints };
}

// ---------------------------------------------------------------------------
// Markdown report
// ---------------------------------------------------------------------------

export function renderMarkdownReport(report) {
  const lines = [];
  const s = report.stats;
  lines.push('# CampusWay RNSIT pedestrian graph verification report');
  lines.push('');
  lines.push('_Generated from the original survey files. Do not edit by hand; run `node src/data/survey-source/build-pedestrian-graph.mjs`._');
  lines.push('');
  lines.push('## Summary');
  lines.push('');
  lines.push('| Metric | Value |');
  lines.push('| --- | --- |');
  lines.push(`| Total GPS points | ${s.gpsPoints} |`);
  lines.push(`| Total surveyed GPS segments | ${s.gpsSegments} |`);
  lines.push(`| GPS segments failing geometry checks | ${s.flaggedGpsSegments} |`);
  lines.push(`| Stationary stops detected | ${s.stationaryStops} |`);
  lines.push(`| Graph nodes | ${s.graphNodes} |`);
  lines.push(`| Graph edges | ${s.graphEdges} |`);
  lines.push(`| Verified pedestrian edges | ${s.verifiedEdges} |`);
  lines.push(`| Surveyed but unverified edges | ${s.unverifiedEdges} |`);
  lines.push(`| Verified network length | ${s.verifiedNetworkLengthMeters} m |`);
  lines.push(`| Junctions | ${s.junctions} |`);
  lines.push(`| Suspicious intersections requiring review | ${s.suspiciousIntersections} |`);
  lines.push(`| Verified connected components | ${s.verifiedComponents} |`);
  lines.push(`| Isolated verified nodes | ${s.isolatedVerifiedNodes} |`);
  lines.push(`| Destinations audited | ${s.destinationsAudited} |`);
  lines.push(`| Destinations connected to the verified graph (<= 8 m) | ${s.destinationsConnected} |`);
  lines.push(`| Destinations requiring manual verification (8-20 m) | ${s.destinationsRequiringVerification} |`);
  lines.push(`| Destinations disconnected (> 20 m) | ${s.destinationsDisconnected} |`);
  lines.push(`| Destinations without surveyed coordinates | ${s.destinationsWithoutCoordinates} |`);
  lines.push('');
  lines.push('## Verification policy');
  lines.push('');
  lines.push(report.policy.statement);
  lines.push('');
  lines.push(report.policy.accessPolicy);
  lines.push('');
  lines.push('Thresholds: `' + JSON.stringify(report.policy.thresholds) + '`');
  lines.push('');
  lines.push('## GPS gaps and flagged segments');
  lines.push('');
  if (report.gpsGaps.length === 0) {
    lines.push('None detected.');
  } else {
    lines.push('| From | To | Distance | dt | Speed | Issues |');
    lines.push('| --- | --- | --- | --- | --- | --- |');
    for (const gap of report.gpsGaps) {
      lines.push(
        `| ${gap.fromSample} | ${gap.toSample} | ${gap.distanceMeters} m | ${gap.dtSeconds ?? 'n/a'} s | ${gap.speedMps ?? 'n/a'} m/s | ${gap.issues.join(', ')} |`
      );
    }
  }
  lines.push('');
  lines.push('## Surveyed but unverified segments');
  lines.push('');
  if (report.unverifiedSegments.length === 0) {
    lines.push('None.');
  } else {
    lines.push('| Edge | From | To | Distance | Reasons |');
    lines.push('| --- | --- | --- | --- | --- |');
    for (const segment of report.unverifiedSegments) {
      lines.push(
        `| ${segment.edgeId} | ${segment.from} | ${segment.to} | ${segment.distanceMeters} m | ${segment.reasons.join(', ')} |`
      );
    }
  }
  lines.push('');
  lines.push('## Suspicious intersections (manual review)');
  lines.push('');
  if (report.suspiciousIntersections.length === 0) {
    lines.push('None.');
  } else {
    lines.push('| Node | Coordinate | Visit spread | Samples |');
    lines.push('| --- | --- | --- | --- |');
    for (const item of report.suspiciousIntersections) {
      lines.push(
        `| ${item.nodeId} | ${item.latitude}, ${item.longitude} | ${item.visitSpreadMeters} m | ${item.memberSamples.join(', ')} |`
      );
    }
  }
  lines.push('');
  lines.push('## Stationary stops (survey pauses)');
  lines.push('');
  if (report.stationaryStops.length === 0) {
    lines.push('None.');
  } else {
    lines.push('| Samples | Duration | Coordinate |');
    lines.push('| --- | --- | --- |');
    for (const stop of report.stationaryStops) {
      lines.push(
        `| gps_${String(stop.fromSample).padStart(4, '0')}-gps_${String(stop.toSample).padStart(4, '0')} | ${stop.durationSeconds} s | ${stop.latitude}, ${stop.longitude} |`
      );
    }
  }
  lines.push('');
  lines.push('## Destination access audit');
  lines.push('');
  lines.push('| Destination | Status | Distance to verified graph | Nearest unverified segment | Note |');
  lines.push('| --- | --- | --- | --- | --- |');
  for (const item of report.destinationAudit) {
    lines.push(
      `| ${item.locationName} | ${item.status} | ${item.nearestVerifiedGraphDistanceMeters} m | ${item.nearestUnverifiedSegmentDistanceMeters ?? 'n/a'} m | ${item.note} |`
    );
  }
  lines.push('');
  lines.push('## Missing connections and manual verification list');
  lines.push('');
  for (const item of report.missingConnections) {
    lines.push(
      `- **${item.locationName}** — ${item.status}${item.nearestVerifiedGraphDistanceMeters === null ? '' : ` (${item.nearestVerifiedGraphDistanceMeters} m from verified graph)`}: ${item.note}`
    );
  }
  lines.push('');
  lines.push('## Verified connected components');
  lines.push('');
  for (const component of report.verifiedComponents) {
    lines.push(`- ${component.nodeCount} nodes, ${component.edgeCount} edges`);
  }
  lines.push('');
  lines.push('## Survey limitations');
  lines.push('');
  for (const limitation of report.surveyLimitations) lines.push(`- ${limitation}`);
  lines.push('');
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// CLI entry point
// ---------------------------------------------------------------------------

export function runBuild({ writeFiles = true } = {}) {
  const sourceDirectory = dirname(fileURLToPath(import.meta.url));
  const dataDirectory = resolve(sourceDirectory, '..');
  const projectDirectory = resolve(dataDirectory, '../..');

  const trackXml = readFileSync(
    resolve(sourceDirectory, 'SOURCE_track_and_markers_original.gpx'),
    'utf8'
  );
  const markersXml = readFileSync(resolve(sourceDirectory, 'SOURCE_markers_original.gpx'), 'utf8');
  const locationsData = JSON.parse(
    readFileSync(resolve(dataDirectory, 'campusway_locations.json'), 'utf8')
  );

  const { graph, report } = buildPedestrianGraphData({
    trackXml,
    markersXml,
    locations: locationsData.locations,
  });

  if (writeFiles) {
    writeFileSync(
      resolve(dataDirectory, 'campusway_pedestrian_graph.json'),
      `${JSON.stringify(graph, null, 2)}\n`
    );
    writeFileSync(
      resolve(dataDirectory, 'campusway_verification_report.json'),
      `${JSON.stringify(report, null, 2)}\n`
    );
    const docsDirectory = resolve(projectDirectory, 'docs');
    mkdirSync(docsDirectory, { recursive: true });
    writeFileSync(
      resolve(docsDirectory, 'campusway-graph-verification-report.md'),
      renderMarkdownReport(report)
    );
  }

  return { graph, report };
}

const isMainModule =
  process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));

if (isMainModule) {
  const { graph, report } = runBuild();
  console.log(
    JSON.stringify(
      {
        nodes: graph.stats.graphNodes,
        edges: graph.stats.graphEdges,
        verifiedEdges: graph.stats.verifiedEdges,
        unverifiedEdges: graph.stats.unverifiedEdges,
        junctions: graph.stats.junctions,
        suspiciousIntersections: graph.stats.suspiciousIntersections,
        verifiedComponents: graph.stats.verifiedComponents,
        destinationsConnected: graph.stats.destinationsConnected,
        destinationsRequiringVerification: graph.stats.destinationsRequiringVerification,
        destinationsDisconnected: graph.stats.destinationsDisconnected,
        missingConnections: report.missingConnections.length,
      },
      null,
      2
    )
  );
}
