import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getAccessPoint,
  isRouteableAccessPoint,
  PEDESTRIAN_GRAPH,
} from '@/data/pedestrian-graph';
import { formatMessage } from '@/i18n/translations';
import { clearMapboxRouteCache } from './mapbox-directions';
import { haversineMeters } from './geo';
import { resolveWalkingRoute } from './route-service';
import type { Coordinate } from './types';

const LIBRARY = getAccessPoint('library')!;
const PU_COLLEGE = getAccessPoint('pu-college')!;
const CANTEEN = getAccessPoint('canteen')!;
const C_GROUND = getAccessPoint('c-ground')!;
const MAIN_GATE = getAccessPoint('main-gate')!;

function parseRequest(url: string): { origin: Coordinate; destination: Coordinate } {
  const match = url.match(/walking\/(-?[\d.]+),(-?[\d.]+);(-?[\d.]+),(-?[\d.]+)/);
  if (!match) throw new Error(`Unexpected Mapbox URL in test: ${url}`);
  return {
    origin: [Number(match[2]), Number(match[1])],
    destination: [Number(match[4]), Number(match[3])],
  };
}

function mapboxPayload(origin: Coordinate, destination: Coordinate, distanceOverride?: number) {
  const straight = haversineMeters(origin, destination);
  const distance = distanceOverride ?? Math.max(20, straight * 1.15);
  return {
    code: 'Ok',
    routes: [
      {
        distance,
        duration: distance / 1.35,
        geometry: {
          coordinates: [
            [origin[1], origin[0]],
            [destination[1], destination[0]],
          ],
        },
        legs: [
          {
            steps: [
              {
                distance,
                duration: distance / 1.35,
                name: 'Campus Road',
                instruction: 'Walk toward the campus',
                geometry: { coordinates: [[origin[1], origin[0]], [destination[1], destination[0]]] },
                maneuver: { location: [origin[1], origin[0]], type: 'depart' },
              },
              {
                distance: 0,
                duration: 0,
                name: '',
                instruction: 'Arrive',
                geometry: { coordinates: [[destination[1], destination[0]]] },
                maneuver: { location: [destination[1], destination[0]], type: 'arrive' },
              },
            ],
          },
        ],
      },
    ],
    waypoints: [{ location: [origin[1], origin[0]] }, { location: [destination[1], destination[0]] }],
  };
}

