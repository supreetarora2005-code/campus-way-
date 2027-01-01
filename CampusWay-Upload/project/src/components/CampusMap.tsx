import { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import type { CampuswayLocation } from '@/data/campusway-navigation';
import { CAMPUSWAY_SURVEY_TRACE } from '@/data/campusway-navigation';
import { getCategoryName, type VerifiedCampusLocation } from '@/data/verified-campus';
import { getCampuswayCategoryName } from '@/data/campusway-navigation';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { useLanguage } from '@/i18n/LanguageContext';
import type { RouteSource } from '@/navigation/types';
import GraphInspector from './GraphInspector';

type MapLocation = CampuswayLocation | VerifiedCampusLocation;

function getCategoryLabel(location: MapLocation, language: Parameters<typeof getCategoryName>[1]) {
  return typeof location.category === 'string'
    ? getCampuswayCategoryName(location.category, language)
    : getCategoryName(location.category, language);
}

function getPinNote(location: MapLocation, translate: (key: string) => string) {
  return 'coordinateStatus' in location
    ? translate('map.pinSurveyNote')
    : translate('map.pinVerifiedNote');
}

export type MapPoint = [number, number];

export interface CampusMapProps {
  locations: MapLocation[];
  highlightedId?: string | null;
  selectedStartId?: string | null;
  userLocation?: MapPoint | null;
  userHeadingDegrees?: number | null;
  route?: MapPoint[] | null;
  routeSource?: RouteSource | null;
  navigationActive?: boolean;
  showSurveyTrace?: boolean;
  recenterToken?: number;
  onSelectLocation?: (location: VerifiedCampusLocation) => void;
  onSelectSurveyLocation?: (location: CampuswayLocation) => void;
}

type MapViewMode = '2d' | '3d';

const MAP_STYLE = 'mapbox://styles/mapbox/light-v11';
const ROUTE_SOURCE_ID = 'campusway-route';
const ROUTE_CASING_LAYER_ID = 'campusway-route-casing';
const ROUTE_LAYER_ID = 'campusway-route-line';
const TRACE_SOURCE_ID = 'campusway-survey-trace';
const TRACE_LAYER_ID = 'campusway-survey-trace-line';
const BUILDINGS_LAYER_ID = 'campusway-3d-buildings';
const DEM_SOURCE_ID = 'campusway-dem';
const ROUTE_COLOR = '#0f766e';
const ROUTE_GRAPH_COLOR = '#115e59';
const ROUTE_COMBINED_COLOR = '#0e7490';

const MAPBOX_TOKEN = (import.meta.env.VITE_MAPBOX_ACCESS_TOKEN ?? '').trim();

const tracePositions = CAMPUSWAY_SURVEY_TRACE as MapPoint[];
const initialTracePoint = tracePositions[0] ?? [12.902, 77.519];
const traceExtent = tracePositions.reduce(
  (extent, position) => ({
    minLat: Math.min(extent.minLat, position[0]),
    maxLat: Math.max(extent.maxLat, position[0]),
    minLon: Math.min(extent.minLon, position[1]),
    maxLon: Math.max(extent.maxLon, position[1]),
  }),
  {
    minLat: initialTracePoint[0],
    maxLat: initialTracePoint[0],
    minLon: initialTracePoint[1],
    maxLon: initialTracePoint[1],
  }
);
const traceBounds: [[number, number], [number, number]] = [
  [traceExtent.minLon, traceExtent.minLat],
  [traceExtent.maxLon, traceExtent.maxLat],
];
const campusCenter: [number, number] = [(traceExtent.minLon + traceExtent.maxLon) / 2, (traceExtent.minLat + traceExtent.maxLat) / 2];

interface LineFeatureCollection {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    properties: Record<string, string | number>;
    geometry: { type: 'LineString'; coordinates: [number, number][] };
  }>;
}

function emptyFeatureCollection(): LineFeatureCollection {
  return { type: 'FeatureCollection', features: [] };
}

function lineFeatureCollection(
  coordinates: MapPoint[] | null | undefined,
  properties: Record<string, string | number> = {}
): LineFeatureCollection {
  if (!coordinates || coordinates.length < 2) return emptyFeatureCollection();
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties,
        geometry: {
          type: 'LineString',
          coordinates: coordinates.map(([latitude, longitude]) => [longitude, latitude]),
        },
      },
    ],
  };
}

