import { describe, expect, it } from 'vitest';
import {
  getAccessPoint,
  isRouteableAccessPoint,
  PEDESTRIAN_GRAPH,
  type PedestrianGraph,
  type PedestrianGraphEdge,
  type PedestrianGraphNode,
} from '@/data/pedestrian-graph';
import {
  aStarShortestPath,
  assembleGraphRoute,
  dijkstraShortestPath,
  getNearestVerifiedNode,
  planGraphRoute,
} from './graph-routing';
import { haversineMeters } from './geo';

function connectedDestinationIds() {
  return PEDESTRIAN_GRAPH.accessPoints
    .filter((access) => isRouteableAccessPoint(access))
    .map((access) => access.locationId);
}

function makeNode(id: string, latitude: number, longitude: number): PedestrianGraphNode {
  return {
    id,
    latitude,
    longitude,
    kind: 'path_point',
    degree: 2,
    verifiedDegree: 2,
    origin: 'trace_vertex',
    memberSamples: [],
    visitSpreadMeters: 0,
    verificationStatus: 'connected_to_verified_edges',
    componentIndex: 0,
  };
}

function makeEdge(
  id: string,
  from: string,
  to: string,
  distanceMeters: number,
  routingEligible = true
): PedestrianGraphEdge {
  return {
    id,
    from,
    to,
    distanceMeters,
    status: routingEligible ? 'verified_pedestrian_edge' : 'surveyed_unverified_segment',
    routingEligible,
    geometry: [],
    origin: 'trace_chain',
    componentIndex: routingEligible ? 0 : null,
    verification: {
      basis: 'test',
      traversals: [],
      reasons: routingEligible ? [] : ['test'],
    },
  };
}

function makeGraph(nodes: PedestrianGraphNode[], edges: PedestrianGraphEdge[]): PedestrianGraph {
  return {
    schemaVersion: 2,
    coordinateReferenceSystem: 'WGS84',
    generatedFrom: 'test',
    verificationPolicy: {},
    nodes,
    edges,
    accessPoints: [],
    stats: {},
  };
}

describe('Dijkstra and A* on the verified RNSIT graph', () => {
  const destinations = connectedDestinationIds();

  it('has connected destinations to route between', () => {
    expect(destinations.length).toBe(16);
  });

  it('Dijkstra and A* agree on shortest distances for every connected destination pair', () => {
    for (let i = 0; i < destinations.length; i += 1) {
      for (let j = i + 1; j < destinations.length; j += 1) {
        const start = getAccessPoint(destinations[i])!.graphNodeId!;
        const goal = getAccessPoint(destinations[j])!.graphNodeId!;
        if (start === goal) continue;
        const dijkstra = dijkstraShortestPath(start, goal);
        const astar = aStarShortestPath(start, goal);
        expect(dijkstra).not.toBeNull();
        expect(astar).not.toBeNull();
        expect(astar!.distanceMeters).toBeCloseTo(dijkstra!.distanceMeters, 6);
        expect(dijkstra!.distanceMeters).toBeGreaterThan(0);
        expect(astar!.nodeIds[0]).toBe(start);
        expect(astar!.nodeIds[astar!.nodeIds.length - 1]).toBe(goal);
      }
    }
  });

  it('only ever uses routing-eligible verified edges', () => {
    const eligible = new Map(PEDESTRIAN_GRAPH.edges.map((edge) => [edge.id, edge.routingEligible]));
    const [from, to] = destinations;
    const path = dijkstraShortestPath(
      getAccessPoint(from)!.graphNodeId!,
      getAccessPoint(to)!.graphNodeId!
    )!;
    expect(path.edgeIds.length).toBeGreaterThan(0);
    for (const edgeId of path.edgeIds) {
      expect(eligible.get(edgeId)).toBe(true);
    }
  });

  it('returns a zero-length path for identical endpoints and null for unknown nodes', () => {
    const nodeId = getAccessPoint(destinations[0])!.graphNodeId!;
    expect(dijkstraShortestPath(nodeId, nodeId)).toEqual({
      nodeIds: [nodeId],
      edgeIds: [],
      distanceMeters: 0,
    });
    expect(dijkstraShortestPath(nodeId, 'node_does_not_exist')).toBeNull();
    expect(aStarShortestPath('node_does_not_exist', nodeId)).toBeNull();
  });

  it('assembles oriented geometry whose length matches the path distance', () => {
    const start = getAccessPoint(destinations[0])!.graphNodeId!;
    const goal = getAccessPoint(destinations[1])!.graphNodeId!;
    const path = aStarShortestPath(start, goal)!;
    const route = assembleGraphRoute(path);
    expect(route.segments.length).toBe(path.edgeIds.length);
    const startNode = PEDESTRIAN_GRAPH.nodes.find((node) => node.id === start)!;
    const goalNode = PEDESTRIAN_GRAPH.nodes.find((node) => node.id === goal)!;
    expect(route.positions[0]).toEqual([startNode.latitude, startNode.longitude]);
    expect(route.positions[route.positions.length - 1]).toEqual([
      goalNode.latitude,
      goalNode.longitude,
    ]);
    let geometryTotal = 0;
    for (const segment of route.segments) {
      for (let i = 0; i < segment.positions.length - 1; i += 1) {
        geometryTotal += haversineMeters(segment.positions[i], segment.positions[i + 1]);
      }
    }
    expect(Math.abs(route.distanceMeters - geometryTotal)).toBeLessThan(0.5);
    // The geometry-based route length stays close to the Dijkstra weight sum.
    expect(Math.abs(route.distanceMeters - path.distanceMeters)).toBeLessThan(
      Math.max(15, path.distanceMeters * 0.08)
    );
  });
});

