import graphJson from './campusway_pedestrian_graph.json';
import reportJson from './campusway_verification_report.json';

export type GraphCoordinate = [number, number];

export type PedestrianEdgeStatus = 'verified_pedestrian_edge' | 'surveyed_unverified_segment';

export type AccessPointStatus =
  | 'surveyed_access_point'
  | 'provisional_access_point'
  | 'unverified_access_point';

export interface PedestrianGraphNode {
  id: string;
  latitude: number;
  longitude: number;
  kind: 'junction' | 'path_point' | 'endpoint';
  degree: number;
  verifiedDegree: number;
  origin: 'trace_vertex' | 'trace_split' | 'access_split';
  memberSamples: number[];
  visitSpreadMeters: number;
  verificationStatus: 'connected_to_verified_edges' | 'no_verified_edge_connection';
  componentIndex: number;
}

export interface PedestrianTraversal {
  fromSample: number;
  toSample: number;
  status: PedestrianEdgeStatus;
  issues: string[];
}

export interface PedestrianGraphEdge {
  id: string;
  from: string;
  to: string;
  distanceMeters: number;
  status: PedestrianEdgeStatus;
  routingEligible: boolean;
  geometry: GraphCoordinate[];
  origin: 'trace_chain' | 'trace_split';
  componentIndex: number | null;
  verification: {
    basis: string;
    traversals: PedestrianTraversal[];
    reasons: string[];
  };
}

export interface PedestrianAccessPoint {
  locationId: string;
  locationName: string;
  markerCoordinate: GraphCoordinate;
  nearestVerifiedGraphDistanceMeters: number;
  nearestVerifiedGraphPoint: GraphCoordinate;
  nearestUnverifiedSegmentDistanceMeters: number | null;
  graphNodeId: string | null;
  accessLinkGeometry: GraphCoordinate[] | null;
  status: AccessPointStatus;
  routingEligible: boolean;
  note: string;
}

export interface PedestrianGraph {
  schemaVersion: number;
  coordinateReferenceSystem: string;
  generatedFrom: string;
  verificationPolicy: Record<string, unknown>;
  nodes: PedestrianGraphNode[];
  edges: PedestrianGraphEdge[];
  accessPoints: PedestrianAccessPoint[];
  stats: Record<string, number>;
}

export interface PedestrianVerificationReport {
  schemaVersion: number;
  title: string;
  generatedFrom: string;
  policy: Record<string, unknown>;
  stats: Record<string, number>;
  gpsGaps: Array<{
    fromSample: string;
    toSample: string;
    distanceMeters: number;
    dtSeconds: number | null;
    speedMps: number | null;
    issues: string[];
  }>;
  stationaryStops: Array<{
    fromSample: number;
    toSample: number;
    sampleCount: number;
    durationSeconds: number;
    latitude: number;
    longitude: number;
  }>;
  unverifiedSegments: Array<{
    edgeId: string;
    from: string;
    to: string;
    distanceMeters: number;
    reasons: string[];
    traversals: PedestrianTraversal[];
  }>;
  suspiciousIntersections: Array<{
    nodeId: string;
    latitude: number;
    longitude: number;
    visitSpreadMeters: number;
    memberSamples: number[];
    note: string;
  }>;
  verifiedComponents: Array<{ nodeCount: number; edgeCount: number; nodeIds: string[] }>;
  disconnectedComponents: Array<{
    nodeCount: number;
    edgeCount: number;
    nodeIds: string[];
    isIsolatedNode: boolean;
  }>;
  missingConnections: Array<{
    locationId: string;
    locationName: string;
    markerCoordinate: GraphCoordinate | null;
    status: string;
    nearestVerifiedGraphDistanceMeters: number | null;
    nearestUnverifiedSegmentDistanceMeters: number | null;
    note: string;
  }>;
  destinationAudit: Array<Record<string, unknown>>;
  surveyLimitations: string[];
}

export const PEDESTRIAN_GRAPH = graphJson as unknown as PedestrianGraph;
export const PEDESTRIAN_GRAPH_REPORT = reportJson as unknown as PedestrianVerificationReport;

const nodeById = new Map(PEDESTRIAN_GRAPH.nodes.map((node) => [node.id, node]));
const edgeById = new Map(PEDESTRIAN_GRAPH.edges.map((edge) => [edge.id, edge]));
const accessByLocationId = new Map(
  PEDESTRIAN_GRAPH.accessPoints.map((access) => [access.locationId, access])
);

export const VERIFIED_PEDESTRIAN_EDGES = PEDESTRIAN_GRAPH.edges.filter(
  (edge) => edge.routingEligible && edge.status === 'verified_pedestrian_edge'
);

export function getPedestrianNode(nodeId: string | null | undefined): PedestrianGraphNode | undefined {
  return nodeId ? nodeById.get(nodeId) : undefined;
}

export function getPedestrianEdge(edgeId: string | null | undefined): PedestrianGraphEdge | undefined {
  return edgeId ? edgeById.get(edgeId) : undefined;
}

export function getAccessPoint(locationId: string | null | undefined): PedestrianAccessPoint | undefined {
  if (!locationId) return undefined;
  return accessByLocationId.get(locationId.replace(/^location:/, ''));
}

export function isRouteableAccessPoint(access: PedestrianAccessPoint | undefined): access is PedestrianAccessPoint & {
  graphNodeId: string;
} {
  return Boolean(
    access &&
      access.routingEligible &&
      access.status === 'surveyed_access_point' &&
      access.graphNodeId &&
      nodeById.has(access.graphNodeId)
  );
}
