import { describe, expect, it } from 'vitest';
import {
  ARRIVAL_RADIUS_METERS,
  evaluateRouteProgress,
  formatClockTime,
  formatDistance,
  formatWalkingTime,
  haversineMeters,
} from './geo';
import type { Coordinate, WalkingRoute, WalkingStep } from './types';

function makeStep(
  id: string,
  startDistanceMeters: number,
  distanceMeters: number,
  overrides: Partial<WalkingStep> = {}
): WalkingStep {
  return {
    id,
    instruction: 'Continue',
    name: 'Campus Road',
    distanceMeters,
    durationSeconds: Math.round(distanceMeters / 1.35),
    maneuverType: 'turn',
    maneuverModifier: 'straight',
    exitNumber: null,
    location: [12.9, 77.5],
    geometry: [[12.9, 77.5]],
    startDistanceMeters,
    startDurationSeconds: 0,
    ...overrides,
  };
}

function makeRoute(overrides: Partial<WalkingRoute> = {}): WalkingRoute {
  const coordinates: Coordinate[] = [
    [12.9, 77.5],
    [12.901, 77.5],
    [12.902, 77.5],
  ];
  return {
    id: 'test-route',
    source: 'mapbox',
    coordinates,
    distanceMeters: 222.64,
    durationSeconds: 165,
    steps: [
      makeStep('step-0', 0, 111.32, { maneuverType: 'depart', maneuverModifier: null }),
      makeStep('step-1', 111.32, 111.32, {
        maneuverType: 'arrive',
        maneuverModifier: null,
        distanceMeters: 0,
      }),
    ],
    origin: coordinates[0],
    destination: coordinates[coordinates.length - 1],
    ...overrides,
  };
}

describe('evaluateRouteProgress arrival detection', () => {
  it('does not report arrival at the route endpoint when the destination is far laterally', () => {
    // The route ends at [12.902, 77.5] but the real destination is ~65 m east.
    const route = makeRoute({ destination: [12.902, 77.5006] });
    const progress = evaluateRouteProgress(route, [12.902, 77.5], 10);

    expect(progress.remainingDistanceMeters).toBe(0);
    expect(progress.distanceFromRouteMeters).toBeLessThan(1);
    expect(haversineMeters([12.902, 77.5], route.destination)).toBeGreaterThan(50);
    expect(progress.isOffRoute).toBe(false);
    expect(progress.hasArrived).toBe(false);
  });

  it('does not report arrival while the user is off route even when standing on the destination', () => {
    const route = makeRoute({ destination: [12.901, 77.5004] });
    const progress = evaluateRouteProgress(route, [12.901, 77.5004], 10);

    expect(haversineMeters([12.901, 77.5004], route.destination)).toBe(0);
    expect(progress.distanceFromRouteMeters).toBeGreaterThan(35);
    expect(progress.isOffRoute).toBe(true);
    expect(progress.hasArrived).toBe(false);
  });

  it('reports arrival when on route and within the arrival radius of the destination', () => {
    const route = makeRoute();
    const progress = evaluateRouteProgress(route, [12.902, 77.50005], 10);

    expect(haversineMeters([12.902, 77.50005], route.destination)).toBeLessThan(
      ARRIVAL_RADIUS_METERS
    );
    expect(progress.isOffRoute).toBe(false);
    expect(progress.hasArrived).toBe(true);
  });

  it('requires real proximity rather than being just outside the arrival radius', () => {
    const route = makeRoute();
    const progress = evaluateRouteProgress(route, [12.902, 77.5003], 10);

    expect(haversineMeters([12.902, 77.5003], route.destination)).toBeGreaterThan(
      ARRIVAL_RADIUS_METERS
    );
    expect(progress.isOffRoute).toBe(false);
    expect(progress.hasArrived).toBe(false);
  });

  it('uses GPS accuracy to widen the off-route threshold up to a cap', () => {
    const route = makeRoute();
    const point: Coordinate = [12.9015, 77.5006];

    const strict = evaluateRouteProgress(route, point, 0);
    const generous = evaluateRouteProgress(route, point, 100);

    expect(strict.distanceFromRouteMeters).toBeGreaterThan(35);
    expect(strict.isOffRoute).toBe(true);
    expect(generous.distanceFromRouteMeters).toBeLessThan(80);
    expect(generous.isOffRoute).toBe(false);
  });
});