function mockMapboxFetch(options: { distanceOverride?: number } = {}) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const { origin, destination } = parseRequest(String(input));
    return {
      ok: true,
      json: async () => mapboxPayload(origin, destination, options.distanceOverride),
    };
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function mockMapboxFailure(code: string, status = 200) {
  const fetchMock = vi.fn(async () => ({
    ok: status === 200,
    json: async () => ({ code, message: 'mocked failure' }),
  }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function ll(access: { markerCoordinate: Coordinate }): Coordinate {
  return access.markerCoordinate;
}

beforeEach(() => {
  clearMapboxRouteCache();
});

afterEach(() => {
  clearMapboxRouteCache();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('verified graph priority with Mapbox configured', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_MAPBOX_ACCESS_TOKEN', 'pk.test-token');
  });

  it('uses the verified pedestrian graph for internal campus routes without calling Mapbox', async () => {
    const fetchMock = mockMapboxFetch();
    const resolution = await resolveWalkingRoute({
      origin: ll(LIBRARY),
      destination: ll(PU_COLLEGE),
      originLocationId: 'library',
      destinationLocationId: 'pu-college',
      destinationName: 'PU College',
    });

    expect(resolution.provider).toBe('graph');
    expect(resolution.graphStatus).toBe('used');
    expect(resolution.graphAttempted).toBe(true);
    expect(resolution.mapboxAttempted).toBe(false);
    expect(resolution.mapboxFailure).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    const route = resolution.route!;
    expect(route.source).toBe('campus-graph');
    expect(route.destinationName).toBe('PU College');
    expect(route.distanceMeters).toBeGreaterThan(0);
    expect(route.coordinates[0]).toEqual(LIBRARY.markerCoordinate);
    expect(route.coordinates[route.coordinates.length - 1]).toEqual(PU_COLLEGE.markerCoordinate);
    expect(route.steps[0].maneuverType).toBe('depart');
    expect(route.steps[route.steps.length - 1].maneuverType).toBe('arrive');
    expect(route.steps.every((step) => step.geometry.length > 0)).toBe(true);

    const message = formatMessage(resolution.message, 'en');
    expect(message).toContain('verified CampusWay pedestrian graph');
    expect(formatMessage(resolution.message, 'hi')).not.toBe(message);
    expect(formatMessage(resolution.message, 'kn')).not.toBe(message);
  });

  it('ends the route at the surveyed entrance marker, not at the building-centre graph node', async () => {
    mockMapboxFetch();
    const libraryNode = PEDESTRIAN_GRAPH.nodes.find((node) => node.id === LIBRARY.graphNodeId)!;
    const resolution = await resolveWalkingRoute({
      origin: ll(PU_COLLEGE),
      destination: ll(LIBRARY),
      originLocationId: 'pu-college',
      destinationLocationId: 'library',
      destinationName: 'Library',
    });
    expect(resolution.route?.source).toBe('campus-graph');
    const end = resolution.route!.coordinates[resolution.route!.coordinates.length - 1];
    expect(end).toEqual(LIBRARY.markerCoordinate);
    expect(end[0]).not.toBeCloseTo(libraryNode.latitude, 5);
    expect(end[1]).not.toBeCloseTo(libraryNode.longitude, 5);
  });

  it('Mapbox-to-graph integration: connects an off-graph GPS origin through Mapbox then uses the verified graph', async () => {
    const fetchMock = mockMapboxFetch();
    // ~300 m north-east of campus: outside the 35 m graph snap, inside the 500 m anchor range.
    const gpsOrigin: Coordinate = [12.9042, 77.5215];
    const resolution = await resolveWalkingRoute({
      origin: gpsOrigin,
      destination: ll(PU_COLLEGE),
      destinationLocationId: 'pu-college',
      destinationName: 'PU College',
    });

    expect(resolution.provider).toBe('combined');
    expect(resolution.mapboxAttempted).toBe(true);
    expect(resolution.mapboxFailure).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const route = resolution.route!;
    expect(route.source).toBe('campus-graph+mapbox');
    expect(route.coordinates[0]).toEqual(gpsOrigin);
    expect(route.coordinates[route.coordinates.length - 1]).toEqual(PU_COLLEGE.markerCoordinate);
    expect(route.steps[route.steps.length - 1].maneuverType).toBe('arrive');
    expect(formatMessage(resolution.message, 'en')).toContain('Mapbox walking directions for the section outside');
  });

  it('graph-to-Mapbox integration: uses the verified graph then a Mapbox connector when the destination has no verified access', async () => {
    const fetchMock = mockMapboxFetch();
    expect(CANTEEN.status).toBe('provisional_access_point');
    const resolution = await resolveWalkingRoute({
      origin: ll(LIBRARY),
      destination: ll(CANTEEN),
      originLocationId: 'library',
      destinationLocationId: 'canteen',
      destinationName: 'Canteen',
    });

    expect(resolution.provider).toBe('combined');
    expect(resolution.mapboxAttempted).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const requested = String((fetchMock.mock.calls[0] as unknown[])[0]);
    // Mapbox starts at a verified graph node and ends at the surveyed destination marker.
    const request = parseRequest(requested);
    expect(request.destination[0]).toBeCloseTo(CANTEEN.markerCoordinate[0], 5);
    expect(request.destination[1]).toBeCloseTo(CANTEEN.markerCoordinate[1], 5);

    const route = resolution.route!;
    expect(route.source).toBe('campus-graph+mapbox');
    expect(route.coordinates[0]).toEqual(LIBRARY.markerCoordinate);
    const end = route.coordinates[route.coordinates.length - 1];
    expect(end[0]).toBeCloseTo(CANTEEN.markerCoordinate[0], 5);
    expect(end[1]).toBeCloseTo(CANTEEN.markerCoordinate[1], 5);
    // Both providers contribute steps.
    expect(route.steps.some((step) => step.name === 'Verified CampusWay walkway')).toBe(true);
    expect(route.steps.some((step) => step.name === 'Campus Road')).toBe(true);
    expect(formatMessage(resolution.message, 'en')).toContain('verified CampusWay pedestrian graph on campus');
  });

  it('uses plain Mapbox walking directions for a destination outside the verified graph when no anchor is reachable', async () => {
    const fetchMock = mockMapboxFetch();
    const outsideOrigin: Coordinate = [12.95, 77.55];
    const resolution = await resolveWalkingRoute({
      origin: outsideOrigin,
      destination: ll(PU_COLLEGE),
      destinationLocationId: 'pu-college',
      destinationName: 'PU College',
    });

    expect(resolution.provider).toBe('mapbox');
    expect(resolution.graphStatus).toBe('origin_not_connected');
    expect(resolution.mapboxAttempted).toBe(true);
    expect(resolution.mapboxFailure).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(resolution.route?.source).toBe('mapbox');
    expect(resolution.message).toBeNull();
  });

  it('explains clearly when the destination access is provisional and Mapbox finds no route', async () => {
    mockMapboxFailure('NoRoute');
    const resolution = await resolveWalkingRoute({
      origin: ll(LIBRARY),
      destination: ll(CANTEEN),
      originLocationId: 'library',
      destinationLocationId: 'canteen',
      destinationName: 'Canteen',
    });

    expect(resolution.route).toBeNull();
    expect(resolution.provider).toBe('none');
    expect(resolution.graphStatus).toBe('destination_not_connected');
    expect(resolution.mapboxAttempted).toBe(true);
    expect(resolution.mapboxFailure).toBe('no_route');

    const english = formatMessage(resolution.message, 'en');
    expect(english).toContain('provisional');
    expect(english).toContain(`${Math.round(CANTEEN.nearestVerifiedGraphDistanceMeters)} m`);
    expect(english).toContain('No route is available right now');
    expect(english).toContain('Mapbox walking directions found no walking route');
    expect(formatMessage(resolution.message, 'hi')).not.toBe(english);
    expect(formatMessage(resolution.message, 'kn')).not.toBe(english);
  });

  it('explains an unverified access marker when the destination is disconnected and Mapbox fails', async () => {
    mockMapboxFailure('NoRoute');
    const resolution = await resolveWalkingRoute({
      origin: ll(LIBRARY),
      destination: ll(C_GROUND),
      originLocationId: 'library',
      destinationLocationId: 'c-ground',
    });
    expect(resolution.route).toBeNull();
    expect(resolution.graphStatus).toBe('destination_not_connected');
    const english = formatMessage(resolution.message, 'en');
    expect(english).toContain('manual verification is required');
    expect(english).toContain('no verified access connection');
  });

  it('reports a missing surveyed access point for a destination with no coordinate record', async () => {
    mockMapboxFailure('NoRoute');
    const resolution = await resolveWalkingRoute({
      origin: ll(LIBRARY),
      destination: [12.9, 77.5],
      originLocationId: 'library',
      destinationLocationId: 'academic-block-1',
    });
    expect(resolution.route).toBeNull();
    expect(resolution.graphStatus).toBe('destination_not_connected');
    expect(formatMessage(resolution.message, 'en')).toContain('No surveyed access point is recorded');
  });

  it('reports that the Main Gate is only reachable through an unverified GPS-gap segment', async () => {
    mockMapboxFailure('NoRoute');
    const resolution = await resolveWalkingRoute({
      origin: ll(LIBRARY),
      destination: ll(MAIN_GATE),
      originLocationId: 'library',
      destinationLocationId: 'main-gate',
    });
    expect(resolution.route).toBeNull();
    expect(resolution.graphStatus).toBe('destination_not_connected');
    expect(CANTEEN.status).not.toBe('surveyed_access_point');
    expect(MAIN_GATE.status).toBe('unverified_access_point');
    expect(formatMessage(resolution.message, 'en')).toContain('manual verification is required');
  });

  it('reports unsuitable Mapbox routes and an off-graph start', async () => {
    mockMapboxFetch({ distanceOverride: 50_000 });
    const resolution = await resolveWalkingRoute({
      origin: [12.95, 77.55],
      destination: ll(PU_COLLEGE),
      destinationLocationId: 'pu-college',
    });
    expect(resolution.route).toBeNull();
    expect(resolution.mapboxAttempted).toBe(true);
    expect(resolution.mapboxFailure).toBe('unsuitable');
    expect(resolution.graphStatus).toBe('origin_not_connected');
    const english = formatMessage(resolution.message, 'en');
    expect(english).toContain('could not find a suitable route within the campus endpoint and detour tolerances');
    expect(english).toContain('starting point could not be connected');
  });

  it('reports server errors as unavailable Mapbox directions', async () => {
    mockMapboxFailure('ServiceUnavailable', 503);
    const resolution = await resolveWalkingRoute({
      origin: [12.95, 77.55],
      destination: [12.951, 77.551],
    });
    expect(resolution.route).toBeNull();
    expect(resolution.graphStatus).toBe('origin_not_connected');
    expect(resolution.mapboxFailure).toBe('api_error');
    expect(formatMessage(resolution.message, 'en')).toContain(
      'Mapbox walking directions are unavailable right now'
    );
  });

  it('reroutes onto the verified graph after the user moves off the original route', async () => {
    mockMapboxFetch();
    // The user is now standing next to a verified node after leaving the original route.
    const node = PEDESTRIAN_GRAPH.nodes.find(
      (candidate) => candidate.verifiedDegree > 0 && candidate.id !== LIBRARY.graphNodeId
    )!;
    const offRouteOrigin: Coordinate = [node.latitude, node.longitude];
    const resolution = await resolveWalkingRoute({
      origin: offRouteOrigin,
      destination: ll(LIBRARY),
      destinationLocationId: 'library',
      destinationName: 'Library',
    });
    expect(resolution.provider).toBe('graph');
    expect(resolution.route?.source).toBe('campus-graph');
    expect(resolution.route?.coordinates[0]).toEqual(offRouteOrigin);
    expect(resolution.route?.coordinates[resolution.route!.coordinates.length - 1]).toEqual(
      LIBRARY.markerCoordinate
    );
    expect(resolution.route?.distanceMeters).toBeGreaterThan(0);
  });
});

describe('verified graph priority without Mapbox configured', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_MAPBOX_ACCESS_TOKEN', '');
  });

  it('still routes with the verified graph and marks Mapbox as not attempted', async () => {
    const resolution = await resolveWalkingRoute({
      origin: ll(LIBRARY),
      destination: ll(PU_COLLEGE),
      originLocationId: 'library',
      destinationLocationId: 'pu-college',
    });
    expect(resolution.provider).toBe('graph');
    expect(resolution.route?.source).toBe('campus-graph');
    expect(resolution.mapboxAttempted).toBe(false);
    expect(resolution.message).not.toBeNull();
  });

  it('explains missing Mapbox configuration together with a provisional destination', async () => {
    const resolution = await resolveWalkingRoute({
      origin: ll(LIBRARY),
      destination: ll(CANTEEN),
      originLocationId: 'library',
      destinationLocationId: 'canteen',
    });
    expect(resolution.route).toBeNull();
    expect(resolution.provider).toBe('none');
    expect(resolution.mapboxAttempted).toBe(false);
    expect(resolution.mapboxFailure).toBe('missing_token');
    const english = formatMessage(resolution.message, 'en');
    expect(english).toContain('Mapbox is not configured.');
    expect(english).toContain('provisional');
    expect(english).toContain('No route is available right now.');
  });

  it('explains a missing surveyed destination record when Mapbox is unavailable', async () => {
    const resolution = await resolveWalkingRoute({
      origin: ll(LIBRARY),
      destination: [12.9, 77.5],
      originLocationId: 'library',
      destinationLocationId: 'academic-block-1',
    });
    expect(resolution.route).toBeNull();
    expect(formatMessage(resolution.message, 'en')).toContain('No surveyed access point is recorded');
  });

  it('reports an off-graph GPS origin with missing Mapbox configuration', async () => {
    const resolution = await resolveWalkingRoute({
      origin: [12.95, 77.55],
      destination: ll(PU_COLLEGE),
      destinationLocationId: 'pu-college',
    });
    expect(resolution.route).toBeNull();
    expect(resolution.mapboxAttempted).toBe(false);
    expect(resolution.graphStatus).toBe('origin_not_connected');
    const english = formatMessage(resolution.message, 'en');
    expect(english).toContain('Mapbox is not configured.');
    expect(english).toContain('starting point could not be connected');
  });

  it('connects a live GPS origin near the verified network to the graph', async () => {
    const node = PEDESTRIAN_GRAPH.nodes.find(
      (candidate) => candidate.verifiedDegree > 0 && candidate.id === LIBRARY.graphNodeId
    )!;
    const nearby: Coordinate = [node.latitude + 0.00005, node.longitude + 0.00005];
    const resolution = await resolveWalkingRoute({
      origin: nearby,
      destination: ll(PU_COLLEGE),
      destinationLocationId: 'pu-college',
    });
    expect(resolution.provider).toBe('graph');
    expect(resolution.route?.source).toBe('campus-graph');
    expect(resolution.route?.coordinates[0]).toEqual(nearby);
  });
});

