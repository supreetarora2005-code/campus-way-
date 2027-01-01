import type { Coordinate, RouteProgress, VoiceLanguage, WalkingRoute, WalkingStep } from './types';

const EARTH_RADIUS_METERS = 6_371_008.8;
export const ARRIVAL_RADIUS_METERS = 20;
const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
const toDegrees = (radians: number) => (radians * 180) / Math.PI;
const clamp = (value: number, minimum: number, maximum: number) => Math.min(maximum, Math.max(minimum, value));

export function haversineMeters(start: Coordinate, end: Coordinate): number {
  const latitudeDelta = toRadians(end[0] - start[0]);
  const longitudeDelta = toRadians(end[1] - start[1]);
  const startLatitude = toRadians(start[0]);
  const endLatitude = toRadians(end[0]);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(startLatitude) * Math.cos(endLatitude) * Math.sin(longitudeDelta / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(haversine)));
}

export function bearingDegrees(start: Coordinate, end: Coordinate): number {
  const startLatitude = toRadians(start[0]);
  const endLatitude = toRadians(end[0]);
  const longitudeDelta = toRadians(end[1] - start[1]);
  const y = Math.sin(longitudeDelta) * Math.cos(endLatitude);
  const x =
    Math.cos(startLatitude) * Math.sin(endLatitude) -
    Math.sin(startLatitude) * Math.cos(endLatitude) * Math.cos(longitudeDelta);
  return (toDegrees(Math.atan2(y, x)) + 360) % 360;
}

export function normalizeBearingDelta(delta: number): number {
  let normalized = delta;
  while (normalized > 180) normalized -= 360;
  while (normalized < -180) normalized += 360;
  return normalized;
}

function unitLabel(language: VoiceLanguage, english: string, hindi: string, kannada: string): string {
  if (language === 'hi') return hindi;
  if (language === 'kn') return kannada;
  return english;
}

export function formatDistance(meters: number, language: VoiceLanguage = 'en'): string {
  if (!Number.isFinite(meters)) return '—';
  const safeMeters = Math.max(0, meters);
  if (safeMeters < 1000) {
    const unit = unitLabel(language, 'm', 'मीटर', 'ಮೀಟರ್');
    return `${Math.round(safeMeters)} ${unit}`;
  }
  const unit = unitLabel(language, 'km', 'किलोमीटर', 'ಕಿಲೋಮೀಟರ್');
  return `${(safeMeters / 1000).toFixed(safeMeters >= 10_000 ? 0 : 1)} ${unit}`;
}

export function formatWalkingTime(seconds: number, language: VoiceLanguage = 'en'): string {
  const minute = unitLabel(language, 'min', 'मिनट', 'ನಿಮಿಷ');
  if (!Number.isFinite(seconds) || seconds < 60) return `< 1 ${minute}`;
  return `${Math.max(1, Math.round(seconds / 60))} ${minute}`;
}

export function formatClockTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '0:00';
  const roundedTotalSeconds = Math.round(totalSeconds);
  const minutes = Math.floor(roundedTotalSeconds / 60);
  const seconds = roundedTotalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

interface SegmentProjection {
  point: Coordinate;
  distanceMeters: number;
  fraction: number;
}

export function projectPointToSegment(point: Coordinate, start: Coordinate, end: Coordinate): SegmentProjection {
  const referenceLatitude = toRadians((start[0] + end[0] + point[0]) / 3);
  const metersPerDegreeLatitude = 111_320;
  const metersPerDegreeLongitude = Math.max(1, 111_320 * Math.cos(referenceLatitude));
  const project = (coordinate: Coordinate) => ({
    x: (coordinate[1] - start[1]) * metersPerDegreeLongitude,
    y: (coordinate[0] - start[0]) * metersPerDegreeLatitude,
  });

  const endPoint = project(end);
  const targetPoint = project(point);
  const lengthSquared = endPoint.x ** 2 + endPoint.y ** 2;
  const fraction = lengthSquared
    ? clamp((targetPoint.x * endPoint.x + targetPoint.y * endPoint.y) / lengthSquared, 0, 1)
    : 0;
  const nearestPoint: Coordinate = [
    start[0] + (endPoint.y * fraction) / metersPerDegreeLatitude,
    start[1] + (endPoint.x * fraction) / metersPerDegreeLongitude,
  ];

  return {
    point: nearestPoint,
    distanceMeters: haversineMeters(point, nearestPoint),
    fraction,
  };
}

export interface RouteProjection {
  nearestPoint: Coordinate;
  distanceFromRouteMeters: number;
  alongRouteMeters: number;
  geometryLengthMeters: number;
}

