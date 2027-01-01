export interface BuildOptions {
  simplifyToleranceMeters: number;
  snapToleranceMeters: number;
  maxSampleGapSeconds: number;
  maxWalkingSpeedMps: number;
  maxAcceptableHdop: number;
  maxStepMeters: number;
  accessOnPathMeters: number;
  accessProvisionalMeters: number;
  stationaryRadiusMeters: number;
  stationaryMinSeconds: number;
  stationaryMinSamples: number;
  junctionReviewSpreadMeters: number;
}

export interface SurveySample {
  index: number;
  lat: number;
  lon: number;
  timeMs: number | null;
  hdop: number | null;
  elevationMeters: number | null;
}

export interface SurveyWaypoint {
  lat: number;
  lon: number;
  name: string | null;
  timeMs: number | null;
}

export interface ClassifiedSegment {
  fromSample: number;
  toSample: number;
  distanceMeters: number;
  dtSeconds: number | null;
  speedMps: number | null;
  issues: string[];
}

export interface StationaryStop {
  fromSample: number;
  toSample: number;
  sampleCount: number;
  durationSeconds: number;
  latitude: number;
  longitude: number;
}

export interface SurveyLocationInput {
  id: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
}

export interface GraphBuildOutput {
  graph: {
    schemaVersion: number;
    coordinateReferenceSystem: string;
    generatedFrom: string;
    verificationPolicy: Record<string, unknown>;
    nodes: Array<Record<string, unknown>>;
    edges: Array<Record<string, unknown>>;
    accessPoints: Array<Record<string, unknown>>;
    stats: Record<string, number>;
  };
  report: {
    schemaVersion: number;
    title: string;
    generatedFrom: string;
    policy: Record<string, unknown>;
    stats: Record<string, number>;
    gpsGaps: Array<Record<string, unknown>>;
    stationaryStops: StationaryStop[];
    unverifiedSegments: Array<Record<string, unknown>>;
    suspiciousIntersections: Array<Record<string, unknown>>;
    verifiedComponents: Array<Record<string, unknown>>;
    disconnectedComponents: Array<Record<string, unknown>>;
    missingConnections: Array<Record<string, unknown>>;
    destinationAudit: Array<Record<string, unknown>>;
    surveyLimitations: string[];
  };
  samples: SurveySample[];
  keptIndices: number[];
  accessPoints: Array<Record<string, unknown>>;
}

export const BUILD_OPTIONS: Readonly<BuildOptions>;

export function haversineMeters(a: [number, number], b: [number, number]): number;
export function parseTrackGpx(xml: string): SurveySample[];
export function parseWaypointsGpx(xml: string): SurveyWaypoint[];
export function classifySegments(
  samples: SurveySample[],
  options?: BuildOptions
): { segments: ClassifiedSegment[]; gaps: ClassifiedSegment[] };
export function detectStationaryStops(
  samples: SurveySample[],
  options?: BuildOptions
): StationaryStop[];
export function simplifySampleIndices(samples: SurveySample[], toleranceMeters: number): number[];
export function buildPedestrianGraphData(input: {
  trackXml: string;
  markersXml: string;
  locations: SurveyLocationInput[];
  options?: BuildOptions;
}): GraphBuildOutput;
export function renderMarkdownReport(report: GraphBuildOutput['report']): string;
export function runBuild(options?: { writeFiles?: boolean }): {
  graph: GraphBuildOutput['graph'];
  report: GraphBuildOutput['report'];
};
