import { useCallback, useEffect, useRef, useState } from 'react';
import type { CampuswayLocation } from '@/data/campusway-navigation';
import { useLanguage } from '@/i18n/LanguageContext';
import type { MessageDescriptor } from '@/i18n/message';
import { formatMessage } from '@/i18n/translations';
import { evaluateRouteProgress, haversineMeters } from './geo';
import { resolveWalkingRoute } from './route-service';
import {
  buildArrivalAnnouncement,
  buildManeuverAnnouncement,
  buildNavigationStartAnnouncement,
  buildRerouteAnnouncement,
} from './voice-guidance';
import type {
  Coordinate,
  RouteProgress,
  UserPosition,
  VoiceLanguage,
  WalkingRoute,
} from './types';

const OFF_ROUTE_CONFIRMATIONS = 2;
const REROUTE_COOLDOWN_MS = 15_000;
const REROUTE_MIN_MOVEMENT_METERS = 15;
const VOICE_ANNOUNCE_DISTANCE_METERS = 30;

const POSITIVE_NOTICE_KEYS = new Set([
  'nav.notice.rerouting',
  'nav.notice.routeUpdated',
  'nav.notice.arrived',
]);

interface UseWalkingNavigationOptions {
  destination: CampuswayLocation | undefined;
  originLocation: CampuswayLocation | undefined;
  originIsCurrentLocation: boolean;
  userPosition: UserPosition | null;
  voiceLanguage: VoiceLanguage;
  voiceMuted: boolean;
  speak: (text: string) => void;
  stopSpeaking: () => void;
  ensureGps: () => void;
}

export interface WalkingNavigationController {
  route: WalkingRoute | null;
  routeRequested: boolean;
  routeMessage: string;
  isRequestingRoute: boolean;
  navigationActive: boolean;
  isArrived: boolean;
  isRerouting: boolean;
  navigationNotice: string;
  navigationNoticePositive: boolean;
  progress: RouteProgress | null;
  requestRoute: () => Promise<void>;
  startNavigation: () => void;
  stopNavigation: () => void;
  clearRoute: () => void;
}

function coordinateOf(location: CampuswayLocation | undefined): Coordinate | null {
  if (
    !location ||
    location.latitude === null ||
    location.longitude === null ||
    !Number.isFinite(location.latitude) ||
    !Number.isFinite(location.longitude)
  ) {
    return null;
  }
  return [location.latitude, location.longitude];
}

