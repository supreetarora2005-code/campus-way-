import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAMPUSWAY_GRAPH, type VerifiedPedestrianEdge } from '@/data/campusway-navigation';
import { formatMessage } from '@/i18n/translations';
import { clearMapboxRouteCache } from './mapbox-directions';
import { resolveWalkingRoute } from './route-service';
import type { Coordinate, WalkingRouteResolution } from './types';

const ORIGIN: Coordinate = [12.9, 77.5];
const DESTINATION: Coordinate = [12.901, 77.5005];

const TEST_EDGE: VerifiedPedestrianEdge = {
  id: 'test-verified-edge-1',
  from: 'location:test-origin',
  to: 'location:test-destination',
  distanceMeters: 150,
  status: 'verified_pedestrian_edge',
  routingEligible: true,
  geometry: [
    [12.9, 77.5],
    [12.9006, 77.5004],
    [12.901, 77.5008],
  ],
};

function mapboxPayload(distance = 180) {
  return {
    code: 'Ok',
    routes: [
      {
        distance,
        duration: 130,
        geometry: {
          coordinates: [
            [77.5, 12.9],
            [77.5002, 12.9004],
            [77.5005, 12.901],
          ],
        },
        legs: [
          {
            steps: [
              {
                distance,
                duration: 130,
                name: 'Campus Road',
                instruction: 'Walk north',
                geometry: { coordinates: [[77.5, 12.9], [77.5005, 12.901]] },
                maneuver: { location: [77.5, 12.9], type: 'depart' },
              },
            ],
          },
        ],
      },
    ],
    waypoints: [
      { location: [77.5, 12.9] },
      { location: [77.5005, 12.901] },
    ],
  };
}