export function projectPointToRoute(route: WalkingRoute, point: Coordinate): RouteProjection {
  const coordinates = route.coordinates;
  if (coordinates.length === 0) {
    return {
      nearestPoint: point,
      distanceFromRouteMeters: 0,
      alongRouteMeters: 0,
      geometryLengthMeters: 0,
    };
  }
  if (coordinates.length === 1) {
    return {
      nearestPoint: coordinates[0],
      distanceFromRouteMeters: haversineMeters(point, coordinates[0]),
      alongRouteMeters: 0,
      geometryLengthMeters: 0,
    };
  }

  let cumulativeDistance = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  let bestPoint = coordinates[0];
  let bestAlong = 0;

  for (let index = 1; index < coordinates.length; index += 1) {
    const segmentStart = coordinates[index - 1];
    const segmentEnd = coordinates[index];
    const segmentLength = haversineMeters(segmentStart, segmentEnd);
    if (segmentLength > 0) {
      const projection = projectPointToSegment(point, segmentStart, segmentEnd);
      if (projection.distanceMeters < bestDistance) {
        bestDistance = projection.distanceMeters;
        bestPoint = projection.point;
        bestAlong = cumulativeDistance + projection.fraction * segmentLength;
      }
      cumulativeDistance += segmentLength;
    }
  }

  const scaledAlong =
    cumulativeDistance > 0 ? (bestAlong / cumulativeDistance) * route.distanceMeters : 0;

  return {
    nearestPoint: bestPoint,
    distanceFromRouteMeters: Number.isFinite(bestDistance) ? bestDistance : 0,
    alongRouteMeters: clamp(scaledAlong, 0, route.distanceMeters),
    geometryLengthMeters: cumulativeDistance,
  };
}

function getSteps(route: WalkingRoute): WalkingStep[] {
  if (route.steps.length > 0) return route.steps;
  return [
    {
      id: `${route.id}-synthetic-step-0`,
      instruction: 'Continue toward your destination',
      name: '',
      distanceMeters: route.distanceMeters,
      durationSeconds: route.durationSeconds,
      maneuverType: 'depart',
      maneuverModifier: null,
      exitNumber: null,
      location: route.coordinates[0] ?? route.origin,
      geometry: route.coordinates,
      startDistanceMeters: 0,
      startDurationSeconds: 0,
    },
  ];
}

export function evaluateRouteProgress(
  route: WalkingRoute,
  coordinate: Coordinate,
  accuracyMeters = 0
): RouteProgress {
  const projection = projectPointToRoute(route, coordinate);
  const along = projection.alongRouteMeters;
  const remainingDistance = Math.max(0, route.distanceMeters - along);
  const progressFraction =
    route.distanceMeters > 0 ? clamp(along / route.distanceMeters, 0, 1) : 0;
  const steps = getSteps(route);

  let currentStepIndex = 0;
  for (let index = 0; index < steps.length; index += 1) {
    if (along + 0.5 >= steps[index].startDistanceMeters) currentStepIndex = index;
    else break;
  }

  const currentStep = steps[currentStepIndex];
  const nextStepIndex = currentStepIndex + 1 < steps.length ? currentStepIndex + 1 : null;
  const nextStep = nextStepIndex === null ? null : steps[nextStepIndex];
  const distanceToNextStep = nextStep
    ? Math.max(0, nextStep.startDistanceMeters - along)
    : remainingDistance;

  const elapsedInStep = Math.max(0, along - currentStep.startDistanceMeters);
  const stepFraction =
    currentStep.distanceMeters > 0
      ? clamp(elapsedInStep / currentStep.distanceMeters, 0, 1)
      : 1;
  const elapsedDuration =
    currentStep.startDurationSeconds + stepFraction * currentStep.durationSeconds;
  const remainingDuration = Math.max(0, route.durationSeconds - elapsedDuration);

  const offRouteThreshold = Math.max(35, Math.min(80, accuracyMeters * 1.5));
  const isOffRoute = projection.distanceFromRouteMeters > offRouteThreshold;
  // Arrival requires real proximity to the destination while still on the route;
  // being projected onto the route endpoint alone is not proof of arrival.
  const destinationDistance = haversineMeters(coordinate, route.destination);
  const hasArrived = !isOffRoute && destinationDistance <= ARRIVAL_RADIUS_METERS;

  return {
    alongRouteMeters: along,
    distanceFromRouteMeters: projection.distanceFromRouteMeters,
    remainingDistanceMeters: remainingDistance,
    remainingDurationSeconds: remainingDuration,
    progressFraction,
    currentStepIndex,
    nextStepIndex,
    currentStep,
    nextStep,
    distanceToNextStepMeters: distanceToNextStep,
    hasArrived,
    isOffRoute,
    nearestPoint: projection.nearestPoint,
  };
}
