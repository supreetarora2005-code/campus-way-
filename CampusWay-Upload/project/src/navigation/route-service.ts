import {
  findCampusRoutes,
  type CalculatedCampusRoute,
  type CampusRouteSegment,
} from '@/data/campusway-routing';
import { CAMPUSWAY_GRAPH } from '@/data/campusway-navigation';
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
  FallbackReason,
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
  const reason =
    mapboxFailure === 'missing_token'
      ? 'Mapbox is not configured'
      : 'Mapbox walking directions were not suitable for these campus endpoints';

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
    note: `${reason}; using the verified CampusWay pedestrian graph. Only verified edges are used.`,
  };
}

function feedbackForFallback(
  failure: MapboxFailureCode | null,
  fallbackReason: FallbackReason,
  fallbackAttempted: boolean
): string {
  let mapboxDetail = 'Mapbox walking directions are unavailable right now.';
  if (failure === 'missing_token') {
    mapboxDetail = 'Mapbox is not configured.';
  } else if (failure === 'no_route') {
    mapboxDetail = 'Mapbox walking directions found no walking route for these points.';
  } else if (failure === 'unsuitable') {
    mapboxDetail =
      'Mapbox walking directions could not find a suitable route within the campus endpoint and detour tolerances.';
  }

  let fallbackDetail = 'The verified CampusWay pedestrian graph could not be entered from these endpoints.';
  if (fallbackAttempted) {
    if (fallbackReason === 'no_verified_edges') {
      fallbackDetail =
        'The existing CampusWay pedestrian graph is preserved, but it currently contains no verified routing edges.';
    } else if (fallbackReason === 'no_graph_route') {
      fallbackDetail =
        'The verified CampusWay pedestrian graph does not connect these endpoints.';
    } else {
      fallbackDetail =
        'The verified CampusWay pedestrian graph only routes between verified campus location endpoints.';
    }
  } else if (fallbackReason === 'graph_endpoints_unavailable') {
    fallbackDetail =
      'A route starting from live GPS cannot enter the verified CampusWay graph without a surveyed connection at that point.';
  }

  return `${mapboxDetail} ${fallbackDetail} No verified route is available.`;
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
          message: '',
          mapboxAttempted: true,
          fallbackAttempted: false,
          fallbackReason: 'not_attempted',
        };
      }
      mapboxFailure = 'unsuitable';
    } catch (error) {
      mapboxFailure =
        error instanceof MapboxDirectionsError ? error.code : 'network';
    }
  }

  const canTryGraph = Boolean(input.originLocationId && input.destinationLocationId);
  let fallbackAttempted = false;
  let fallbackReason: FallbackReason = canTryGraph
    ? 'no_graph_route'
    : 'graph_endpoints_unavailable';

  if (canTryGraph) {
    fallbackAttempted = true;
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
        message: graphRoute.note ?? '',
        mapboxAttempted,
        fallbackAttempted: true,
        fallbackReason: 'not_attempted',
      };
    }
    fallbackReason =
      CAMPUSWAY_GRAPH.verifiedPedestrianEdges.length === 0
        ? 'no_verified_edges'
        : 'no_graph_route';
  }

  return {
    route: null,
    message: feedbackForFallback(mapboxFailure, fallbackReason, fallbackAttempted),
    mapboxAttempted,
    fallbackAttempted,
    fallbackReason,
  };
}
