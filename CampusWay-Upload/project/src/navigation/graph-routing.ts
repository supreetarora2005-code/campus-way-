import {
  getAccessPoint,
  isRouteableAccessPoint,
  PEDESTRIAN_GRAPH,
  type PedestrianAccessPoint,
  type PedestrianGraph,
  type PedestrianGraphEdge,
} from '@/data/pedestrian-graph';
import { haversineMeters } from './geo';
import type { Coordinate } from './types';

export type GraphRoutingAlgorithm = 'dijkstra' | 'astar';

export interface GraphPath {
  nodeIds: string[];
  edgeIds: string[];
  distanceMeters: number;
}

export interface GraphRouteSegment {
  edgeId: string;
  fromNodeId: string;
  toNodeId: string;
  distanceMeters: number;
  positions: Coordinate[];
  kind: 'walkway' | 'access';
  name: string | null;
}

export interface GraphRouteData {
  nodeIds: string[];
  edgeIds: string[];
  positions: Coordinate[];
  distanceMeters: number;
  segments: GraphRouteSegment[];
}

export type GraphPlanStatus =
  | 'routed'
  | 'same_access_point'
  | 'no_verified_edges'
  | 'origin_not_connected'
  | 'destination_not_connected'
  | 'endpoints_disconnected';

export interface GraphPlan {
  status: GraphPlanStatus;
  route: GraphRouteData | null;
  detail: {
    originAccess?: PedestrianAccessPoint;
    destinationAccess?: PedestrianAccessPoint;
    startNodeId?: string;
    endNodeId?: string;
    originSnapMeters?: number;
    destinationSnapMeters?: number;
  };
}

export interface GraphPlanInput {
  origin: Coordinate;
  destination: Coordinate;
  originLocationId?: string;
  destinationLocationId?: string;
  destinationName?: string;
  originName?: string;
}

export const ORIGIN_SNAP_MAX_METERS = 35;

interface AdjacencyEntry {
  edge: PedestrianGraphEdge;
  neighborId: string;
}

function buildAdjacency(graph: PedestrianGraph): Map<string, AdjacencyEntry[]> {
  const adjacency = new Map<string, AdjacencyEntry[]>();
  for (const edge of graph.edges) {
    if (!edge.routingEligible || edge.status !== 'verified_pedestrian_edge') continue;
    if (!adjacency.has(edge.from)) adjacency.set(edge.from, []);
    if (!adjacency.has(edge.to)) adjacency.set(edge.to, []);
    adjacency.get(edge.from)!.push({ edge, neighborId: edge.to });
    adjacency.get(edge.to)!.push({ edge, neighborId: edge.from });
  }
  return adjacency;
}

class MinHeap {
  private readonly items: Array<{ id: string; priority: number }> = [];

  get size(): number {
    return this.items.length;
  }

  push(id: string, priority: number): void {
    this.items.push({ id, priority });
    let index = this.items.length - 1;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (this.items[parent].priority <= this.items[index].priority) break;
      [this.items[parent], this.items[index]] = [this.items[index], this.items[parent]];
      index = parent;
    }
  }

  pop(): { id: string; priority: number } | undefined {
    if (this.items.length === 0) return undefined;
    const top = this.items[0];
    const last = this.items.pop()!;
    if (this.items.length > 0) {
      this.items[0] = last;
      let index = 0;
      for (;;) {
        const left = index * 2 + 1;
        const right = left + 1;
        let smallest = index;
        if (left < this.items.length && this.items[left].priority < this.items[smallest].priority) {
          smallest = left;
        }
        if (right < this.items.length && this.items[right].priority < this.items[smallest].priority) {
          smallest = right;
        }
        if (smallest === index) break;
        [this.items[smallest], this.items[index]] = [this.items[index], this.items[smallest]];
        index = smallest;
      }
    }
    return top;
  }
}

function nodeCoordinate(graph: PedestrianGraph, nodeId: string): Coordinate {
  const node = graph.nodes.find((candidate) => candidate.id === nodeId);
  if (!node) throw new Error(`Unknown pedestrian graph node: ${nodeId}`);
  return [node.latitude, node.longitude];
}

/**
 * Shared shortest-path search. Dijkstra uses a zero heuristic; A* uses the
 * great-circle distance to the goal, which never overestimates edge lengths.
 */