function mockFetch(payload: unknown, ok = true) {
  const fetchMock = vi.fn(async () => ({ ok, json: async () => payload }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function expectConsistentResolution(resolution: WalkingRouteResolution) {
  switch (resolution.fallbackStatus) {
    case 'not_attempted':
      expect(resolution.fallbackAttempted).toBe(false);
      expect(resolution.route?.source).toBe('mapbox');
      expect(resolution.message).toBeNull();
      break;
    case 'graph_used':
      expect(resolution.fallbackAttempted).toBe(true);
      expect(resolution.route?.source).toBe('campus-graph');
      expect(resolution.message).not.toBeNull();
      break;
    case 'no_verified_edges':
    case 'no_graph_route':
      expect(resolution.fallbackAttempted).toBe(true);
      expect(resolution.route).toBeNull();
      expect(resolution.message).not.toBeNull();
      break;
    case 'graph_endpoints_unavailable':
      expect(resolution.fallbackAttempted).toBe(false);
      expect(resolution.route).toBeNull();
      expect(resolution.message).not.toBeNull();
      break;
  }
}

let originalEdgeCount = 0;

beforeEach(() => {
  clearMapboxRouteCache();
  originalEdgeCount = CAMPUSWAY_GRAPH.verifiedPedestrianEdges.length;
});

afterEach(() => {
  CAMPUSWAY_GRAPH.verifiedPedestrianEdges.length = originalEdgeCount;
  clearMapboxRouteCache();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('resolveWalkingRoute with Mapbox configured', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_MAPBOX_ACCESS_TOKEN', 'pk.test-token');
  });

  it('uses a suitable Mapbox route and marks the graph fallback as not attempted', async () => {
    mockFetch(mapboxPayload());
    const resolution = await resolveWalkingRoute({
      origin: ORIGIN,
      destination: DESTINATION,
      originLocationId: 'library',
      destinationLocationId: 'canteen',
      destinationName: 'Canteen',
    });

    expect(resolution.route?.source).toBe('mapbox');
    expect(resolution.route?.destinationName).toBe('Canteen');
    expect(resolution.mapboxAttempted).toBe(true);
    expect(resolution.fallbackAttempted).toBe(false);
    expect(resolution.fallbackStatus).toBe('not_attempted');
    expect(resolution.message).toBeNull();
    expectConsistentResolution(resolution);
  });

  it('explains that Mapbox is the only available provider when the graph has no verified edges', async () => {
    expect(CAMPUSWAY_GRAPH.verifiedPedestrianEdges).toHaveLength(0);
    mockFetch({ code: 'NoRoute', message: 'No route found' }, false);

    const resolution = await resolveWalkingRoute({
      origin: ORIGIN,
      destination: DESTINATION,
      originLocationId: 'library',
      destinationLocationId: 'canteen',
      destinationName: 'Canteen',
    });

    expect(resolution.route).toBeNull();
    expect(resolution.mapboxAttempted).toBe(true);
    expect(resolution.fallbackAttempted).toBe(true);
    expect(resolution.fallbackStatus).toBe('no_verified_edges');
    expectConsistentResolution(resolution);

    const english = formatMessage(resolution.message, 'en');
    expect(english).toContain('no verified pedestrian edges');
    expect(english).toContain('Mapbox is currently the only available routing provider');
    expect(english).toContain('No route is available right now');

    const hindi = formatMessage(resolution.message, 'hi');
    expect(hindi).not.toBe(english);
    expect(hindi).toContain('कोई मार्ग उपलब्ध नहीं है');

    const kannada = formatMessage(resolution.message, 'kn');
    expect(kannada).not.toBe(english);
    expect(kannada).toContain('ಯಾವುದೇ ಮಾರ್ಗ ಲಭ್ಯವಿಲ್ಲ');
  });

  it('reports an unsuitable Mapbox route with graph endpoint guidance when GPS is the origin', async () => {
    mockFetch(mapboxPayload(50_000));

    const resolution = await resolveWalkingRoute({
      origin: ORIGIN,
      destination: DESTINATION,
      destinationLocationId: 'canteen',
      destinationName: 'Canteen',
    });

    expect(resolution.route).toBeNull();
    expect(resolution.fallbackAttempted).toBe(false);
    expect(resolution.fallbackStatus).toBe('graph_endpoints_unavailable');
    expectConsistentResolution(resolution);

    const english = formatMessage(resolution.message, 'en');
    expect(english).toContain('suitable route within the campus endpoint and detour tolerances');
    expect(english).toContain('live GPS cannot enter the verified CampusWay graph');
  });

  it('reports server errors as unavailable Mapbox directions', async () => {
    mockFetch({ code: 'ServiceUnavailable', message: 'Service Unavailable' }, false);

    const resolution = await resolveWalkingRoute({
      origin: ORIGIN,
      destination: DESTINATION,
    });

    expect(resolution.fallbackStatus).toBe('graph_endpoints_unavailable');
    expectConsistentResolution(resolution);
    expect(formatMessage(resolution.message, 'en')).toContain(
      'Mapbox walking directions are unavailable right now'
    );
  });
});

describe('resolveWalkingRoute without Mapbox configured', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_MAPBOX_ACCESS_TOKEN', '');
  });

  it('reports the missing token and unavailable graph endpoints', async () => {
    const resolution = await resolveWalkingRoute({ origin: ORIGIN, destination: DESTINATION });

    expect(resolution.route).toBeNull();
    expect(resolution.mapboxAttempted).toBe(false);
    expect(resolution.fallbackAttempted).toBe(false);
    expect(resolution.fallbackStatus).toBe('graph_endpoints_unavailable');
    expectConsistentResolution(resolution);

    const english = formatMessage(resolution.message, 'en');
    expect(english).toContain('Mapbox is not configured.');
    expect(english).toContain('No route is available right now.');
  });

  it('does not invent graph edges and reports the zero-verified-edge graph as unavailable', async () => {
    expect(CAMPUSWAY_GRAPH.verifiedPedestrianEdges).toHaveLength(0);
    const resolution = await resolveWalkingRoute({
      origin: ORIGIN,
      destination: DESTINATION,
      originLocationId: 'library',
      destinationLocationId: 'canteen',
    });

    expect(resolution.route).toBeNull();
    expect(resolution.fallbackAttempted).toBe(true);
    expect(resolution.fallbackStatus).toBe('no_verified_edges');
    expectConsistentResolution(resolution);
    expect(formatMessage(resolution.message, 'en')).toContain(
      'The verified CampusWay pedestrian graph has no verified pedestrian edges yet'
    );
    expect(CAMPUSWAY_GRAPH.verifiedPedestrianEdges).toHaveLength(0);
  });

  it('uses the graph fallback with graph_used when valid verified edges are available', async () => {
    CAMPUSWAY_GRAPH.verifiedPedestrianEdges.push(TEST_EDGE);

    const resolution = await resolveWalkingRoute({
      origin: [12.9, 77.5],
      destination: [12.901, 77.5008],
      originLocationId: 'test-origin',
      destinationLocationId: 'test-destination',
      destinationName: 'Test Destination',
    });

    expect(resolution.route?.source).toBe('campus-graph');
    expect(resolution.route?.destinationName).toBe('Test Destination');
    expect(resolution.route?.distanceMeters).toBe(150);
    expect(resolution.route?.coordinates).toEqual(TEST_EDGE.geometry);
    expect(resolution.route?.steps.map((step) => step.maneuverType)).toEqual(['depart', 'arrive']);
    expect(resolution.mapboxAttempted).toBe(false);
    expect(resolution.fallbackAttempted).toBe(true);
    expect(resolution.fallbackStatus).toBe('graph_used');
    expectConsistentResolution(resolution);

    expect(formatMessage(resolution.message, 'en')).toBe(
      'Mapbox is not configured; using the verified CampusWay pedestrian graph. Only verified edges are used.'
    );
    expect(formatMessage(resolution.message, 'hi')).not.toBe(
      formatMessage(resolution.message, 'en')
    );
  });

  it('reports no_graph_route when verified edges exist but do not connect the endpoints', async () => {
    CAMPUSWAY_GRAPH.verifiedPedestrianEdges.push(TEST_EDGE);

    const resolution = await resolveWalkingRoute({
      origin: ORIGIN,
      destination: DESTINATION,
      originLocationId: 'library',
      destinationLocationId: 'canteen',
    });

    expect(resolution.route).toBeNull();
    expect(resolution.fallbackStatus).toBe('no_graph_route');
    expectConsistentResolution(resolution);
    expect(formatMessage(resolution.message, 'en')).toContain(
      'does not connect these endpoints'
    );
  });
});