describe('route resolution invariants', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_MAPBOX_ACCESS_TOKEN', 'pk.test-token');
  });

  it('never reports a route without a provider and always returns a message on failure', async () => {
    mockMapboxFailure('NoRoute');
    const cases = [
      resolveWalkingRoute({
        origin: ll(LIBRARY),
        destination: ll(CANTEEN),
        originLocationId: 'library',
        destinationLocationId: 'canteen',
      }),
      resolveWalkingRoute({
        origin: ll(LIBRARY),
        destination: ll(C_GROUND),
        originLocationId: 'library',
        destinationLocationId: 'c-ground',
      }),
      resolveWalkingRoute({
        origin: [12.95, 77.55],
        destination: ll(PU_COLLEGE),
        destinationLocationId: 'pu-college',
      }),
    ];
    for (const resolution of await Promise.all(cases)) {
      if (resolution.route) {
        expect(resolution.provider).not.toBe('none');
      } else {
        expect(resolution.provider).toBe('none');
        expect(resolution.message).not.toBeNull();
        expect(formatMessage(resolution.message, 'en').length).toBeGreaterThan(20);
      }
    }
  });

  it('uses a graph-route provider path only when the destination has a verified access point', async () => {
    const routeable = PEDESTRIAN_GRAPH.accessPoints.filter((access) =>
      isRouteableAccessPoint(access)
    );
    expect(routeable.length).toBe(16);
    for (const access of routeable) {
      expect(access.status).toBe('surveyed_access_point');
      expect(access.graphNodeId).toBeTruthy();
      expect(access.accessLinkGeometry).not.toBeNull();
    }
  });
});