function searchShortestPath(
  graph: PedestrianGraph,
  startNodeId: string,
  goalNodeId: string,
  algorithm: GraphRoutingAlgorithm
): GraphPath | null {
  if (startNodeId === goalNodeId) {
    return { nodeIds: [startNodeId], edgeIds: [], distanceMeters: 0 };
  }
  const adjacency = buildAdjacency(graph);
  if (!adjacency.has(startNodeId) || !adjacency.has(goalNodeId)) return null;

  const goalCoordinate = nodeCoordinate(graph, goalNodeId);
  const heuristic = (nodeId: string): number =>
    algorithm === 'astar'
      ? haversineMeters(nodeCoordinate(graph, nodeId), goalCoordinate)
      : 0;

  const bestCost = new Map<string, number>([[startNodeId, 0]]);
  const previous = new Map<string, { nodeId: string; edge: PedestrianGraphEdge }>();
  const settled = new Set<string>();
  const open = new MinHeap();
  open.push(startNodeId, heuristic(startNodeId));

  while (open.size > 0) {
    const current = open.pop()!;
    if (settled.has(current.id)) continue;
    settled.add(current.id);
    if (current.id === goalNodeId) break;

    const currentCost = bestCost.get(current.id)!;
    for (const { edge, neighborId } of adjacency.get(current.id) ?? []) {
      if (settled.has(neighborId)) continue;
      const candidateCost = currentCost + edge.distanceMeters;
      const knownCost = bestCost.get(neighborId);
      if (knownCost === undefined || candidateCost < knownCost) {
        bestCost.set(neighborId, candidateCost);
        previous.set(neighborId, { nodeId: current.id, edge });
        open.push(neighborId, candidateCost + heuristic(neighborId));
      }
    }
  }

  if (!previous.has(goalNodeId)) return null;

  const steps: Array<{ nodeId: string; edge: PedestrianGraphEdge }> = [];
  let cursor = goalNodeId;
  while (cursor !== startNodeId) {
    const step = previous.get(cursor);
    if (!step) return null;
    steps.unshift({ nodeId: cursor, edge: step.edge });
    cursor = step.nodeId;
  }
  const nodeIds = [startNodeId, ...steps.map((step) => step.nodeId)];
  return {
    nodeIds,
    edgeIds: steps.map((step) => step.edge.id),
    distanceMeters: bestCost.get(goalNodeId)!,
  };
}

export function dijkstraShortestPath(
  startNodeId: string,
  goalNodeId: string,
  graph: PedestrianGraph = PEDESTRIAN_GRAPH
): GraphPath | null {
  return searchShortestPath(graph, startNodeId, goalNodeId, 'dijkstra');
}

export function aStarShortestPath(
  startNodeId: string,
  goalNodeId: string,
  graph: PedestrianGraph = PEDESTRIAN_GRAPH
): GraphPath | null {
  return searchShortestPath(graph, startNodeId, goalNodeId, 'astar');
}

function orientedGeometry(edge: PedestrianGraphEdge, fromNodeId: string): Coordinate[] {
  if (edge.from === fromNodeId) return edge.geometry;
  return [...edge.geometry].reverse();
}

function appendCoordinates(target: Coordinate[], next: Coordinate[]): void {
  for (const point of next) {
    const last = target[target.length - 1];
    if (!last || last[0] !== point[0] || last[1] !== point[1]) target.push(point);
  }
}

function polylineLength(positions: Coordinate[]): number {
  let total = 0;
  for (let index = 0; index < positions.length - 1; index += 1) {
    total += haversineMeters(positions[index], positions[index + 1]);
  }
  return total;
}

function anchoredGeometry(
  geometry: Coordinate[],
  fromCoordinate: Coordinate,
  toCoordinate: Coordinate
): Coordinate[] {
  const anchored = [...geometry];
  if (anchored.length === 0) return [fromCoordinate, toCoordinate];
  const first = anchored[0];
  if (haversineMeters(first, fromCoordinate) <= 0.05) anchored[0] = fromCoordinate;
  else anchored.unshift(fromCoordinate);
  const lastIndex = anchored.length - 1;
  const last = anchored[lastIndex];
  if (haversineMeters(last, toCoordinate) <= 0.05) anchored[lastIndex] = toCoordinate;
  else anchored.push(toCoordinate);
  return anchored;
}