function surveyTraceFeature(): LineFeatureCollection {
  return lineFeatureCollection(tracePositions, { kind: 'provisional_survey_trace' });
}

// Terrain and building extrusions are only needed after the user opens 3D mode,
// so both are added on demand instead of during initial map load.
function ensureThreeDimensionalLayers(map: mapboxgl.Map): void {
  if (!map.getSource(DEM_SOURCE_ID)) {
    map.addSource(DEM_SOURCE_ID, {
      type: 'raster-dem',
      url: 'mapbox://mapbox.mapbox-terrain-dem-v1',
      tileSize: 512,
      maxzoom: 14,
    });
  }

  if (!map.getLayer(BUILDINGS_LAYER_ID) && map.getSource('composite')) {
    map.addLayer({
      id: BUILDINGS_LAYER_ID,
      source: 'composite',
      'source-layer': 'building',
      filter: ['==', ['geometry-type'], 'Polygon'],
      type: 'fill-extrusion',
      minzoom: 15,
      layout: { visibility: 'visible' },
      paint: {
        'fill-extrusion-color': '#b9c9da',
        'fill-extrusion-height': [
          'interpolate',
          ['linear'],
          ['zoom'],
          15,
          0,
          15.1,
          ['coalesce', ['get', 'height'], 12],
        ],
        'fill-extrusion-base': [
          'interpolate',
          ['linear'],
          ['zoom'],
          15,
          0,
          15.1,
          ['coalesce', ['get', 'min_height'], 0],
        ],
        'fill-extrusion-opacity': 0.68,
      },
    });
  }
}

interface MarkerRecord {
  marker: mapboxgl.Marker;
  labelEl: HTMLSpanElement;
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  cleanup: () => void;
}

