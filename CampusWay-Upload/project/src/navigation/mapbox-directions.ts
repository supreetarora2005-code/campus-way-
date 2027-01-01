import { haversineMeters } from './geo';
import type { Coordinate, MapboxFailureCode, WalkingRoute, WalkingStep } from './types';

const MAPBOX_DIRECTIONS_URL = 'https://api.mapbox.com/directions/v5/mapbox/walking';
const CACHE_TTL_MS = 5 * 60_000;
const MAX_CACHE_ENTRIES = 48;
const MAX_ORIGIN_SNAP_METERS = 150;
const MAX_DESTINATION_SNAP_METERS = 120;
const REQUEST_TIMEOUT_MS = 12_000;
const COORDINATE_PRECISION = 6;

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

function formatLatitudeLongitude(coordinate: Coordinate): string {
  return `${coordinate[0].toFixed(COORDINATE_PRECISION)},${coordinate[1].toFixed(COORDINATE_PRECISION)}`;
}

function formatRequestPair(coordinate: Coordinate): string {
  return `${coordinate[1].toFixed(COORDINATE_PRECISION)},${coordinate[0].toFixed(COORDINATE_PRECISION)}`;
}

export function mapboxRouteCacheKey(origin: Coordinate, destination: Coordinate): string {
  return `${formatLatitudeLongitude(origin)};${formatLatitudeLongitude(destination)}`;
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

function isLngLatPair(value: unknown): value is [number, number] {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1])
  );
}

function validLngLat(value: unknown): Coordinate | null {
  if (!isLngLatPair(value)) return null;
  const coordinate = toCoordinate(value);
  return isCoordinate(coordinate) ? coordinate : null;
}

function nonNegativeNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

function applyRequestMetadata(
  route: WalkingRoute,
  origin: Coordinate,
  destination: Coordinate,
  key: string
): WalkingRoute {
  const snappedOrigin = route.snappedOrigin ?? route.coordinates[0] ?? origin;
  const snappedDestination =
    route.snappedDestination ??
    route.coordinates[route.coordinates.length - 1] ??
    destination;
  return {
    ...route,
    id: key,
    origin,
    destination,
    snappedOrigin,
    snappedDestination,
    originSnapMeters: haversineMeters(origin, snappedOrigin),
    destinationSnapMeters: haversineMeters(destination, snappedDestination),
  };
}

export function parseWalkingRoute(
  origin: Coordinate,
  destination: Coordinate,
  data: MapboxDirectionResponse | null | undefined,
  key: string
): WalkingRoute {
  if (!data || typeof data !== 'object') {
    throw new MapboxDirectionsError('api_error', 'Mapbox returned an unreadable response.');
  }

  const firstRoute = Array.isArray(data.routes) ? data.routes[0] : undefined;
  if (!firstRoute || typeof firstRoute !== 'object' || data.code !== 'Ok') {
    throw new MapboxDirectionsError('no_route', 'Mapbox found no walking route for these points.');
  }

  const rawGeometry = Array.isArray(firstRoute.geometry?.coordinates)
    ? firstRoute.geometry.coordinates
    : [];
  const coordinates = rawGeometry
    .map(validLngLat)
    .filter((coordinate): coordinate is Coordinate => coordinate !== null);
  if (coordinates.length < 2) {
    throw new MapboxDirectionsError('no_route', 'Mapbox returned an empty walking route.');
  }

  let distanceCursor = 0;
  let durationCursor = 0;
  const firstLeg = Array.isArray(firstRoute.legs) ? firstRoute.legs[0] : undefined;
  const rawSteps = (Array.isArray(firstLeg?.steps) ? firstLeg.steps : []).filter(
    (step): step is MapboxStep => Boolean(step) && typeof step === 'object'
  );
  const parsedSteps: WalkingStep[] = rawSteps.map((step, index) => {
    const rawStepGeometry = Array.isArray(step.geometry?.coordinates)
      ? step.geometry.coordinates
      : [];
    const geometry = rawStepGeometry
      .map(validLngLat)
      .filter((coordinate): coordinate is Coordinate => coordinate !== null);
    const location =
      validLngLat(step.maneuver?.location) ?? geometry[0] ?? coordinates[0];
    const distanceMeters = nonNegativeNumber(step.distance);
    const durationSeconds = nonNegativeNumber(step.duration);
    const parsedStep: WalkingStep = {
      id: `${key}-step-${index}`,
      instruction: typeof step.instruction === 'string' ? step.instruction : '',
      name: typeof step.name === 'string' ? step.name : '',
      distanceMeters,
      durationSeconds,
      maneuverType: typeof step.maneuver?.type === 'string' ? step.maneuver.type : 'unknown',
      maneuverModifier:
        typeof step.maneuver?.modifier === 'string' ? step.maneuver.modifier : null,
      exitNumber:
        typeof step.maneuver?.exit === 'number' && Number.isFinite(step.maneuver.exit)
          ? step.maneuver.exit
          : null,
      location,
      geometry: geometry.length > 0 ? geometry : [location],
      startDistanceMeters: distanceCursor,
      startDurationSeconds: durationCursor,
    };
    distanceCursor += distanceMeters;
    durationCursor += durationSeconds;
    return parsedStep;
  });

  const totalDistance = nonNegativeNumber(firstRoute.distance) || distanceCursor;
  const totalDuration = nonNegativeNumber(firstRoute.duration) || durationCursor;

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

  const waypoints = Array.isArray(data.waypoints) ? data.waypoints : [];
  const snappedOrigin =
    validLngLat(waypoints[0]?.location) ?? coordinates[0];
  const snappedDestination =
    validLngLat(waypoints[waypoints.length - 1]?.location) ??
    coordinates[coordinates.length - 1];

  return applyRequestMetadata(
    {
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
    },
    origin,
    destination,
    key
  );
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

  const key = mapboxRouteCacheKey(origin, destination);
  const cached = routeCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    routeCache.delete(key);
    routeCache.set(key, cached);
    return applyRequestMetadata(cached.route, origin, destination, key);
  }

  let pending = pendingRequests.get(key);
  if (!pending) {
    const coordinates = `${formatRequestPair(origin)};${formatRequestPair(destination)}`;
    const params = new URLSearchParams({
      alternatives: 'false',
      geometries: 'geojson',
      overview: 'full',
      steps: 'true',
      language: 'en',
      access_token: token,
    });

    pending = (async () => {
      const controller = new AbortController();
      const timeout = globalThis.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      try {
        const response = await fetch(
          `${MAPBOX_DIRECTIONS_URL}/${coordinates}?${params.toString()}`,
          { signal: controller.signal }
        );
        let rawData: unknown;
        try {
          rawData = await response.json();
        } catch {
          throw new MapboxDirectionsError('api_error', 'Mapbox returned an unreadable response.');
        }

        const data =
          rawData && typeof rawData === 'object' ? (rawData as MapboxDirectionResponse) : {};

        if (!response.ok) {
          if (data.code === 'NoRoute' || data.code === 'NoSegment') {
            throw new MapboxDirectionsError(
              'no_route',
              'Mapbox found no walking route for these points.'
            );
          }
          throw new MapboxDirectionsError(
            'api_error',
            typeof data.message === 'string' && data.message
              ? data.message
              : 'Mapbox walking directions are unavailable right now.'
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
        globalThis.clearTimeout(timeout);
        pendingRequests.delete(key);
      }
    })();

    pendingRequests.set(key, pending);
  }

  const route = await pending;
  return applyRequestMetadata(route, origin, destination, key);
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