describe('synthetic graph routing (multiple paths, disconnected components, unverified edges)', () => {
  const nodes = [
    makeNode('a', 12.9, 77.5),
    makeNode('b', 12.9, 77.5005),
    makeNode('c', 12.9, 77.501),
    makeNode('d', 12.9005, 77.5005),
    makeNode('island', 12.95, 77.55),
  ];
  const edges = [
    makeEdge('ab', 'a', 'b', 50),
    makeEdge('bc', 'b', 'c', 50),
    makeEdge('ac-direct', 'a', 'c', 130),
    makeEdge('bd-short', 'b', 'd', 10),
    makeEdge('cd', 'c', 'd', 200),
    makeEdge('island-edge', 'island', 'island', 1, false),
  ];
  const graph = makeGraph(nodes, edges);

  it('selects the cheapest route and keeps alternatives available', () => {
    const path = dijkstraShortestPath('a', 'c', graph)!;
    expect(path.edgeIds).toEqual(['ab', 'bc']);
    expect(path.distanceMeters).toBe(100);
    const astar = aStarShortestPath('a', 'c', graph)!;
    expect(astar.distanceMeters).toBe(100);
    expect(astar.edgeIds).toEqual(path.edgeIds);
  });

  it('never traverses an edge that is not routing eligible', () => {
    const g = makeGraph(nodes.slice(0, 3), [
      makeEdge('ab', 'a', 'b', 50),
      makeEdge('bc', 'b', 'c', 50, false),
    ]);
    expect(dijkstraShortestPath('a', 'c', g)).toBeNull();
    expect(aStarShortestPath('a', 'c', g)).toBeNull();
  });

  it('returns null between disconnected components', () => {
    expect(dijkstraShortestPath('a', 'island', graph)).toBeNull();
  });

  it('reports endpoints_disconnected when the graph cannot connect the endpoints', () => {
    const g = makeGraph(
      [
        { ...makeNode('n1', 12.9, 77.5), verifiedDegree: 1 },
        { ...makeNode('n2', 12.9001, 77.5), verifiedDegree: 1 },
        { ...makeNode('n3', 12.901, 77.5), verifiedDegree: 1 },
        { ...makeNode('n4', 12.9011, 77.5), verifiedDegree: 1 },
      ],
      [makeEdge('e1', 'n1', 'n2', 20), makeEdge('e2', 'n3', 'n4', 20)]
    );
    const plan = planGraphRoute(
      { origin: [12.9, 77.5], destination: [12.9001, 77.5] },
      g
    );
    expect(plan.status).toBe('routed');
    const disconnected = planGraphRoute(
      { origin: [12.9, 77.5], destination: [12.9011, 77.5] },
      g
    );
    expect(disconnected.status).toBe('endpoints_disconnected');
    expect(disconnected.route).toBeNull();
  });

  it('reports no_verified_edges when no edge is routing eligible', () => {
    const g = makeGraph(
      [makeNode('a', 12.9, 77.5), makeNode('b', 12.901, 77.5)],
      [makeEdge('ab', 'a', 'b', 50, false)]
    );
    const plan = planGraphRoute({ origin: [12.9, 77.5], destination: [12.901, 77.5] }, g);
    expect(plan.status).toBe('no_verified_edges');
    expect(plan.route).toBeNull();
  });
});