describe('evaluateRouteProgress route edges', () => {
  it('advances the current step and remaining distance as the user walks', () => {
    const route = makeRoute();
    const progress = evaluateRouteProgress(route, [12.901, 77.5], 10);

    expect(progress.progressFraction).toBeCloseTo(0.5, 2);
    expect(progress.currentStepIndex).toBe(1);
    expect(progress.nextStepIndex).toBeNull();
    expect(progress.remainingDistanceMeters).toBeCloseTo(111.32, 0);
    expect(progress.remainingDurationSeconds).toBeGreaterThan(0);
  });

  it('clamps progress and remaining distance beyond the route end without false arrival', () => {
    const route = makeRoute();
    const progress = evaluateRouteProgress(route, [12.903, 77.5], 10);

    expect(progress.alongRouteMeters).toBeCloseTo(route.distanceMeters, 3);
    expect(progress.remainingDistanceMeters).toBe(0);
    expect(progress.progressFraction).toBe(1);
    expect(progress.hasArrived).toBe(false);
    expect(progress.isOffRoute).toBe(true);
  });

  it('handles a zero-length route without throwing or producing NaN', () => {
    const route = makeRoute({
      coordinates: [
        [12.9, 77.5],
        [12.9, 77.5],
      ],
      distanceMeters: 0,
      durationSeconds: 0,
      steps: [],
      destination: [12.9, 77.5],
    });
    const progress = evaluateRouteProgress(route, [12.9, 77.5], 5);

    expect(progress.progressFraction).toBe(0);
    expect(progress.remainingDistanceMeters).toBe(0);
    expect(Number.isNaN(progress.distanceFromRouteMeters)).toBe(false);
    expect(progress.currentStep.maneuverType).toBe('depart');
    expect(progress.hasArrived).toBe(true);
  });

  it('keeps a user at the start of a rerouted route on route and not arrived', () => {
    const rerouted = makeRoute({
      origin: [12.905, 77.51],
      destination: [12.906, 77.51],
      coordinates: [
        [12.905, 77.51],
        [12.9055, 77.51],
        [12.906, 77.51],
      ],
      distanceMeters: 111.32,
      steps: [makeStep('reroute-step-0', 0, 111.32, { maneuverType: 'depart', maneuverModifier: null })],
    });
    const progress = evaluateRouteProgress(rerouted, [12.905, 77.51], 12);

    expect(progress.distanceFromRouteMeters).toBeLessThan(1);
    expect(progress.isOffRoute).toBe(false);
    expect(progress.hasArrived).toBe(false);
    expect(progress.progressFraction).toBe(0);
    expect(progress.remainingDistanceMeters).toBeCloseTo(111.32, 0);
  });

  it('handles an empty coordinate list without throwing', () => {
    const route = makeRoute({ coordinates: [], distanceMeters: 100, steps: [] });
    const progress = evaluateRouteProgress(route, [12.9, 77.5], 5);

    expect(progress.alongRouteMeters).toBe(0);
    expect(progress.progressFraction).toBe(0);
    expect(progress.hasArrived).toBe(false);
  });
});

describe('formatClockTime', () => {
  it('rounds total seconds before splitting minutes and seconds', () => {
    expect(formatClockTime(119.6)).toBe('2:00');
    expect(formatClockTime(59.5)).toBe('1:00');
    expect(formatClockTime(65)).toBe('1:05');
    expect(formatClockTime(3599.6)).toBe('60:00');
  });

  it('never produces invalid seconds like 1:60', () => {
    for (const value of [59.6, 119.7, 179.999, 599.5]) {
      const [, seconds] = formatClockTime(value).split(':').map(Number);
      expect(seconds).toBeGreaterThanOrEqual(0);
      expect(seconds).toBeLessThan(60);
    }
  });

  it('handles zero, negative and non-finite inputs', () => {
    expect(formatClockTime(0)).toBe('0:00');
    expect(formatClockTime(-12)).toBe('0:00');
    expect(formatClockTime(Number.NaN)).toBe('0:00');
    expect(formatClockTime(Number.POSITIVE_INFINITY)).toBe('0:00');
  });
});

describe('localized distance and time formatting', () => {
  it('formats distances in English, Hindi and Kannada', () => {
    expect(formatDistance(120)).toBe('120 m');
    expect(formatDistance(120, 'hi')).toBe('120 मीटर');
    expect(formatDistance(1500, 'kn')).toBe('1.5 ಕಿಲೋಮೀಟರ್');
    expect(formatDistance(12000, 'hi')).toBe('12 किलोमीटर');
  });

  it('formats walking times in English, Hindi and Kannada', () => {
    expect(formatWalkingTime(30)).toBe('< 1 min');
    expect(formatWalkingTime(30, 'hi')).toBe('< 1 मिनट');
    expect(formatWalkingTime(600, 'kn')).toBe('10 ನಿಮಿಷ');
    expect(formatWalkingTime(120, 'hi')).toBe('2 मिनट');
  });
});