export function useWalkingNavigation({
  destination,
  originLocation,
  originIsCurrentLocation,
  userPosition,
  voiceLanguage,
  voiceMuted,
  speak,
  stopSpeaking,
  ensureGps,
}: UseWalkingNavigationOptions): WalkingNavigationController {
  const { lang } = useLanguage();
  const [route, setRoute] = useState<WalkingRoute | null>(null);
  const [routeRequested, setRouteRequested] = useState(false);
  const [routeMessageDescriptor, setRouteMessageDescriptor] = useState<MessageDescriptor | null>(null);
  const [isRequestingRoute, setIsRequestingRoute] = useState(false);
  const [navigationActive, setNavigationActive] = useState(false);
  const [isArrived, setIsArrived] = useState(false);
  const [isRerouting, setIsRerouting] = useState(false);
  const [navigationNoticeDescriptor, setNavigationNoticeDescriptor] =
    useState<MessageDescriptor | null>(null);
  const [progress, setProgress] = useState<RouteProgress | null>(null);

  const latestRef = useRef({
    destination,
    originLocation,
    originIsCurrentLocation,
    userPosition,
    voiceLanguage,
    voiceMuted,
    lang,
    speak,
    stopSpeaking,
    ensureGps,
  });

  useEffect(() => {
    latestRef.current = {
      destination,
      originLocation,
      originIsCurrentLocation,
      userPosition,
      voiceLanguage,
      voiceMuted,
      lang,
      speak,
      stopSpeaking,
      ensureGps,
    };
  });

  const routeRef = useRef<WalkingRoute | null>(null);
  const navigationActiveRef = useRef(false);
  const isReroutingRef = useRef(false);
  const requestIdRef = useRef(0);
  const navigationGenerationRef = useRef(0);
  const offRouteCountRef = useRef(0);
  const arrivalAnnouncedRef = useRef(false);
  const spokenStepIdsRef = useRef<Set<string>>(new Set());
  const lastRerouteAtRef = useRef(0);
  const lastRerouteOriginRef = useRef<Coordinate | null>(null);

  useEffect(() => {
    routeRef.current = route;
  }, [route]);

  useEffect(() => {
    navigationActiveRef.current = navigationActive;
  }, [navigationActive]);

  const destinationId = destination?.id;
  const originKey = originIsCurrentLocation ? '__current__' : originLocation?.id ?? '';

  useEffect(() => {
    requestIdRef.current += 1;
    navigationGenerationRef.current += 1;
    routeRef.current = null;
    navigationActiveRef.current = false;
    isReroutingRef.current = false;
    offRouteCountRef.current = 0;
    arrivalAnnouncedRef.current = false;
    spokenStepIdsRef.current.clear();
    lastRerouteAtRef.current = 0;
    lastRerouteOriginRef.current = null;

    setRoute(null);
    setRouteRequested(false);
    setRouteMessageDescriptor(null);
    setIsRequestingRoute(false);
    setNavigationActive(false);
    setIsArrived(false);
    setIsRerouting(false);
    setNavigationNoticeDescriptor(null);
    setProgress(null);
    stopSpeaking();
  }, [destinationId, originKey, stopSpeaking]);

  const clearRoute = useCallback(() => {
    requestIdRef.current += 1;
    navigationGenerationRef.current += 1;
    routeRef.current = null;
    navigationActiveRef.current = false;
    isReroutingRef.current = false;
    offRouteCountRef.current = 0;
    arrivalAnnouncedRef.current = false;
    spokenStepIdsRef.current.clear();
    lastRerouteAtRef.current = 0;
    lastRerouteOriginRef.current = null;

    setRoute(null);
    setRouteRequested(false);
    setRouteMessageDescriptor(null);
    setIsRequestingRoute(false);
    setNavigationActive(false);
    setIsArrived(false);
    setIsRerouting(false);
    setNavigationNoticeDescriptor(null);
    setProgress(null);
    stopSpeaking();
  }, [stopSpeaking]);

  const requestRoute = useCallback(async () => {
    const latest = latestRef.current;
    const currentDestination = latest.destination;
    const destinationCoordinate = coordinateOf(currentDestination);
    const requestId = ++requestIdRef.current;

    navigationGenerationRef.current += 1;
    navigationActiveRef.current = false;
    isReroutingRef.current = false;
    offRouteCountRef.current = 0;
    arrivalAnnouncedRef.current = false;
    spokenStepIdsRef.current.clear();
    lastRerouteAtRef.current = 0;
    lastRerouteOriginRef.current = null;
    routeRef.current = null;

    setRouteRequested(true);
    setRoute(null);
    setRouteMessageDescriptor(null);
    setIsRequestingRoute(true);
    setNavigationActive(false);
    setIsArrived(false);
    setIsRerouting(false);
    setNavigationNoticeDescriptor(null);
    setProgress(null);
    stopSpeaking();

    if (!currentDestination || !destinationCoordinate) {
      setIsRequestingRoute(false);
      setRouteMessageDescriptor({ key: 'nav.error.destinationNoGps' });
      return;
    }

    let originCoordinate: Coordinate | null = null;
    if (latest.originIsCurrentLocation) {
      originCoordinate = latest.userPosition?.coordinate ?? null;
      if (!originCoordinate) {
        setIsRequestingRoute(false);
        setRouteMessageDescriptor({ key: 'nav.error.gpsNeeded' });
        return;
      }
    } else {
      originCoordinate = coordinateOf(latest.originLocation);
      if (!originCoordinate) {
        setIsRequestingRoute(false);
        setRouteMessageDescriptor({ key: 'nav.error.originNoGps' });
        return;
      }
      if (latest.originLocation?.id === currentDestination.id) {
        setIsRequestingRoute(false);
        setRouteMessageDescriptor({ key: 'nav.error.sameOriginDestination' });
        return;
      }
    }

    try {
      const resolution = await resolveWalkingRoute({
        origin: originCoordinate,
        destination: destinationCoordinate,
        originLocationId: latest.originIsCurrentLocation
          ? undefined
          : latest.originLocation?.id,
        destinationLocationId: currentDestination.id,
        destinationName: currentDestination.name,
      });
      if (requestId !== requestIdRef.current) return;
      routeRef.current = resolution.route;
      setRoute(resolution.route);
      setRouteMessageDescriptor(resolution.message);
    } catch {
      if (requestId !== requestIdRef.current) return;
      routeRef.current = null;
      setRoute(null);
      setRouteMessageDescriptor({ key: 'nav.error.routeCheckFailed' });
    } finally {
      if (requestId === requestIdRef.current) setIsRequestingRoute(false);
    }
  }, [stopSpeaking]);

  const startNavigation = useCallback(() => {
    const currentRoute = routeRef.current;
    const latest = latestRef.current;
    if (!currentRoute) return;

    navigationGenerationRef.current += 1;
    navigationActiveRef.current = true;
    isReroutingRef.current = false;
    offRouteCountRef.current = 0;
    arrivalAnnouncedRef.current = false;
    lastRerouteAtRef.current = 0;
    lastRerouteOriginRef.current = null;
    spokenStepIdsRef.current.clear();

    setIsRerouting(false);
    setIsArrived(false);
    setNavigationNoticeDescriptor(null);
    setNavigationActive(true);
    setProgress(
      latest.userPosition
        ? evaluateRouteProgress(
            currentRoute,
            latest.userPosition.coordinate,
            latest.userPosition.accuracyMeters
          )
        : null
    );

    latest.ensureGps();

    if (!latest.voiceMuted && latest.destination) {
      latest.speak(
        buildNavigationStartAnnouncement(
          currentRoute,
          { id: latest.destination.id, name: latest.destination.name },
          latest.voiceLanguage
        )
      );
    }
  }, []);

  const stopNavigation = useCallback(() => {
    navigationGenerationRef.current += 1;
    navigationActiveRef.current = false;
    isReroutingRef.current = false;
    offRouteCountRef.current = 0;
    arrivalAnnouncedRef.current = false;

    setNavigationActive(false);
    setIsRerouting(false);
    setIsArrived(false);
    setNavigationNoticeDescriptor(null);
    setProgress(null);
    stopSpeaking();
  }, [stopSpeaking]);

  const requestReroute = useCallback(
    async (currentRoute: WalkingRoute, position: UserPosition) => {
      if (isReroutingRef.current || !navigationActiveRef.current) return;
      const latest = latestRef.current;
      const currentDestination = latest.destination;
      const destinationCoordinate = coordinateOf(currentDestination);
      if (!currentDestination || !destinationCoordinate) return;

      const now = Date.now();
      if (now - lastRerouteAtRef.current < REROUTE_COOLDOWN_MS) return;
      const lastOrigin = lastRerouteOriginRef.current;
      if (
        lastOrigin &&
        haversineMeters(lastOrigin, position.coordinate) < REROUTE_MIN_MOVEMENT_METERS
      ) {
        return;
      }

      const generation = navigationGenerationRef.current;
      isReroutingRef.current = true;
      setIsRerouting(true);
      setNavigationNoticeDescriptor({ key: 'nav.notice.rerouting' });

      try {
        const resolution = await resolveWalkingRoute({
          origin: position.coordinate,
          destination: destinationCoordinate,
          destinationLocationId: currentDestination.id,
          destinationName: currentDestination.name,
        });
        if (
          generation !== navigationGenerationRef.current ||
          !navigationActiveRef.current
        ) {
          return;
        }

        lastRerouteAtRef.current = Date.now();
        lastRerouteOriginRef.current = position.coordinate;

        if (!resolution.route) {
          setNavigationNoticeDescriptor(resolution.message);
          return;
        }

        routeRef.current = resolution.route;
        setRoute(resolution.route);
        setRouteMessageDescriptor(resolution.message);
        offRouteCountRef.current = 0;
        spokenStepIdsRef.current.clear();
        setProgress(
          evaluateRouteProgress(
            resolution.route,
            position.coordinate,
            position.accuracyMeters
          )
        );
        setNavigationNoticeDescriptor({ key: 'nav.notice.routeUpdated' });

        if (!latest.voiceMuted) {
          const firstStep = resolution.route.steps[0];
          const rerouteAnnouncement = firstStep
            ? `${buildRerouteAnnouncement(latest.voiceLanguage)} ${buildManeuverAnnouncement(
                firstStep,
                0,
                latest.voiceLanguage
              )}`
            : buildRerouteAnnouncement(latest.voiceLanguage);
          latest.speak(rerouteAnnouncement);
        }
      } catch {
        if (generation === navigationGenerationRef.current) {
          lastRerouteAtRef.current = Date.now();
          lastRerouteOriginRef.current = position.coordinate;
          setNavigationNoticeDescriptor({ key: 'nav.notice.rerouteFailed' });
        }
      } finally {
        if (generation === navigationGenerationRef.current) {
          isReroutingRef.current = false;
          setIsRerouting(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!navigationActive || !route || !userPosition) return;
    if (isReroutingRef.current) return;

    const nextProgress = evaluateRouteProgress(
      route,
      userPosition.coordinate,
      userPosition.accuracyMeters
    );
    setProgress(nextProgress);
    const latest = latestRef.current;

    if (nextProgress.hasArrived) {
      if (!arrivalAnnouncedRef.current) {
        arrivalAnnouncedRef.current = true;
        navigationGenerationRef.current += 1;
        navigationActiveRef.current = false;
        offRouteCountRef.current = 0;
        setNavigationActive(false);
        setIsArrived(true);
        const destinationName =
          latest.destination?.name ??
          route.destinationName ??
          formatMessage({ key: 'nav.yourDestination' }, latest.lang);
        setNavigationNoticeDescriptor({
          key: 'nav.notice.arrived',
          params: { destination: destinationName },
        });
        if (!latest.voiceMuted) {
          latest.speak(
            buildArrivalAnnouncement(
              { id: latest.destination?.id, name: destinationName },
              latest.voiceLanguage
            )
          );
        }
      }
      return;
    }

    if (nextProgress.isOffRoute) {
      offRouteCountRef.current += 1;
      if (offRouteCountRef.current >= OFF_ROUTE_CONFIRMATIONS) {
        void requestReroute(route, userPosition);
      }
    } else {
      offRouteCountRef.current = 0;
      setNavigationNoticeDescriptor((current) =>
        current?.key === 'nav.notice.rerouting' ? null : current
      );
    }

    if (
      !latest.voiceMuted &&
      nextProgress.nextStep &&
      nextProgress.distanceToNextStepMeters !== null &&
      nextProgress.distanceToNextStepMeters <= VOICE_ANNOUNCE_DISTANCE_METERS
    ) {
      const nextStepKey = nextProgress.nextStep.id;
      if (!spokenStepIdsRef.current.has(nextStepKey)) {
        spokenStepIdsRef.current.add(nextStepKey);
        latest.speak(
          buildManeuverAnnouncement(
            nextProgress.nextStep,
            nextProgress.distanceToNextStepMeters,
            latest.voiceLanguage
          )
        );
      }
    }
  }, [navigationActive, route, userPosition, requestReroute]);

  return {
    route,
    routeRequested,
    routeMessage: formatMessage(routeMessageDescriptor, lang),
    isRequestingRoute,
    navigationActive,
    isArrived,
    isRerouting,
    navigationNotice: formatMessage(navigationNoticeDescriptor, lang),
    navigationNoticePositive: Boolean(
      navigationNoticeDescriptor && POSITIVE_NOTICE_KEYS.has(navigationNoticeDescriptor.key)
    ),
    progress,
    requestRoute,
    startNavigation,
    stopNavigation,
    clearRoute,
  };
}
