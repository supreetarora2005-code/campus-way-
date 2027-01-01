import { isRouteableAccessPoint } from '@/data/pedestrian-graph';
import type { MessageDescriptor } from '@/i18n/message';
import {
  getNearestVerifiedNode,
  planGraphRoute,
  type GraphPlan,
  type GraphRouteData,
  type GraphRouteSegment,
} from './graph-routing';
import { bearingDegrees, haversineMeters, normalizeBearingDelta } from './geo';
import {
  fetchMapboxWalkingRoute,
  isMapboxConfigured,
  isMapboxRouteSuitable,
  MapboxDirectionsError,
} from './mapbox-directions';
import type {
  Coordinate,
  GraphRouteStatus,
  MapboxFailureCode,
  RouteProvider,
  RouteSource,
  WalkingRoute,
  WalkingRouteResolution,
  WalkingStep,
} from './types';

const WALKING_SPEED_METERS_PER_SECOND = 1.35;
const TURN_COALESCE_DEGREES = 22;
const COMBINE_ANCHOR_MAX_METERS = 500;

export interface ResolveWalkingRouteInput {
  origin: Coordinate;
  destination: Coordinate;
  originLocationId?: string;
  destinationLocationId?: string;
  destinationName?: string;
  originName?: string;
}

const GRAPH_NOTE_PRIMARY: MessageDescriptor = { key: 'nav.route.graphPrimaryNote' };
const GRAPH_NOTE_COMBINED: MessageDescriptor = { key: 'nav.route.combinedNote' };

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

function accessInstruction(segment: GraphRouteSegment, modifier: string | null): string {
  if (segment.name?.toLowerCase().includes('destination')) {
    return 'Continue to the destination access point';
  }
  return modifier ? `Bear ${modifier.replace('slight ', '').replace('sharp ', '')} along the access path` : 'Follow the access path to the verified walkway';
}

function appendUniqueCoordinates(target: Coordinate[], next: Coordinate[]): void {
  for (const point of next) {
    const last = target[target.length - 1];
    if (!last || last[0] !== point[0] || last[1] !== point[1]) target.push(point);
  }
}

function segmentBearing(positions: Coordinate[]): number | null {
  let first: Coordinate | null = null;
  let last: Coordinate | null = null;
  for (const point of positions) {
    if (!first) first = point;
    if (first && haversineMeters(first, point) > 0.5) last = point;
  }
  if (!first || !last) return null;
  return bearingDegrees(first, last);
}

interface RouteGroup {
  positions: Coordinate[];
  distanceMeters: number;
  incomingDelta: number | null;
  lastBearing: number;
  kind: GraphRouteSegment['kind'];
  name: string;
}

