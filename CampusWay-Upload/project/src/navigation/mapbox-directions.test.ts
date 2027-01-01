import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { haversineMeters } from './geo';
import {
  clearMapboxRouteCache,
  fetchMapboxWalkingRoute,
  isMapboxConfigured,
  MapboxDirectionsError,
  parseWalkingRoute,
} from './mapbox-directions';
import type { Coordinate } from './types';

const ORIGIN: Coordinate = [12.9, 77.5];
const DESTINATION: Coordinate = [12.901, 77.5005];

function mapboxPayload() {
  return {
    code: 'Ok',
    routes: [
      {
        distance: 180,
        duration: 130,
        geometry: {
          coordinates: [
            [77.5, 12.9],
            [77.5002, 12.9004],
            [77.5005, 12.901],
          ] as [number, number][],
        },
        legs: [
          {
            steps: [
              {
                distance: 90,
                duration: 65,
                name: 'Campus Road',
                instruction: 'Walk north',
                geometry: { coordinates: [[77.5, 12.9], [77.5002, 12.9004]] as [number, number][] },
                maneuver: { location: [77.5, 12.9] as [number, number], type: 'depart', modifier: 'straight' },
              },
              {
                distance: 90,
                duration: 65,
                name: 'Campus Road',
                instruction: 'Turn right',
                geometry: { coordinates: [[77.5002, 12.9004], [77.5005, 12.901]] as [number, number][] },
                maneuver: { location: [77.5002, 12.9004] as [number, number], type: 'turn', modifier: 'right' },
              },
            ],
          },
        ],
      },
    ],
    waypoints: [
      { location: [77.5, 12.9] as [number, number] },
      { location: [77.5005, 12.901] as [number, number] },
    ],
  };
}

