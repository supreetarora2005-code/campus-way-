import { haversineMeters } from './geo';
import type { Coordinate, MapboxFailureCode, WalkingRoute, WalkingStep } from './types';

const MAPBOX_DIRECTIONS_URL = 'https://api.mapbox.com/directions/v5/mapbox/walking';
const CACHE_TTL_MS = 5 * 60_000;
const MAX_CACHE_ENTRIES = 48;
const MAX_ORIGIN_SNAP_METERS = 150;
const MAX_DESTINATION_SNAP_METERS = 120;
const REQUEST_TIMEOUT_MS = 12_000;

interface MapboxManeuver {
  location?: [number, number];
  type?: string;
  modifier?: string;
  exit?: number;
}

interface MapboxStep {
  distance?: number;
  duration?: number;
  name?: string;
  instruction?: string;
  geometry?: { coordinates?: [number, number][] };
  maneuver?: MapboxManeuver;
}

interface MapboxRoute {
  distance?: number;
  duration?: number;
  geometry?: { coordinates?: [number, number][] };
  legs?: Array<{ steps?: MapboxStep[] }>;
}

interface MapboxDirectionResponse {
  code?: string;
  message?: string;
  routes?: MapboxRoute[];
  waypoints?: Array<{ location?: [number, number] }>;
}

interface CacheEntry {
  route: WalkingRoute;
  expiresAt: number;
}

const routeCache = new Map<string, CacheEntry>();
const pendingRequests = new Map<string, Promise<WalkingRoute>>();

export class MapboxDirectionsError extends Error {
  readonly code: MapboxFailureCode;

  constructor(code: MapboxFailureCode, message: string) {
    super(message);
    this.name = 'MapboxDirectionsError';
    this.code = code;
  }
}

function getMapboxToken(): string {
  const token = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
  return typeof token === 'string' ? token.trim() : '';
}

export function isMapboxConfigured(): boolean {
  return getMapboxToken().length > 0;
}

function cacheKey(origin: Coordinate, destination: Coordinate): string {
  const format = (coordinate: Coordinate) =>
    `${coordinate[0].toFixed(4)},${coordinate[1].toFixed(4)}`;
  return `${format(origin)};${format(destination)}`;
}

function pruneCache(): void {
  if (routeCache.size <= MAX_CACHE_ENTRIES) return;
  const oldestKey = routeCache.keys().next().value;
  if (oldestKey) routeCache.delete(oldestKey);
}

function toCoordinate(pair: [number, number]): Coordinate {
  return [pair[1], pair[0]];
}

function isCoordinate(value: unknown): value is Coordinate {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1]) &&
    Math.abs(value[0]) <= 90 &&
    Math.abs(value[1]) <= 180
  );
}

function parseWalkingRoute(
  origin: Coordinate,
  destination: Coordinate,
  data: MapboxDirectionResponse,
  key: string
): WalkingRoute {
  const route = data.routes?.[0];
  if (!route || data.code !== 'Ok') {
    throw new MapboxDirectionsError('no_route', 'Mapbox found no walking route for these points.');
  }

  const coordinates = (route.geometry?.coordinates ?? [])
    .filter((pair): pair is [number, number] => Array.isArray(pair) && pair.length >= 2)
    .map(toCoordinate)
    .filter(isCoordinate);
  if (coordinates.length < 2) {
    throw new MapboxDirectionsError('no_route', 'Mapbox returned an empty walking route.');
  }

  let distanceCursor = 0;
  let durationCursor = 0;
  const rawSteps = route.legs?.[0]?.steps ?? [];
  const parsedSteps: WalkingStep[] = rawSteps.map((step, index) => {
    const geometry = (step.geometry?.coordinates ?? [])
      .filter((pair): pair is [number, number] => Array.isArray(pair) && pair.length >= 2)
      .map(toCoordinate)
      .filter(isCoordinate);
    const rawLocation = step.maneuver?.location;
    const location: Coordinate =
      rawLocation && Number.isFinite(rawLocation[0]) && Number.isFinite(rawLocation[1])
        ? toCoordinate(rawLocation)
        : geometry[0] ?? coordinates[0];
    const distanceMeters = typeof step.distance === 'number' ? step.distance : 0;
    const durationSeconds = typeof step.duration === 'number' ? step.duration : 0;
    const parsedStep: WalkingStep = {
      id: `${key}-step-${index}`,
      instruction: step.instruction ?? '',
      name: step.name ?? '',
      distanceMeters,
      durationSeconds,
      maneuverType: step.maneuver?.type ?? 'unknown',
      maneuverModifier: step.maneuver?.modifier ?? null,
      exitNumber: typeof step.maneuver?.exit === 'number' ? step.maneuver.exit : null,
      location,
      geometry: geometry.length > 0 ? geometry : [location],
      startDistanceMeters: distanceCursor,
      startDurationSeconds: durationCursor,
    };
    distanceCursor += distanceMeters;
    durationCursor += durationSeconds;
    return parsedStep;
  });

  const totalDistance =
    typeof route.distance === 'number' ? route.distance : distanceCursor;
  const totalDuration =
    typeof route.duration === 'number' ? route.duration : durationCursor;

  if (parsedSteps.length === 0) {
    parsedSteps.push(
      {
        id: `${key}-step-0`,
        instruction: 'Walk toward your destination',
        name: '',
        distanceMeters: totalDistance,
        durationSeconds: totalDuration,
        maneuverType: 'depart',
        maneuverModifier: null,
        exitNumber: null,
        location: coordinates[0],
        geometry: coordinates,
        startDistanceMeters: 0,
        startDurationSeconds: 0,
      },
      {
        id: `${key}-step-1`,
        instruction: 'Arrive at your destination',
        name: '',
        distanceMeters: 0,
        durationSeconds: 0,
        maneuverType: 'arrive',
        maneuverModifier: null,
        exitNumber: null,
        location: coordinates[coordinates.length - 1],
        geometry: [coordinates[coordinates.length - 1]],
        startDistanceMeters: totalDistance,
        startDurationSeconds: totalDuration,
      }
    );
  }

  const waypoints = data.waypoints ?? [];
  const snappedOriginRaw = waypoints[0]?.location;
  const snappedDestinationRaw = waypoints[waypoints.length - 1]?.location;
  const snappedOrigin =
    snappedOriginRaw && Number.isFinite(snappedOriginRaw[0]) && Number.isFinite(snappedOriginRaw[1])
      ? toCoordinate(snappedOriginRaw)
      : coordinates[0];
  const snappedDestination =
    snappedDestinationRaw &&
    Number.isFinite(snappedDestinationRaw[0]) &&
    Number.isFinite(snappedDestinationRaw[1])
      ? toCoordinate(snappedDestinationRaw)
      : coordinates[coordinates.length - 1];

  return {
    id: key,
    source: 'mapbox',
    coordinates,
    distanceMeters: totalDistance,
    durationSeconds: totalDuration,
    steps: parsedSteps,
    origin,
    destination,
    snappedOrigin,
    snappedDestination,
    originSnapMeters: haversineMeters(origin, snappedOrigin),
    destinationSnapMeters: haversineMeters(destination, snappedDestination),
  };
}