export function assembleGraphRoute(path: GraphPath, graph: PedestrianGraph = PEDESTRIAN_GRAPH): GraphRouteData {
  const edgeById = new Map(graph.edges.map((edge) => [edge.id, edge]));
  const nodeById = new Map(graph.nodes.map((node) => [node.id, node]));
  const segments: GraphRouteSegment[] = [];
  const positions: Coordinate[] = [];
  let totalDistance = 0;

  for (let index = 0; index < path.edgeIds.length; index += 1) {
    const edge = edgeById.get(path.edgeIds[index]);
    if (!edge) throw new Error(`Unknown pedestrian graph edge: ${path.edgeIds[index]}`);
    const fromNodeId = path.nodeIds[index];
    const toNodeId = path.nodeIds[index + 1];
    const fromNode = nodeById.get(fromNodeId);
    const toNode = nodeById.get(toNodeId);
    if (!fromNode || !toNode) throw new Error(`Unknown pedestrian graph node: ${toNodeId}`);
    const fromCoordinate: Coordinate = [fromNode.latitude, fromNode.longitude];
    const toCoordinate: Coordinate = [toNode.latitude, toNode.longitude];
    // Snapped trace vertices can sit a few metres from a node centroid. Anchor
    // each edge polyline to the node coordinates so consecutive edges always
    // form one continuous walkable line.
    const geometry = anchoredGeometry(orientedGeometry(edge, fromNodeId), fromCoordinate, toCoordinate);
    const distanceMeters = Math.round(polylineLength(geometry) * 10) / 10;
    totalDistance += distanceMeters;
    segments.push({
      edgeId: edge.id,
      fromNodeId,
      toNodeId,
      distanceMeters,
      positions: geometry,
      kind: 'walkway',
      name: null,
    });
    appendCoordinates(positions, geometry);
  }

  return {
    nodeIds: [...path.nodeIds],
    edgeIds: [...path.edgeIds],
    positions,
    distanceMeters: Math.round(totalDistance * 10) / 10,
    segments,
  };
}

export function getNearestVerifiedNode(
  coordinate: Coordinate,
  maxMeters: number,
  graph: PedestrianGraph = PEDESTRIAN_GRAPH
): { nodeId: string; distanceMeters: number; coordinate: Coordinate } | null {
  const verifiedNodeIds = new Set<string>();
  for (const edge of graph.edges) {
    if (!edge.routingEligible) continue;
    verifiedNodeIds.add(edge.from);
    verifiedNodeIds.add(edge.to);
  }
  let best: { nodeId: string; distanceMeters: number; coordinate: Coordinate } | null = null;
  for (const node of graph.nodes) {
    if (!verifiedNodeIds.has(node.id)) continue;
    const nodeCoordinate_: Coordinate = [node.latitude, node.longitude];
    const distanceMeters = haversineMeters(coordinate, nodeCoordinate_);
    if (distanceMeters <= maxMeters && (!best || distanceMeters < best.distanceMeters)) {
      best = { nodeId: node.id, distanceMeters, coordinate: nodeCoordinate_ };
    }
  }
  return best;
}

export function getNearestVerifiedNodeToLocation(
  locationId: string,
  maxMeters: number,
  graph: PedestrianGraph = PEDESTRIAN_GRAPH
): { nodeId: string; distanceMeters: number; coordinate: Coordinate } | null {
  const access = getAccessPoint(locationId);
  if (!access) return null;
  return getNearestVerifiedNode(access.markerCoordinate, maxMeters, graph);
}

function connectorSegment(
  edgeId: string,
  fromNodeId: string,
  toNodeId: string,
  positions: Coordinate[],
  kind: 'access'
): GraphRouteSegment | null {
  const cleaned: Coordinate[] = [];
  appendCoordinates(cleaned, positions);
  if (cleaned.length < 2) return null;
  const unique = cleaned.filter(
    (point, index) => index === 0 || point[0] !== cleaned[index - 1][0] || point[1] !== cleaned[index - 1][1]
  );
  if (unique.length < 2) return null;
  let distanceMeters = 0;
  for (let i = 0; i < unique.length - 1; i += 1) {
    distanceMeters += haversineMeters(unique[i], unique[i + 1]);
  }
  return {
    edgeId,
    fromNodeId,
    toNodeId,
    distanceMeters: Math.round(distanceMeters * 10) / 10,
    positions: unique,
    kind,
    name: null,
  };
}

interface ResolvedEndpoint {
  nodeId: string;
  connector: Coordinate[] | null;
  access?: PedestrianAccessPoint;
}

function resolveLocationEndpoint(
  locationId: string,
  connectorFirst: boolean,
  graph: PedestrianGraph
): { ok: true; endpoint: ResolvedEndpoint } | { ok: false; access?: PedestrianAccessPoint } {
  const access = getAccessPoint(locationId);
  if (!access) return { ok: false };
  if (!isRouteableAccessPoint(access)) return { ok: false, access };
  const node = graph.nodes.find((candidate) => candidate.id === access.graphNodeId);
  if (!node) return { ok: false, access };
  const link = access.accessLinkGeometry ?? [
    [node.latitude, node.longitude],
    access.markerCoordinate,
  ];
  const connector = connectorFirst ? [...link].reverse() : [...link];
  return {
    ok: true,
    endpoint: { nodeId: access.graphNodeId, connector, access },
  };
}

/**
 * Plans a route over verified CampusWay pedestrian edges.
 *
 * Origin/destination resolution:
 *  - when a survey location id is supplied its surveyed access point is used;
 *  - a live GPS origin is snapped to the nearest verified node within
 *    ORIGIN_SNAP_MAX_METERS;
 *  - anything that cannot be connected reliably is reported, never guessed.
 */