function mockFetch(payload: unknown, ok = true) {
  const fetchMock = vi.fn(async () => ({
    ok,
    json: async () => payload,
  }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

beforeEach(() => {
  vi.stubEnv('VITE_MAPBOX_ACCESS_TOKEN', 'pk.test-token');
  clearMapboxRouteCache();
});

afterEach(() => {
  clearMapboxRouteCache();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('parseWalkingRoute', () => {
  it('parses a valid response into route coordinates, steps and metadata', () => {
    const route = parseWalkingRoute(ORIGIN, DESTINATION, mapboxPayload(), 'key-1');

    expect(route.source).toBe('mapbox');
    expect(route.coordinates).toEqual([
      [12.9, 77.5],
      [12.9004, 77.5002],
      [12.901, 77.5005],
    ]);
    expect(route.distanceMeters).toBe(180);
    expect(route.durationSeconds).toBe(130);
    expect(route.steps).toHaveLength(2);
    expect(route.steps[0].maneuverType).toBe('depart');
    expect(route.steps[1].startDistanceMeters).toBe(90);
    expect(route.steps[1].startDurationSeconds).toBe(65);
    expect(route.origin).toEqual(ORIGIN);
    expect(route.destination).toEqual(DESTINATION);
    expect(route.snappedOrigin).toEqual([12.9, 77.5]);
    expect(route.snappedDestination).toEqual([12.901, 77.5005]);
    expect(route.originSnapMeters).toBeCloseTo(0, 6);
    expect(route.destinationSnapMeters).toBeCloseTo(0, 6);
  });

  it('rejects a response with a non-Ok code', () => {
    expect(() =>
      parseWalkingRoute(ORIGIN, DESTINATION, { code: 'NoRoute', routes: [] }, 'key')
    ).toThrowError(MapboxDirectionsError);
    try {
      parseWalkingRoute(ORIGIN, DESTINATION, { code: 'NoRoute', routes: [] }, 'key');
    } catch (error) {
      expect((error as MapboxDirectionsError).code).toBe('no_route');
    }
  });

  it('rejects null or non-object responses without a TypeError', () => {
    for (const data of [null, undefined, 'invalid' as unknown as null]) {
      expect(() => parseWalkingRoute(ORIGIN, DESTINATION, data, 'key')).toThrowError(
        MapboxDirectionsError
      );
      try {
        parseWalkingRoute(ORIGIN, DESTINATION, data, 'key');
      } catch (error) {
        expect((error as MapboxDirectionsError).code).toBe('api_error');
      }
    }
  });

  it('treats an Ok response with no routes as no_route', () => {
    expect(() =>
      parseWalkingRoute(ORIGIN, DESTINATION, { code: 'Ok', routes: [] }, 'key')
    ).toThrowError(/no walking route/i);
  });

  it('handles malformed geometry without throwing a TypeError', () => {
    const malformed = {
      code: 'Ok',
      routes: [{ geometry: { coordinates: 'not-an-array' } }],
    };
    try {
      parseWalkingRoute(ORIGIN, DESTINATION, malformed as never, 'key');
      throw new Error('expected parseWalkingRoute to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(MapboxDirectionsError);
      expect((error as MapboxDirectionsError).code).toBe('no_route');
    }
  });

  it('filters invalid coordinate pairs and rejects when fewer than two valid points remain', () => {
    const malformed = {
      code: 'Ok',
      routes: [
        {
          geometry: {
            coordinates: [
              [77.5, 12.9],
              [77.51, 'bad'],
              [999, 12.9],
            ],
          },
        },
      ],
    };
    try {
      parseWalkingRoute(ORIGIN, DESTINATION, malformed as never, 'key');
      throw new Error('expected parseWalkingRoute to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(MapboxDirectionsError);
      expect((error as MapboxDirectionsError).code).toBe('no_route');
    }
  });

  it('creates synthetic depart and arrive steps when Mapbox returns no steps', () => {
    const payload = {
      code: 'Ok',
      routes: [
        {
          distance: 120,
          duration: 90,
          geometry: {
            coordinates: [
              [77.5, 12.9],
              [77.5005, 12.901],
            ],
          },
        },
      ],
      waypoints: [{ location: [77.5, 12.9] }, { location: [77.5005, 12.901] }],
    };
    const route = parseWalkingRoute(ORIGIN, DESTINATION, payload as never, 'synthetic');
    expect(route.steps).toHaveLength(2);
    expect(route.steps[0].maneuverType).toBe('depart');
    expect(route.steps[1].maneuverType).toBe('arrive');
    expect(route.steps[1].startDistanceMeters).toBe(120);
    expect(route.steps[0].distanceMeters).toBe(120);
  });

  it('ignores malformed step entries and non-numeric distances', () => {
    const payload = {
      code: 'Ok',
      routes: [
        {
          distance: 'unknown',
          duration: null,
          geometry: {
            coordinates: [
              [77.5, 12.9],
              [77.5005, 12.901],
            ],
          },
          legs: [
            {
              steps: [
                null,
                'not-a-step',
                { distance: 'far', duration: -5, maneuver: { type: 'turn' } },
                {
                  distance: 50,
                  duration: 40,
                  name: 'Road',
                  maneuver: { location: [77.5, 12.9], type: 'turn', modifier: 'left' },
                },
              ],
            },
          ],
        },
      ],
    };
    const route = parseWalkingRoute(ORIGIN, DESTINATION, payload as never, 'messy');
    expect(route.steps).toHaveLength(2);
    expect(route.steps[0].distanceMeters).toBe(0);
    expect(route.steps[1].distanceMeters).toBe(50);
    expect(route.steps[1].startDistanceMeters).toBe(0);
    expect(route.distanceMeters).toBe(50);
    expect(route.durationSeconds).toBe(40);
  });
});

describe('fetchMapboxWalkingRoute cache behavior', () => {
  it('reports missing configuration when the token is empty', async () => {
    vi.stubEnv('VITE_MAPBOX_ACCESS_TOKEN', '   ');
    expect(isMapboxConfigured()).toBe(false);
    await expect(fetchMapboxWalkingRoute(ORIGIN, DESTINATION)).rejects.toMatchObject({
      code: 'missing_token',
    });
  });

  it('does not share cached routes for nearby coordinates that collided at four decimals', async () => {
    const fetchMock = mockFetch(mapboxPayload());
    const originA: Coordinate = [12.90001, 77.50001];
    const destinationA: Coordinate = [12.90101, 77.50101];
    const originB: Coordinate = [12.90002, 77.50002];
    const destinationB: Coordinate = [12.90102, 77.50102];

    const routeA = await fetchMapboxWalkingRoute(originA, destinationA);
    const routeB = await fetchMapboxWalkingRoute(originB, destinationB);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(routeA.origin).toEqual(originA);
    expect(routeA.destination).toEqual(destinationA);
    expect(routeB.origin).toEqual(originB);
    expect(routeB.destination).toEqual(destinationB);
    expect(routeA.id).not.toBe(routeB.id);
  });

  it('rebuilds origin, destination and snap metadata for the current request on cache hits', async () => {
    const fetchMock = mockFetch({
      ...mapboxPayload(),
      waypoints: [
        { location: [77.5001, 12.9001] },
        { location: [77.5011, 12.9011] },
      ],
    });
    const originA: Coordinate = [12.9000001, 77.5000001];
    const destinationA: Coordinate = [12.9010001, 77.5010001];
    const originB: Coordinate = [12.9000004, 77.5000004];
    const destinationB: Coordinate = [12.9010004, 77.5010004];

    const routeA = await fetchMapboxWalkingRoute(originA, destinationA);
    const routeB = await fetchMapboxWalkingRoute(originB, destinationB);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(routeA.origin).toEqual(originA);
    expect(routeA.destination).toEqual(destinationA);
    expect(routeB.origin).toEqual(originB);
    expect(routeB.destination).toEqual(destinationB);
    expect(routeB.snappedOrigin).toEqual([12.9001, 77.5001]);
    expect(routeB.snappedDestination).toEqual([12.9011, 77.5011]);
    expect(routeB.originSnapMeters).toBeCloseTo(
      haversineMeters(originB, [12.9001, 77.5001]),
      6
    );
    expect(routeB.destinationSnapMeters).toBeCloseTo(
      haversineMeters(destinationB, [12.9011, 77.5011]),
      6
    );
    expect(routeB.originSnapMeters).toBeLessThan(routeA.originSnapMeters ?? 0);
  });

  it('maps a NoRoute response to a no_route error and does not cache it', async () => {
    const fetchMock = mockFetch({ code: 'NoRoute', message: 'No route found' }, false);

    await expect(fetchMapboxWalkingRoute(ORIGIN, DESTINATION)).rejects.toMatchObject({
      code: 'no_route',
    });
    await expect(fetchMapboxWalkingRoute(ORIGIN, DESTINATION)).rejects.toMatchObject({
      code: 'no_route',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('maps rejected tokens and server failures to api_error', async () => {
    mockFetch({ code: 'Unauthorized', message: 'Not Authorized - Invalid Token' }, false);
    await expect(fetchMapboxWalkingRoute(ORIGIN, DESTINATION)).rejects.toMatchObject({
      code: 'api_error',
    });
  });

  it('maps unreadable JSON bodies to api_error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => {
          throw new Error('invalid json');
        },
      }))
    );
    await expect(fetchMapboxWalkingRoute(ORIGIN, DESTINATION)).rejects.toMatchObject({
      code: 'api_error',
    });
  });

  it('maps network failures to network', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      })
    );
    await expect(fetchMapboxWalkingRoute(ORIGIN, DESTINATION)).rejects.toMatchObject({
      code: 'network',
    });
  });
});