async function requestWalkingRoute(
  origin: Coordinate,
  destination: Coordinate
): Promise<WalkingRoute> {
  const token = getMapboxToken();
  if (!token) {
    throw new MapboxDirectionsError(
      'missing_token',
      'VITE_MAPBOX_ACCESS_TOKEN is required for Mapbox walking directions.'
    );
  }

  const key = cacheKey(origin, destination);
  const cached = routeCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    routeCache.delete(key);
    routeCache.set(key, cached);
    return cached.route;
  }

  const pending = pendingRequests.get(key);
  if (pending) return pending;

  const coordinates = `${origin[1].toFixed(6)},${origin[0].toFixed(6)};${destination[1].toFixed(6)},${destination[0].toFixed(6)}`;
  const params = new URLSearchParams({
    alternatives: 'false',
    geometries: 'geojson',
    overview: 'full',
    steps: 'true',
    language: 'en',
    access_token: token,
  });

  const request = (async () => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(`${MAPBOX_DIRECTIONS_URL}/${coordinates}?${params.toString()}`, {
        signal: controller.signal,
      });
      let data: MapboxDirectionResponse;
      try {
        data = (await response.json()) as MapboxDirectionResponse;
      } catch {
        throw new MapboxDirectionsError('api_error', 'Mapbox returned an unreadable response.');
      }

      if (!response.ok) {
        if (data.code === 'NoRoute' || data.code === 'NoSegment') {
          throw new MapboxDirectionsError('no_route', 'Mapbox found no walking route for these points.');
        }
        throw new MapboxDirectionsError(
          'api_error',
          data.message || 'Mapbox walking directions are unavailable right now.'
        );
      }

      const route = parseWalkingRoute(origin, destination, data, key);
      routeCache.set(key, { route, expiresAt: Date.now() + CACHE_TTL_MS });
      pruneCache();
      return route;
    } catch (error) {
      if (error instanceof MapboxDirectionsError) throw error;
      throw new MapboxDirectionsError(
        'network',
        'Mapbox walking directions could not be reached. Check your connection and try again.'
      );
    } finally {
      window.clearTimeout(timeout);
      pendingRequests.delete(key);
    }
  })();

  pendingRequests.set(key, request);
  return request;
}

export function fetchMapboxWalkingRoute(
  origin: Coordinate,
  destination: Coordinate
): Promise<WalkingRoute> {
  return requestWalkingRoute(origin, destination);
}

export function isMapboxRouteSuitable(
  route: WalkingRoute,
  origin: Coordinate,
  destination: Coordinate
): boolean {
  const originSnap = route.originSnapMeters ?? 0;
  const destinationSnap = route.destinationSnapMeters ?? 0;
  if (originSnap > MAX_ORIGIN_SNAP_METERS || destinationSnap > MAX_DESTINATION_SNAP_METERS) {
    return false;
  }
  if (!Number.isFinite(route.distanceMeters) || route.distanceMeters <= 0) return false;
  const straightLine = haversineMeters(origin, destination);
  const maximumDetour = Math.max(straightLine * 6, 1200);
  return route.distanceMeters <= maximumDetour;
}

export function clearMapboxRouteCache(): void {
  routeCache.clear();
  pendingRequests.clear();
}