export function buildGraphWalkingRoute(
  routeData: GraphRouteData,
  input: ResolveWalkingRouteInput,
  note: MessageDescriptor | null
): WalkingRoute | null {
  if (routeData.positions.length < 2) return null;

  const groups: RouteGroup[] = [];
  for (const segment of routeData.segments) {
    const cleaned: Coordinate[] = [];
    appendUniqueCoordinates(cleaned, segment.positions);
    if (cleaned.length < 2) continue;
    const bearing = segmentBearing(cleaned);
    if (bearing === null) continue;
    const name = segment.name ?? 'Verified CampusWay walkway';

    const previous = groups[groups.length - 1];
    const delta = previous ? normalizeBearingDelta(bearing - previous.lastBearing) : null;
    if (
      previous &&
      previous.kind === segment.kind &&
      previous.name === name &&
      delta !== null &&
      Math.abs(delta) < TURN_COALESCE_DEGREES
    ) {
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
      kind: segment.kind,
      name,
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
    const instruction =
      group.kind === 'access'
        ? accessInstruction(
            { name: group.name } as GraphRouteSegment,
            maneuverModifier
          )
        : graphInstruction(maneuverModifier);
    const step: WalkingStep = {
      id: `campus-graph-step-${index}`,
      instruction,
      name: group.name,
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
    note,
  };
}

function mergeSteps(first: WalkingStep[], second: WalkingStep[], distanceOffset: number, durationOffset: number): WalkingStep[] {
  const firstWithoutArrival = first.filter(
    (step, index) => !(step.maneuverType === 'arrive' && index === first.length - 1)
  );
  const secondOffset = second.map((step) => ({
    ...step,
    id: `combined-${step.id}`,
    startDistanceMeters: step.startDistanceMeters + distanceOffset,
    startDurationSeconds: step.startDurationSeconds + durationOffset,
  }));
  return [...firstWithoutArrival, ...secondOffset];
}

function combineWalkingRoutes(
  first: WalkingRoute,
  second: WalkingRoute,
  input: ResolveWalkingRouteInput,
  source: RouteSource,
  note: MessageDescriptor | null
): WalkingRoute {
  const coordinates: Coordinate[] = [];
  appendUniqueCoordinates(coordinates, first.coordinates);
  appendUniqueCoordinates(coordinates, second.coordinates);
  const distanceMeters = first.distanceMeters + second.distanceMeters;
  const durationSeconds = first.durationSeconds + second.durationSeconds;
  const snappedOrigin = first.snappedOrigin ?? first.coordinates[0] ?? input.origin;
  const snappedDestination =
    second.snappedDestination ?? second.coordinates[second.coordinates.length - 1] ?? input.destination;
  return {
    id: `combined-${first.id}-${second.id}`,
    source,
    coordinates,
    distanceMeters,
    durationSeconds,
    steps: mergeSteps(first.steps, second.steps, first.distanceMeters, first.durationSeconds),
    origin: input.origin,
    destination: input.destination,
    destinationName: input.destinationName,
    snappedOrigin,
    snappedDestination,
    originSnapMeters: haversineMeters(input.origin, snappedOrigin),
    destinationSnapMeters: haversineMeters(input.destination, snappedDestination),
    note,
  };
}

const MAPBOX_FAILURE_MESSAGE_KEYS: Record<MapboxFailureCode, string> = {
  missing_token: 'nav.route.mapboxMissingToken',
  no_route: 'nav.route.mapboxNoRoute',
  unsuitable: 'nav.route.mapboxUnsuitable',
  network: 'nav.route.mapboxNetwork',
  api_error: 'nav.route.mapboxApiError',
};

function graphFailureMessage(plan: GraphPlan, graphStatus: GraphRouteStatus): MessageDescriptor {
  switch (graphStatus) {
    case 'no_verified_edges':
      return { key: 'nav.route.fallbackNoVerifiedEdges' };
    case 'endpoints_disconnected':
      return { key: 'nav.route.fallbackNoGraphRoute' };
    case 'destination_not_connected': {
      const access = plan.detail.destinationAccess;
      if (access) {
        if (access.status === 'provisional_access_point') {
          return {
            key: 'nav.route.fallbackDestinationProvisional',
            params: { distance: Math.round(access.nearestVerifiedGraphDistanceMeters) },
          };
        }
        if (access.status === 'unverified_access_point') {
          return {
            key: 'nav.route.fallbackDestinationUnverified',
            params: { distance: Math.round(access.nearestVerifiedGraphDistanceMeters) },
          };
        }
      }
      return { key: 'nav.route.fallbackDestinationNotConnected' };
    }
    case 'origin_not_connected': {
      const access = plan.detail.originAccess;
      if (access && access.status === 'provisional_access_point') {
        return {
          key: 'nav.route.fallbackOriginProvisional',
          params: { distance: Math.round(access.nearestVerifiedGraphDistanceMeters) },
        };
      }
      if (access && access.status === 'unverified_access_point') {
        return {
          key: 'nav.route.fallbackOriginUnverified',
          params: { distance: Math.round(access.nearestVerifiedGraphDistanceMeters) },
        };
      }
      return { key: 'nav.route.fallbackOriginNotConnected' };
    }
    default:
      return { key: 'nav.route.fallbackEndpointsUnavailable' };
  }
}

function unavailableMessage(
  mapboxFailure: MapboxFailureCode | null,
  plan: GraphPlan,
  graphStatus: GraphRouteStatus
): MessageDescriptor {
  return {
    key: 'nav.route.unavailable',
    params: {
      mapbox: {
        key: mapboxFailure ? MAPBOX_FAILURE_MESSAGE_KEYS[mapboxFailure] : 'nav.route.mapboxApiError',
      },
      fallback: graphFailureMessage(plan, graphStatus),
    },
  };
}

function graphStatusForPlan(plan: GraphPlan): GraphRouteStatus {
  switch (plan.status) {
    case 'routed':
    case 'same_access_point':
      return 'used';
    case 'no_verified_edges':
      return 'no_verified_edges';
    case 'origin_not_connected':
      return 'origin_not_connected';
    case 'destination_not_connected':
      return 'destination_not_connected';
    case 'endpoints_disconnected':
      return 'endpoints_disconnected';
    default:
      return 'not_attempted';
  }
}

interface MapboxAttempt {
  route: WalkingRoute | null;
  failure: MapboxFailureCode | null;
}

async function attemptMapbox(
  origin: Coordinate,
  destination: Coordinate
): Promise<MapboxAttempt> {
  if (!isMapboxConfigured()) return { route: null, failure: 'missing_token' };
  try {
    const route = await fetchMapboxWalkingRoute(origin, destination);
    if (isMapboxRouteSuitable(route, origin, destination)) {
      return { route, failure: null };
    }
    return { route: null, failure: 'unsuitable' };
  } catch (error) {
    return {
      route: null,
      failure: error instanceof MapboxDirectionsError ? error.code : 'network',
    };
  }
}

function resolutionWithRoute(
  route: WalkingRoute,
  message: MessageDescriptor | null,
  provider: RouteProvider,
  graphStatus: GraphRouteStatus,
  mapboxAttempted: boolean,
  mapboxFailure: MapboxFailureCode | null
): WalkingRouteResolution {
  return {
    route,
    message,
    provider,
    graphAttempted: true,
    graphStatus,
    mapboxAttempted,
    mapboxFailure,
  };
}

/**
 * Resolves a walking route with the CampusWay routing priority:
 *  1. verified CampusWay pedestrian graph route when both endpoints connect;
 *  2. a route that combines the verified graph with a Mapbox connector when a
 *     reliable graph anchor exists;
 *  3. Mapbox walking directions for paths outside the verified graph;
 *  4. a clear explanation when no valid route exists.
 */
export async function resolveWalkingRoute(
  input: ResolveWalkingRouteInput
): Promise<WalkingRouteResolution> {
  const graphPlan = planGraphRoute({
    origin: input.origin,
    destination: input.destination,
    originLocationId: input.originLocationId,
    destinationLocationId: input.destinationLocationId,
    destinationName: input.destinationName,
    originName: input.originName,
  });

  if (graphPlan.route) {
    const route = buildGraphWalkingRoute(graphPlan.route, input, GRAPH_NOTE_PRIMARY);
    if (route) {
      route.destinationName = input.destinationName;
      return resolutionWithRoute(route, GRAPH_NOTE_PRIMARY, 'graph', 'used', false, null);
    }
  }

  let mapboxAttempted = false;
  let mapboxFailure: MapboxFailureCode | null = null;
  const graphStatus = graphStatusForPlan(graphPlan);

  const runMapbox = async (origin: Coordinate, destination: Coordinate) => {
    if (!isMapboxConfigured()) {
      mapboxFailure = 'missing_token';
      return null;
    }
    mapboxAttempted = true;
    const attempt = await attemptMapbox(origin, destination);
    if (attempt.failure) mapboxFailure = attempt.failure;
    return attempt.route;
  };

  // Combined: Mapbox connector into the verified graph at the destination side.
  const destinationAccess = graphPlan.detail.destinationAccess;
  if (
    graphStatus === 'origin_not_connected' &&
    isRouteableAccessPoint(destinationAccess)
  ) {
    const entry = getNearestVerifiedNode(input.origin, COMBINE_ANCHOR_MAX_METERS);
    if (entry) {
      const mapboxPart = await runMapbox(input.origin, entry.coordinate);
      if (mapboxPart) {
        const graphPart = planGraphRoute({
          origin: entry.coordinate,
          destination: input.destination,
          destinationLocationId: input.destinationLocationId,
          destinationName: input.destinationName,
        });
        if (graphPart.route) {
          const graphRoute = buildGraphWalkingRoute(graphPart.route, input, GRAPH_NOTE_COMBINED);
          if (graphRoute) {
            const combined = combineWalkingRoutes(
              mapboxPart,
              graphRoute,
              input,
              'campus-graph+mapbox',
              GRAPH_NOTE_COMBINED
            );
            return resolutionWithRoute(combined, GRAPH_NOTE_COMBINED, 'combined', 'used', true, mapboxFailure);
          }
        }
      }
    }
  }

  // Combined: verified graph on campus, Mapbox connector to the destination.
  if (graphStatus === 'destination_not_connected') {
    const exit = getNearestVerifiedNode(input.destination, COMBINE_ANCHOR_MAX_METERS);
    if (exit) {
      const graphPart = planGraphRoute({
        origin: input.origin,
        destination: exit.coordinate,
        originLocationId: input.originLocationId,
        originName: input.originName,
      });
      if (graphPart.route) {
        const graphRoute = buildGraphWalkingRoute(graphPart.route, input, GRAPH_NOTE_COMBINED);
        if (graphRoute) {
          const mapboxPart = await runMapbox(exit.coordinate, input.destination);
          if (mapboxPart) {
            const combined = combineWalkingRoutes(
              graphRoute,
              mapboxPart,
              input,
              'campus-graph+mapbox',
              GRAPH_NOTE_COMBINED
            );
            return resolutionWithRoute(combined, GRAPH_NOTE_COMBINED, 'combined', 'used', true, mapboxFailure);
          }
        }
      }
    }
  }

  // Plain Mapbox walking directions.
  const direct = await runMapbox(input.origin, input.destination);
  if (direct) {
    return resolutionWithRoute(
      { ...direct, destinationName: input.destinationName },
      null,
      'mapbox',
      graphStatus,
      true,
      null
    );
  }

  return {
    route: null,
    message: unavailableMessage(mapboxFailure, graphPlan, graphStatus),
    provider: 'none',
    graphAttempted: true,
    graphStatus,
    mapboxAttempted,
    mapboxFailure,
  };
}
