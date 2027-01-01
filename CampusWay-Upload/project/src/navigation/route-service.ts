import {
  findCampusRoutes,
  type CalculatedCampusRoute,
  type CampusRouteSegment,
} from '@/data/campusway-routing';
import { CAMPUSWAY_GRAPH } from '@/data/campusway-navigation';
import type { MessageDescriptor } from '@/i18n/message';
import {
  bearingDegrees,
  haversineMeters,
  normalizeBearingDelta,
} from './geo';
import {
  fetchMapboxWalkingRoute,
  isMapboxConfigured,
  isMapboxRouteSuitable,
  MapboxDirectionsError,
} from './mapbox-directions';
import type {
  Coordinate,
  FallbackStatus,
  MapboxFailureCode,
  WalkingRoute,
  WalkingRouteResolution,
  WalkingStep,
} from './types';

const WALKING_SPEED_METERS_PER_SECOND = 1.35;
const TURN_COALESCE_DEGREES = 22;

export interface ResolveWalkingRouteInput {
  origin: Coordinate;
  destination: Coordinate;
  originLocationId?: string;
  destinationLocationId?: string;
  destinationName?: string;
}

function modifierForTurn(delta: number): string {
  const magnitude = Math.abs(delta);
  const side = delta > 0 ? 'right' : 'left';
  if (magnitude >= 150) return 'uturn';
  if (magnitude >= 130) return `sharp ${side}`;
  if (magnitude >= 45) return side;
  return `slight ${side}`;
}

function graphInstruction(modifier: string | null): string {
  if (!modifier) return 'Follow the verified campus walkway';
  if (modifier === 'uturn') return 'Make a U-turn on the verified campus walkway';
  if (modifier.startsWith('slight ')) return `Bear ${modifier.replace('slight ', '')}`;
  if (modifier.startsWith('sharp ')) return `Turn sharply ${modifier.replace('sharp ', '')}`;
  return `Turn ${modifier}`;
}

function appendUniqueCoordinates(target: Coordinate[], next: Coordinate[]): void {
  for (const point of next) {
    const last = target[target.length - 1];
    if (!last || last[0] !== point[0] || last[1] !== point[1]) target.push(point);
  }
}

function segmentBearing(segment: CampusRouteSegment): number | null {
  let first: Coordinate | null = null;
  let last: Coordinate | null = null;
  for (const point of segment.positions) {
    if (!first) first = point;
    if (first && haversineMeters(first, point) > 0.5) last = point;
  }
  if (!first || !last) return null;
  return bearingDegrees(first, last);
}

function graphNoteFor(mapboxFailure: MapboxFailureCode | null): MessageDescriptor {
  if (mapboxFailure === 'missing_token') {
    return { key: 'nav.route.graphNoteMissingToken' };
  }
  if (mapboxFailure === 'no_route') {
    return { key: 'nav.route.graphNoteNoRoute' };
  }
  if (mapboxFailure === 'unsuitable') {
    return { key: 'nav.route.graphNoteUnsuitable' };
  }
  return { key: 'nav.route.graphNoteUnavailable' };
}

function buildGraphWalkingRoute(
  routeData: CalculatedCampusRoute,
  input: ResolveWalkingRouteInput,
  mapboxFailure: MapboxFailureCode | null
): WalkingRoute | null {
  if (routeData.positions.length < 2) return null;

  interface GraphGroup {
    positions: Coordinate[];
    distanceMeters: number;
    incomingDelta: number | null;
    lastBearing: number;
  }

  const groups: GraphGroup[] = [];
  for (const segment of routeData.segments) {
    const cleaned: Coordinate[] = [];
    for (const point of segment.positions) {
      const last = cleaned[cleaned.length - 1];
      if (!last || last[0] !== point[0] || last[1] !== point[1]) cleaned.push(point);
    }
    if (cleaned.length < 2) continue;
    const bearing = segmentBearing(segment);
    if (bearing === null) continue;

    const previous = groups[groups.length - 1];
    const delta = previous ? normalizeBearingDelta(bearing - previous.lastBearing) : null;
    if (previous && delta !== null && Math.abs(delta) < TURN_COALESCE_DEGREES) {
      appendUniqueCoordinates(previous.positions, cleaned);
      previous.distanceMeters += segment.distanceMeters;
      previous.lastBearing = bearing;
      continue;
    }

    groups.push({
      positions: [...cleaned],
      distanceMeters: segment.distanceMeters,
      incomingDelta: delta,
      lastBearing: bearing,
    });
  }

  if (groups.length === 0) return null;

  let distanceCursor = 0;
  let durationCursor = 0;
  const steps: WalkingStep[] = groups.map((group, index) => {
    const maneuverModifier =
      index === 0 || group.incomingDelta === null
        ? null
        : modifierForTurn(group.incomingDelta);
    const durationSeconds = Math.max(
      1,
      Math.round(group.distanceMeters / WALKING_SPEED_METERS_PER_SECOND)
    );
    const step: WalkingStep = {
      id: `campus-graph-step-${index}`,
      instruction: graphInstruction(maneuverModifier),
      name: 'Verified CampusWay walkway',
      distanceMeters: group.distanceMeters,
      durationSeconds,
      maneuverType: index === 0 ? 'depart' : 'turn',
      maneuverModifier,
      exitNumber: null,
      location: group.positions[0],
      geometry: group.positions,
      startDistanceMeters: distanceCursor,
      startDurationSeconds: durationCursor,
    };
    distanceCursor += group.distanceMeters;
    durationCursor += durationSeconds;
    return step;
  });

  const finalDestination = routeData.positions[routeData.positions.length - 1];
  steps.push({
    id: `campus-graph-step-${steps.length}`,
    instruction: 'Arrive at your destination',
    name: 'Verified CampusWay walkway',
    distanceMeters: 0,
    durationSeconds: 0,
    maneuverType: 'arrive',
    maneuverModifier: null,
    exitNumber: null,
    location: finalDestination,
    geometry: [finalDestination],
    startDistanceMeters: routeData.distanceMeters,
    startDurationSeconds: durationCursor,
  });

  const snappedOrigin = routeData.positions[0];
  const snappedDestination = finalDestination;

  return {
    id: `campus-graph-${routeData.nodeIds[0]}-${routeData.nodeIds[routeData.nodeIds.length - 1]}`,
    source: 'campus-graph',
    coordinates: routeData.positions,
    distanceMeters: routeData.distanceMeters,
    durationSeconds: durationCursor,
    steps,
    origin: input.origin,
    destination: input.destination,
    destinationName: input.destinationName,
    snappedOrigin,
    snappedDestination,
    originSnapMeters: haversineMeters(input.origin, snappedOrigin),
    destinationSnapMeters: haversineMeters(input.destination, snappedDestination),
    note: graphNoteFor(mapboxFailure),
  };
}

