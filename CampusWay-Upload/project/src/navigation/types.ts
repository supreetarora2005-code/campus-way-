export type Coordinate = [number, number];
export type VoiceLanguage = 'en' | 'hi' | 'kn';
export type RouteSource = 'mapbox' | 'campus-graph';

export interface WalkingStep {
  id: string;
  instruction: string;
  name: string;
  distanceMeters: number;
  durationSeconds: number;
  maneuverType: string;
  maneuverModifier: string | null;
  exitNumber: number | null;
  location: Coordinate;
  geometry: Coordinate[];
  startDistanceMeters: number;
  startDurationSeconds: number;
}

export interface WalkingRoute {
  id: string;
  source: RouteSource;
  coordinates: Coordinate[];
  distanceMeters: number;
  durationSeconds: number;
  steps: WalkingStep[];
  origin: Coordinate;
  destination: Coordinate;
  destinationName?: string;
  snappedOrigin?: Coordinate;
  snappedDestination?: Coordinate;
  originSnapMeters?: number;
  destinationSnapMeters?: number;
  note?: string;
}

export interface UserPosition {
  coordinate: Coordinate;
  accuracyMeters: number;
  headingDegrees: number | null;
  speedMetersPerSecond: number | null;
  timestamp: number;
}

export interface RouteProgress {
  alongRouteMeters: number;
  distanceFromRouteMeters: number;
  remainingDistanceMeters: number;
  remainingDurationSeconds: number;
  progressFraction: number;
  currentStepIndex: number;
  nextStepIndex: number | null;
  currentStep: WalkingStep;
  nextStep: WalkingStep | null;
  distanceToNextStepMeters: number | null;
  hasArrived: boolean;
  isOffRoute: boolean;
  nearestPoint: Coordinate;
}

export type MapboxFailureCode =
  | 'missing_token'
  | 'no_route'
  | 'unsuitable'
  | 'network'
  | 'api_error';

export type FallbackReason =
  | 'no_verified_edges'
  | 'no_graph_route'
  | 'graph_endpoints_unavailable'
  | 'not_attempted';

export interface WalkingRouteResolution {
  route: WalkingRoute | null;
  message: string;
  mapboxAttempted: boolean;
  fallbackAttempted: boolean;
  fallbackReason: FallbackReason;
}