export default function CampusMap({
  locations,
  highlightedId,
  selectedStartId,
  userLocation,
  userHeadingDegrees,
  route,
  routeSource,
  navigationActive = false,
  showSurveyTrace = false,
  recenterToken = 0,
  onSelectLocation,
  onSelectSurveyLocation,
}: CampusMapProps) {
  const { lang, t } = useLanguage();
  const prefersReducedMotion = usePrefersReducedMotion();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<MarkerRecord[]>([]);
  const userMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const userMarkerElementRef = useRef<HTMLDivElement | null>(null);
  const userHeadingRef = useRef<number | null>(null);
  const callbacksRef = useRef({ onSelectLocation, onSelectSurveyLocation });
  const previousRecenterTokenRef = useRef(recenterToken);
  const previousActiveIdRef = useRef<string | null>(null);
  const fittedRouteKeyRef = useRef<string | null>(null);
  const lastCameraFollowRef = useRef<{ latitude: number; longitude: number; heading: number | null } | null>(null);

  const [mapReady, setMapReady] = useState(false);
  const [mapVisible, setMapVisible] = useState(false);
  const [mapMode, setMapMode] = useState<MapViewMode>('2d');
  const [mapError, setMapError] = useState('');

  useEffect(() => {
    callbacksRef.current = { onSelectLocation, onSelectSurveyLocation };
  });

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;
    if (typeof IntersectionObserver === 'undefined') {
      setMapVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setMapVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '120px 0px' }
    );
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!MAPBOX_TOKEN || !mapContainerRef.current || !mapVisible) return;
    setMapReady(false);
    mapboxgl.accessToken = MAPBOX_TOKEN;

    let map: mapboxgl.Map;
    try {
      map = new mapboxgl.Map({
        container: mapContainerRef.current,
        style: MAP_STYLE,
        center: campusCenter,
        zoom: 16.2,
        pitch: 0,
        bearing: 0,
        minZoom: 14,
        maxZoom: 20,
        attributionControl: true,
        antialias: true,
      });
    } catch {
      setMapError(t('map.startError'));
      return;
    }

    mapRef.current = map;
    map.addControl(
      new mapboxgl.NavigationControl({ showCompass: true, showZoom: true, visualizePitch: true }),
      'top-right'
    );
    map.addControl(new mapboxgl.ScaleControl({ maxWidth: 96, unit: 'metric' }), 'bottom-left');

    map.on('rotate', () => {
      const heading = userHeadingRef.current;
      if (heading !== null && userMarkerRef.current) {
        userMarkerRef.current.setRotation(heading - map.getBearing());
      }
    });

    map.on('load', () => {
      if (!map.getSource(ROUTE_SOURCE_ID)) {
        map.addSource(ROUTE_SOURCE_ID, { type: 'geojson', data: emptyFeatureCollection() });
      }
      if (!map.getLayer(ROUTE_CASING_LAYER_ID)) {
        map.addLayer({
          id: ROUTE_CASING_LAYER_ID,
          type: 'line',
          source: ROUTE_SOURCE_ID,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#ffffff',
            'line-width': 10,
            'line-opacity': 0.92,
          },
        });
      }
      if (!map.getLayer(ROUTE_LAYER_ID)) {
        map.addLayer({
          id: ROUTE_LAYER_ID,
          type: 'line',
          source: ROUTE_SOURCE_ID,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': ROUTE_COLOR,
            'line-width': 6,
            'line-opacity': 1,
          },
        });
      }

      if (!map.getSource(TRACE_SOURCE_ID)) {
        map.addSource(TRACE_SOURCE_ID, {
          type: 'geojson',
          data: surveyTraceFeature(),
        });
      }
      if (!map.getLayer(TRACE_LAYER_ID)) {
        map.addLayer({
          id: TRACE_LAYER_ID,
          type: 'line',
          source: TRACE_SOURCE_ID,
          layout: {
            'line-cap': 'round',
            'line-join': 'round',
            visibility: showSurveyTrace ? 'visible' : 'none',
          },
          paint: {
            'line-color': '#d97706',
            'line-width': 2.5,
            'line-opacity': 0.85,
            'line-dasharray': [2, 1.5],
          },
        });
      }

      setMapReady(true);
    });

    map.on('error', (event) => {
      const status = (event as unknown as { error?: { status?: number } }).error?.status;
      if (status === 401 || status === 403) {
        setMapError(t('map.tokenError'));
      }
    });

    return () => {
      for (const record of markersRef.current) record.marker.remove();
      markersRef.current = [];
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      userMarkerElementRef.current = null;
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // The map initializes once it is visible; all later data and camera changes use effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapVisible]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    map.fitBounds(traceBounds, {
      padding: { top: 56, bottom: 52, left: 48, right: 48 },
      maxZoom: 17,
      duration: 0,
    });
  }, [mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !map.isStyleLoaded()) return;
    const is3d = mapMode === '3d';

    if (is3d) ensureThreeDimensionalLayers(map);

    if (map.getLayer(BUILDINGS_LAYER_ID)) {
      map.setLayoutProperty(BUILDINGS_LAYER_ID, 'visibility', is3d ? 'visible' : 'none');
    }

    const duration = prefersReducedMotion ? 0 : 900;
    if (is3d) {
      map.setTerrain({ source: DEM_SOURCE_ID, exaggeration: 1.15 });
      map.easeTo({ pitch: 55, bearing: -18, duration });
    } else {
      map.setTerrain(null);
      map.easeTo({ pitch: 0, bearing: 0, duration });
    }
  }, [mapMode, mapReady, prefersReducedMotion]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    const source = map.getSource(ROUTE_SOURCE_ID) as mapboxgl.GeoJSONSource | undefined;
    source?.setData(lineFeatureCollection(route ?? null, { source: routeSource ?? 'mapbox' }));
    if (map.getLayer(ROUTE_LAYER_ID)) {
      map.setPaintProperty(
        ROUTE_LAYER_ID,
        'line-color',
        routeSource === 'campus-graph'
          ? ROUTE_GRAPH_COLOR
          : routeSource === 'campus-graph+mapbox'
            ? ROUTE_COMBINED_COLOR
            : ROUTE_COLOR
      );
    }

    if (route && route.length > 1 && !navigationActive) {
      const routeKey = `${route[0][0]},${route[0][1]}>${route[route.length - 1][0]},${route[route.length - 1][1]}>${route.length}`;
      if (fittedRouteKeyRef.current !== routeKey) {
        const longitudeValues = route.map(([, longitude]) => longitude);
        const latitudeValues = route.map(([latitude]) => latitude);
        fittedRouteKeyRef.current = routeKey;
        map.fitBounds(
          [
            [Math.min(...longitudeValues), Math.min(...latitudeValues)],
            [Math.max(...longitudeValues), Math.max(...latitudeValues)],
          ],
          {
            padding: { top: 64, bottom: 56, left: 48, right: 48 },
            maxZoom: 18.2,
            duration: prefersReducedMotion ? 0 : 900,
            pitch: mapMode === '3d' ? 55 : 0,
            bearing: mapMode === '3d' ? map.getBearing() : 0,
          }
        );
      }
    }
    if (!route) fittedRouteKeyRef.current = null;
  }, [mapMode, mapReady, prefersReducedMotion, route, routeSource, navigationActive]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    const source = map.getSource(TRACE_SOURCE_ID) as mapboxgl.GeoJSONSource | undefined;
    source?.setData(showSurveyTrace ? surveyTraceFeature() : emptyFeatureCollection());
    if (map.getLayer(TRACE_LAYER_ID)) {
      map.setLayoutProperty(TRACE_LAYER_ID, 'visibility', showSurveyTrace ? 'visible' : 'none');
    }
  }, [mapReady, showSurveyTrace]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;

    for (const record of markersRef.current) record.marker.remove();
    markersRef.current = [];

    const mappedLocations = locations.filter(
      (location): location is MapLocation & { latitude: number; longitude: number } =>
        location.latitude !== null &&
        location.longitude !== null &&
        Number.isFinite(location.latitude) &&
        Number.isFinite(location.longitude)
    );
    const selectedIds = new Set(
      [highlightedId, selectedStartId].filter((id): id is string => Boolean(id))
    );

    const records: MarkerRecord[] = mappedLocations.map((location) => {
      const isHighlighted = location.id === highlightedId;
      const isStart = location.id === selectedStartId;

      const button = document.createElement('button');
      button.type = 'button';
      button.className = `campusway-map-marker${isHighlighted ? ' campusway-map-marker--selected' : ''}${isStart ? ' campusway-map-marker--start' : ''}`;
      const roleLabel = isHighlighted
        ? t('map.roleDestination')
        : isStart
          ? t('map.roleStart')
          : '';
      button.setAttribute(
        'aria-label',
        roleLabel
          ? t('map.markerAriaRole', { name: location.name, role: roleLabel })
          : t('map.markerAria', { name: location.name })
      );

      const dot = document.createElement('span');
      dot.className = 'campusway-map-marker__dot';
      dot.setAttribute('aria-hidden', 'true');
      const labelEl = document.createElement('span');
      labelEl.className = 'campusway-map-marker__label';
      labelEl.textContent = location.name;
      button.append(dot, labelEl);

      const popupContent = document.createElement('div');
      const popupTitle = document.createElement('p');
      popupTitle.className = 'text-sm font-semibold text-navy-900';
      popupTitle.textContent = location.name;
      const popupCategory = document.createElement('p');
      popupCategory.className = 'mt-0.5 text-xs text-navy-500';
      popupCategory.textContent = getCategoryLabel(location, lang);
      const popupNote = document.createElement('p');
      popupNote.className = 'mt-1.5 max-w-[220px] text-xs leading-relaxed text-navy-600';
      popupNote.textContent = getPinNote(location, t);
      popupContent.append(popupTitle, popupCategory, popupNote);

      const popup = new mapboxgl.Popup({
        offset: 18,
        closeButton: false,
        className: 'campusway-map-popup',
      }).setDOMContent(popupContent);

      const marker = new mapboxgl.Marker({ element: button, anchor: 'center' })
        .setLngLat([location.longitude, location.latitude])
        .setPopup(popup)
        .addTo(map);

      const handleClick = () => {
        if (typeof location.category === 'string') {
          callbacksRef.current.onSelectSurveyLocation?.(location as CampuswayLocation);
        } else {
          callbacksRef.current.onSelectLocation?.(location as VerifiedCampusLocation);
        }
      };
      button.addEventListener('click', handleClick);

      return {
        marker,
        labelEl,
        id: location.id,
        name: location.name,
        latitude: location.latitude,
        longitude: location.longitude,
        cleanup: () => button.removeEventListener('click', handleClick),
      };
    });

    markersRef.current = records;

    const updateVisibleLabels = () => {
      const zoom = map.getZoom();
      if (zoom < 17.85) {
        for (const record of records) {
          record.labelEl.style.display = selectedIds.has(record.id) ? 'block' : 'none';
        }
        return;
      }

      const candidates = records
        .map((record) => {
          const point = map.project([record.longitude, record.latitude]);
          const width = Math.min(190, Math.max(54, record.name.length * 6.2 + 14));
          return {
            id: record.id,
            left: point.x - width / 2,
            right: point.x + width / 2,
            top: point.y - 36,
            bottom: point.y - 8,
            priority: selectedIds.has(record.id) ? 0 : 1,
            name: record.name,
          };
        })
        .sort(
          (left, right) =>
            left.priority - right.priority || left.name.localeCompare(right.name)
        );

      const accepted = new Set<string>();
      const boxes: typeof candidates = [];
      for (const candidate of candidates) {
        const collides = boxes.some(
          (box) =>
            candidate.left < box.right + 5 &&
            candidate.right + 5 > box.left &&
            candidate.top < box.bottom + 4 &&
            candidate.bottom + 4 > box.top
        );
        if (selectedIds.has(candidate.id) || !collides) {
          accepted.add(candidate.id);
          boxes.push(candidate);
        }
      }
      for (const record of records) {
        record.labelEl.style.display = accepted.has(record.id) ? 'block' : 'none';
      }
    };

    updateVisibleLabels();
    map.on('zoomend moveend resize', updateVisibleLabels);

    return () => {
      map.off('zoomend moveend resize', updateVisibleLabels);
      for (const record of records) {
        record.cleanup();
        record.marker.remove();
      }
      if (markersRef.current === records) markersRef.current = [];
    };
  }, [highlightedId, lang, locations, mapReady, selectedStartId, t]);

  const activeLocation = locations.find((location) => location.id === highlightedId);
  const activeLatitude = activeLocation?.latitude ?? null;
  const activeLongitude = activeLocation?.longitude ?? null;

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    if (
      !activeLocation ||
      activeLatitude === null ||
      activeLongitude === null ||
      previousActiveIdRef.current === activeLocation.id
    ) {
      if (!activeLocation) previousActiveIdRef.current = null;
      return;
    }
    previousActiveIdRef.current = activeLocation.id;
    if (route && route.length > 1) return;
    const camera = {
      center: [activeLongitude, activeLatitude] as [number, number],
      zoom: Math.max(map.getZoom(), 18),
      pitch: mapMode === '3d' ? 55 : 0,
      bearing: mapMode === '3d' ? map.getBearing() : 0,
    };
    if (prefersReducedMotion) {
      map.jumpTo(camera);
    } else {
      map.flyTo({ ...camera, duration: 900 });
    }
  }, [
    activeLatitude,
    activeLocation,
    activeLongitude,
    mapMode,
    mapReady,
    prefersReducedMotion,
    route,
  ]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;

    if (!userLocation) {
      userHeadingRef.current = null;
      if (userMarkerRef.current) {
        userMarkerRef.current.remove();
        userMarkerRef.current = null;
        userMarkerElementRef.current = null;
      }
      return;
    }

    if (!userMarkerRef.current) {
      const element = document.createElement('div');
      element.className = 'campusway-user-marker';
      element.setAttribute('role', 'img');
      element.setAttribute('aria-label', t('map.yourLocation'));
      const heading = document.createElement('span');
      heading.className = 'campusway-user-marker__heading';
      heading.setAttribute('aria-hidden', 'true');
      const dot = document.createElement('span');
      dot.className = 'campusway-user-marker__dot';
      dot.setAttribute('aria-hidden', 'true');
      element.append(heading, dot);

      userMarkerElementRef.current = element;
      userMarkerRef.current = new mapboxgl.Marker({
        element,
        anchor: 'center',
        rotationAlignment: 'viewport',
        pitchAlignment: 'viewport',
      })
        .setLngLat([userLocation[1], userLocation[0]])
        .addTo(map);
    }

    userMarkerElementRef.current?.setAttribute('aria-label', t('map.yourLocation'));
    userMarkerRef.current.setLngLat([userLocation[1], userLocation[0]]);
    const hasHeading =
      userHeadingDegrees !== null &&
      userHeadingDegrees !== undefined &&
      Number.isFinite(userHeadingDegrees);
    userHeadingRef.current = hasHeading ? userHeadingDegrees : null;
    if (hasHeading) {
      userMarkerRef.current.setRotation(userHeadingDegrees - map.getBearing());
      userMarkerElementRef.current?.classList.add('campusway-user-marker--heading');
    } else {
      userMarkerRef.current.setRotation(0);
      userMarkerElementRef.current?.classList.remove('campusway-user-marker--heading');
    }
  }, [mapReady, t, userHeadingDegrees, userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;

    if (!navigationActive) {
      lastCameraFollowRef.current = null;
      return;
    }
    if (!userLocation) return;

    const heading = userHeadingDegrees ?? null;
    const last = lastCameraFollowRef.current;
    if (
      last &&
      Math.abs(last.latitude - userLocation[0]) < 0.000003 &&
      Math.abs(last.longitude - userLocation[1]) < 0.000003 &&
      last.heading === heading
    ) {
      return;
    }
    lastCameraFollowRef.current = {
      latitude: userLocation[0],
      longitude: userLocation[1],
      heading,
    };

    map.easeTo({
      center: [userLocation[1], userLocation[0]],
      zoom: Math.max(map.getZoom(), 18),
      pitch: mapMode === '3d' ? 55 : 0,
      bearing: mapMode === '3d' ? heading ?? map.getBearing() : 0,
      duration: prefersReducedMotion ? 0 : 900,
    });
  }, [
    mapMode,
    mapReady,
    navigationActive,
    prefersReducedMotion,
    userHeadingDegrees,
    userLocation,
  ]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    if (recenterToken === previousRecenterTokenRef.current) return;
    previousRecenterTokenRef.current = recenterToken;
    if (!userLocation) return;
    map.easeTo({
      center: [userLocation[1], userLocation[0]],
      zoom: Math.max(map.getZoom(), 18),
      pitch: mapMode === '3d' ? 55 : 0,
      duration: prefersReducedMotion ? 0 : 850,
    });
  }, [mapMode, mapReady, prefersReducedMotion, recenterToken, userLocation]);

  return (
    <div
      className="relative h-full min-h-64 w-full overflow-hidden bg-navy-50"
      role="region"
      aria-label={t('map.regionAria')}
    >
      {!MAPBOX_TOKEN ? (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-2 px-6 text-center"
          role="status"
        >
          <p className="text-sm font-semibold text-navy-800">{t('map.notConfigured')}</p>
          <p className="max-w-sm text-xs leading-relaxed text-navy-500">
            {t('map.notConfiguredHint')}
          </p>
        </div>
      ) : (
        <>
          <div ref={mapContainerRef} className="h-full w-full" />

          <div
            className="absolute left-3 top-3 z-10 inline-flex rounded-xl border border-navy-200 bg-white/95 p-1 shadow-card backdrop-blur"
            role="group"
            aria-label={t('map.viewMode')}
          >
            {(['2d', '3d'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setMapMode(mode)}
                aria-pressed={mapMode === mode}
                aria-label={mode === '2d' ? t('map.view2d') : t('map.view3d')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                  mapMode === mode
                    ? 'bg-teal-700 text-teal-50'
                    : 'text-navy-600 hover:bg-navy-50 hover:text-navy-900'
                }`}
              >
                {mode === '2d' ? '2D' : '3D'}
              </button>
            ))}
          </div>

          {!mapReady && !mapError && (
            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center bg-navy-50/80"
              role="status"
            >
              <span className="rounded-full border border-navy-100 bg-white px-4 py-2 text-xs font-medium text-navy-600 shadow-card">
                {t('map.loading')}
              </span>
            </div>
          )}

          {mapError && (
            <div
              className="absolute inset-x-3 top-16 z-10 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 shadow-card"
              role="alert"
            >
              {mapError}
            </div>
          )}

          {import.meta.env.DEV && (
            <GraphInspector map={mapReady ? mapRef.current : null} mapReady={mapReady} />
          )}
        </>
      )}
    </div>
  );
}