const MAPBOX_FAILURE_MESSAGE_KEYS: Record<MapboxFailureCode, string> = {
  missing_token: 'nav.route.mapboxMissingToken',
  no_route: 'nav.route.mapboxNoRoute',
  unsuitable: 'nav.route.mapboxUnsuitable',
  network: 'nav.route.mapboxNetwork',
  api_error: 'nav.route.mapboxApiError',
};

function fallbackMessageKey(status: FallbackStatus): string {
  if (status === 'no_verified_edges') return 'nav.route.fallbackNoVerifiedEdges';
  if (status === 'no_graph_route') return 'nav.route.fallbackNoGraphRoute';
  if (status === 'graph_endpoints_unavailable') return 'nav.route.fallbackEndpointsUnavailable';
  return 'nav.route.fallbackCannotEnter';
}

function unavailableMessage(
  mapboxFailure: MapboxFailureCode | null,
  fallbackStatus: FallbackStatus
): MessageDescriptor {
  return {
    key: 'nav.route.unavailable',
    params: {
      mapbox: {
        key: mapboxFailure ? MAPBOX_FAILURE_MESSAGE_KEYS[mapboxFailure] : 'nav.route.mapboxApiError',
      },
      fallback: { key: fallbackMessageKey(fallbackStatus) },
    },
  };
}

function hasUsableVerifiedEdges(): boolean {
  return CAMPUSWAY_GRAPH.verifiedPedestrianEdges.some(
    (edge) => edge.routingEligible && edge.status === 'verified_pedestrian_edge'
  );
}

export async function resolveWalkingRoute(
  input: ResolveWalkingRouteInput
): Promise<WalkingRouteResolution> {
  let mapboxFailure: MapboxFailureCode | null = null;
  const mapboxAttempted = isMapboxConfigured();

  if (!mapboxAttempted) {
    mapboxFailure = 'missing_token';
  } else {
    try {
      const route = await fetchMapboxWalkingRoute(input.origin, input.destination);
      if (isMapboxRouteSuitable(route, input.origin, input.destination)) {
        return {
          route: {
            ...route,
            destinationName: input.destinationName,
          },
          message: null,
          mapboxAttempted: true,
          fallbackAttempted: false,
          fallbackStatus: 'not_attempted',
        };
      }
      mapboxFailure = 'unsuitable';
    } catch (error) {
      mapboxFailure =
        error instanceof MapboxDirectionsError ? error.code : 'network';
    }
  }

  const canTryGraph = Boolean(input.originLocationId && input.destinationLocationId);
  if (!canTryGraph) {
    const fallbackStatus: FallbackStatus = 'graph_endpoints_unavailable';
    return {
      route: null,
      message: unavailableMessage(mapboxFailure, fallbackStatus),
      mapboxAttempted,
      fallbackAttempted: false,
      fallbackStatus,
    };
  }

  const graphRoutes = findCampusRoutes(
    `location:${input.originLocationId}`,
    `location:${input.destinationLocationId}`,
    1
  );
  const graphRoute = graphRoutes[0]
    ? buildGraphWalkingRoute(graphRoutes[0], input, mapboxFailure)
    : null;
  if (graphRoute) {
    return {
      route: graphRoute,
      message: graphRoute.note ?? null,
      mapboxAttempted,
      fallbackAttempted: true,
      fallbackStatus: 'graph_used',
    };
  }

  const fallbackStatus: FallbackStatus = hasUsableVerifiedEdges()
    ? 'no_graph_route'
    : 'no_verified_edges';
  return {
    route: null,
    message: unavailableMessage(mapboxFailure, fallbackStatus),
    mapboxAttempted,
    fallbackAttempted: true,
    fallbackStatus,
  };
}