describe('planGraphRoute with real campus destinations', () => {
  const destinations = connectedDestinationIds();
  const originId = 'library';
  const destinationId = destinations.find((id) => id !== originId)!;
  const originAccess = getAccessPoint(originId)!;
  const destinationAccess = getAccessPoint(destinationId)!;

  it('routes between two destinations with surveyed access points', () => {
    const plan = planGraphRoute({
      origin: originAccess.markerCoordinate,
      destination: destinationAccess.markerCoordinate,
      originLocationId: originId,
      destinationLocationId: destinationId,
    });
    expect(plan.status).toBe('routed');
    expect(plan.route).not.toBeNull();
    const route = plan.route!;
    expect(route.distanceMeters).toBeGreaterThan(0);
    expect(route.edgeIds.length).toBeGreaterThan(0);
    // Access links are included at both ends.
    expect(route.segments[0].kind).toBe('access');
    expect(route.segments[route.segments.length - 1].kind).toBe('access');
    expect(route.positions[0]).toEqual(originAccess.markerCoordinate);
    expect(route.positions[route.positions.length - 1]).toEqual(destinationAccess.markerCoordinate);
  });

  it('plans the same path with A* and Dijkstra algorithms', () => {
    const input = {
      origin: originAccess.markerCoordinate,
      destination: destinationAccess.markerCoordinate,
      originLocationId: originId,
      destinationLocationId: destinationId,
    };
    const a = planGraphRoute(input, PEDESTRIAN_GRAPH, 'astar');
    const d = planGraphRoute(input, PEDESTRIAN_GRAPH, 'dijkstra');
    expect(a.route?.distanceMeters).toBeCloseTo(d.route!.distanceMeters, 6);
    expect(a.route?.edgeIds).toEqual(d.route?.edgeIds);
  });

  it('refuses to route to a provisional destination and explains which access is missing', () => {
    const canteen = getAccessPoint('canteen')!;
    expect(canteen.status).toBe('provisional_access_point');
    const plan = planGraphRoute({
      origin: originAccess.markerCoordinate,
      destination: canteen.markerCoordinate,
      originLocationId: originId,
      destinationLocationId: 'canteen',
    });
    expect(plan.status).toBe('destination_not_connected');
    expect(plan.route).toBeNull();
    expect(plan.detail.destinationAccess?.status).toBe('provisional_access_point');
    expect(plan.detail.destinationAccess?.nearestVerifiedGraphDistanceMeters).toBeGreaterThan(8);
  });

  it('refuses to route to a destination whose only connection is an unverified GPS-gap edge', () => {
    const plan = planGraphRoute({
      origin: originAccess.markerCoordinate,
      destination: getAccessPoint('main-gate')!.markerCoordinate,
      originLocationId: originId,
      destinationLocationId: 'main-gate',
    });
    expect(plan.status).toBe('destination_not_connected');
    expect(plan.detail.destinationAccess?.status).toBe('unverified_access_point');
  });

  it('refuses to route to a destination that has no surveyed coordinate at all', () => {
    const plan = planGraphRoute({
      origin: originAccess.markerCoordinate,
      destination: [12.9, 77.5],
      originLocationId: originId,
      destinationLocationId: 'academic-block-1',
    });
    expect(plan.status).toBe('destination_not_connected');
    expect(plan.route).toBeNull();
    expect(plan.detail.destinationAccess).toBeUndefined();
  });

  it('refuses to route from a provisional origin', () => {
    const canteen = getAccessPoint('canteen')!;
    const plan = planGraphRoute({
      origin: canteen.markerCoordinate,
      destination: destinationAccess.markerCoordinate,
      originLocationId: 'canteen',
      destinationLocationId: destinationId,
    });
    expect(plan.status).toBe('origin_not_connected');
    expect(plan.detail.originAccess?.status).toBe('provisional_access_point');
  });

  it('connects a live GPS origin to the nearest verified node when within tolerance', () => {
    const nearest = getNearestVerifiedNode(originAccess.markerCoordinate, 35)!;
    expect(nearest).not.toBeNull();
    const gpsOrigin: [number, number] = [
      nearest.coordinate[0] + 0.00004,
      nearest.coordinate[1] + 0.00004,
    ];
    const plan = planGraphRoute({
      origin: gpsOrigin,
      destination: destinationAccess.markerCoordinate,
      destinationLocationId: destinationId,
    });
    expect(plan.status).toBe('routed');
    expect(plan.detail.originSnapMeters).toBeLessThanOrEqual(35);
    expect(plan.route!.positions[0]).toEqual(gpsOrigin);
    expect(plan.route!.positions[plan.route!.positions.length - 1]).toEqual(
      destinationAccess.markerCoordinate
    );
  });

  it('does not snap a live GPS origin that is far from the verified network', () => {
    const plan = planGraphRoute({
      origin: [12.95, 77.55],
      destination: destinationAccess.markerCoordinate,
      destinationLocationId: destinationId,
    });
    expect(plan.status).toBe('origin_not_connected');
    expect(plan.route).toBeNull();
    expect(getNearestVerifiedNode([12.95, 77.55], 35)).toBeNull();
  });

  it('recalculates a graph route from an off-route position (rerouting support)', () => {
    const startPlan = planGraphRoute({
      origin: originAccess.markerCoordinate,
      destination: destinationAccess.markerCoordinate,
      originLocationId: originId,
      destinationLocationId: destinationId,
    });
    expect(startPlan.status).toBe('routed');
    // User left the route and is now standing next to a different verified node.
    const otherNode = PEDESTRIAN_GRAPH.nodes.find(
      (node) => node.verifiedDegree > 0 && node.id !== destinationAccess.graphNodeId
    )!;
    const offRoutePosition: [number, number] = [
      otherNode.latitude + 0.00003,
      otherNode.longitude + 0.00003,
    ];
    const reroutePlan = planGraphRoute({
      origin: offRoutePosition,
      destination: destinationAccess.markerCoordinate,
      destinationLocationId: destinationId,
    });
    expect(reroutePlan.status).toBe('routed');
    expect(reroutePlan.route!.positions[0]).toEqual(offRoutePosition);
    expect(reroutePlan.route!.distanceMeters).toBeGreaterThan(0);
    expect(reroutePlan.route!.positions[reroutePlan.route!.positions.length - 1]).toEqual(
      destinationAccess.markerCoordinate
    );
  });
});