export function planGraphRoute(
  input: GraphPlanInput,
  graph: PedestrianGraph = PEDESTRIAN_GRAPH,
  algorithm: GraphRoutingAlgorithm = 'astar'
): GraphPlan {
  const hasVerifiedEdges = graph.edges.some(
    (edge) => edge.routingEligible && edge.status === 'verified_pedestrian_edge'
  );
  if (!hasVerifiedEdges) return { status: 'no_verified_edges', route: null, detail: {} };

  const detail: GraphPlan['detail'] = {};

  // Resolve both endpoints before reporting an error so diagnostics always
  // describe what was available on each side.
  let originEndpoint: ResolvedEndpoint | null = null;
  let originStatus: 'origin_not_connected' | null = null;
  let originSnapMeters = 0;
  if (input.originLocationId) {
    const resolved = resolveLocationEndpoint(input.originLocationId, true, graph);
    if (resolved.ok) {
      originEndpoint = resolved.endpoint;
      detail.originAccess = resolved.endpoint.access;
    } else {
      detail.originAccess = resolved.access;
      originStatus = 'origin_not_connected';
    }
  } else {
    const nearest = getNearestVerifiedNode(input.origin, ORIGIN_SNAP_MAX_METERS, graph);
    if (nearest) {
      originSnapMeters = nearest.distanceMeters;
      originEndpoint = { nodeId: nearest.nodeId, connector: [input.origin, nearest.coordinate] };
    } else {
      originStatus = 'origin_not_connected';
    }
  }

  let destinationEndpoint: ResolvedEndpoint | null = null;
  let destinationStatus: 'destination_not_connected' | null = null;
  let destinationSnapMeters = 0;
  if (input.destinationLocationId) {
    const resolved = resolveLocationEndpoint(input.destinationLocationId, false, graph);
    if (resolved.ok) {
      destinationEndpoint = resolved.endpoint;
      detail.destinationAccess = resolved.endpoint.access;
    } else {
      detail.destinationAccess = resolved.access;
      destinationStatus = 'destination_not_connected';
    }
  } else {
    const nearest = getNearestVerifiedNode(input.destination, ORIGIN_SNAP_MAX_METERS, graph);
    if (nearest) {
      destinationSnapMeters = nearest.distanceMeters;
      destinationEndpoint = { nodeId: nearest.nodeId, connector: [nearest.coordinate, input.destination] };
    } else {
      destinationStatus = 'destination_not_connected';
    }
  }

  detail.originSnapMeters = originSnapMeters;
  detail.destinationSnapMeters = destinationSnapMeters;

  if (originStatus || !originEndpoint) {
    return { status: originStatus ?? 'origin_not_connected', route: null, detail };
  }
  if (destinationStatus || !destinationEndpoint) {
    return {
      status: destinationStatus ?? 'destination_not_connected',
      route: null,
      detail,
    };
  }

  const path = searchShortestPath(
    graph,
    originEndpoint.nodeId,
    destinationEndpoint.nodeId,
    algorithm
  );
  if (!path) {
    return {
      status: 'endpoints_disconnected',
      route: null,
      detail: { ...detail, startNodeId: originEndpoint.nodeId, endNodeId: destinationEndpoint.nodeId },
    };
  }

  const route = assembleGraphRoute(path, graph);
  const segments: GraphRouteSegment[] = [];
  const positions: Coordinate[] = [];

  const originConnector = connectorSegment(
    'access-origin',
    'origin',
    originEndpoint.nodeId,
    originEndpoint.connector ?? [],
    'access'
  );
  if (originConnector) {
    originConnector.name = 'Access path to the verified walkway';
    segments.push(originConnector);
    appendCoordinates(positions, originConnector.positions);
  }
  for (const segment of route.segments) {
    segments.push(segment);
    appendCoordinates(positions, segment.positions);
  }
  const destinationConnector = connectorSegment(
    'access-destination',
    destinationEndpoint.nodeId,
    'destination',
    destinationEndpoint.connector ?? [],
    'access'
  );
  if (destinationConnector) {
    destinationConnector.name = 'Access path to the destination';
    segments.push(destinationConnector);
    appendCoordinates(positions, destinationConnector.positions);
  }

  const distanceMeters = segments.reduce((sum, segment) => sum + segment.distanceMeters, 0);
  const nodeIds = [originEndpoint.nodeId, ...route.nodeIds.slice(1)];
  if (destinationConnector) nodeIds.push('destination');

  return {
    status: route.edgeIds.length === 0 ? 'same_access_point' : 'routed',
    route: {
      nodeIds,
      edgeIds: route.edgeIds,
      positions,
      distanceMeters: Math.round(distanceMeters * 10) / 10,
      segments,
    },
    detail: {
      ...detail,
      startNodeId: originEndpoint.nodeId,
      endNodeId: destinationEndpoint.nodeId,
    },
  };
}
