import { CAMPUSWAY_GRAPH, type VerifiedPedestrianEdge } from './campusway-navigation';

export interface CampusRouteSegment {
  edgeId: string;
  fromNodeId: string;
  toNodeId: string;
  distanceMeters: number;
  positions: [number, number][];
}

export interface CalculatedCampusRoute {
  nodeIds: string[];
  positions: [number, number][];
  distanceMeters: number;
  segments: CampusRouteSegment[];
}

interface QueueEntry {
  nodeId: string;
  distance: number;
}

interface PathStep {
  nodeId: string;
  edge: VerifiedPedestrianEdge;
}

function shortestVerifiedRoute(
  startId: string,
  destinationId: string,
  excludedEdgeIds: Set<string>
): CalculatedCampusRoute | null {
  if (startId === destinationId) return null;

  const eligibleEdges = CAMPUSWAY_GRAPH.verifiedPedestrianEdges.filter(
    (edge) =>
      edge.routingEligible &&
      edge.status === 'verified_pedestrian_edge' &&
      !excludedEdgeIds.has(edge.id)
  );
  if (eligibleEdges.length === 0) return null;

  const adjacency = new Map<string, Array<{ nodeId: string; edge: VerifiedPedestrianEdge }>>();
  for (const edge of eligibleEdges) {
    adjacency.set(edge.from, [...(adjacency.get(edge.from) ?? []), { nodeId: edge.to, edge }]);
    adjacency.set(edge.to, [...(adjacency.get(edge.to) ?? []), { nodeId: edge.from, edge }]);
  }

  const distances = new Map<string, number>([[startId, 0]]);
  const previous = new Map<string, PathStep>();
  const queue: QueueEntry[] = [{ nodeId: startId, distance: 0 }];
  const visited = new Set<string>();

  while (queue.length > 0) {
    queue.sort((left, right) => left.distance - right.distance);
    const current = queue.shift()!;
    if (visited.has(current.nodeId)) continue;
    visited.add(current.nodeId);
    if (current.nodeId === destinationId) break;

    for (const neighbor of adjacency.get(current.nodeId) ?? []) {
      if (visited.has(neighbor.nodeId)) continue;
      const distance = current.distance + neighbor.edge.distanceMeters;
      if (distance < (distances.get(neighbor.nodeId) ?? Infinity)) {
        distances.set(neighbor.nodeId, distance);
        previous.set(neighbor.nodeId, { nodeId: current.nodeId, edge: neighbor.edge });
        queue.push({ nodeId: neighbor.nodeId, distance });
      }
    }
  }

  if (!distances.has(destinationId)) return null;

  const pathSteps: Array<{ fromNodeId: string; toNodeId: string; edge: VerifiedPedestrianEdge }> = [];
  let cursor = destinationId;
  while (cursor !== startId) {
    const step = previous.get(cursor);
    if (!step) return null;
    pathSteps.unshift({
      fromNodeId: step.nodeId,
      toNodeId: cursor,
      edge: step.edge,
    });
    cursor = step.nodeId;
  }

  const nodeIds = [startId, ...pathSteps.map((step) => step.toNodeId)];
  const positions: [number, number][] = [];
  const segments: CampusRouteSegment[] = [];

  for (const step of pathSteps) {
    const geometry =
      step.edge.from === step.fromNodeId && step.edge.to === step.toNodeId
        ? step.edge.geometry
        : [...step.edge.geometry].reverse();
    for (const point of geometry) {
      const last = positions[positions.length - 1];
      if (!last || last[0] !== point[0] || last[1] !== point[1]) positions.push(point);
    }
    segments.push({
      edgeId: step.edge.id,
      fromNodeId: step.fromNodeId,
      toNodeId: step.toNodeId,
      distanceMeters: step.edge.distanceMeters,
      positions: geometry,
    });
  }

  return {
    nodeIds,
    positions,
    distanceMeters: distances.get(destinationId)!,
    segments,
  };
}

export function findCampusRoutes(startId: string, destinationId: string, limit = 3): CalculatedCampusRoute[] {
  if (limit < 1) return [];
  const first = shortestVerifiedRoute(startId, destinationId, new Set());
  if (!first) return [];

  const routes = [first];
  const candidates = new Map<string, CalculatedCampusRoute>();
  while (routes.length < limit) {
    const previousRoute = routes[routes.length - 1];
    for (const edge of CAMPUSWAY_GRAPH.verifiedPedestrianEdges) {
      if (!edge.routingEligible || edge.status !== 'verified_pedestrian_edge') continue;
      if (!previousRoute.nodeIds.includes(edge.from) || !previousRoute.nodeIds.includes(edge.to)) continue;
      const alternative = shortestVerifiedRoute(startId, destinationId, new Set([edge.id]));
      if (alternative) candidates.set(alternative.nodeIds.join('>'), alternative);
    }
    for (const route of routes) candidates.delete(route.nodeIds.join('>'));
    const next = [...candidates.values()].sort(
      (left, right) => left.distanceMeters - right.distanceMeters
    )[0];
    if (!next) break;
    routes.push(next);
    candidates.delete(next.nodeIds.join('>'));
  }
  return routes;
}
