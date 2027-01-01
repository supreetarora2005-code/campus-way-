import { useCallback, useEffect, useRef, useState } from 'react';
import { bearingDegrees, haversineMeters } from './geo';
import type { Coordinate, UserPosition } from './types';

export type GeolocationErrorCode =
  | 'unsupported'
  | 'permission_denied'
  | 'position_unavailable'
  | 'timeout'
  | 'unknown';

interface RawPosition {
  coordinate: Coordinate;
  timestamp: number;
}

function errorCodeFor(error: GeolocationPositionError): GeolocationErrorCode {
  if (error.code === 1) return 'permission_denied';
  if (error.code === 2) return 'position_unavailable';
  if (error.code === 3) return 'timeout';
  return 'unknown';
}

export function useGeolocationWatch() {
  const [position, setPosition] = useState<UserPosition | null>(null);
  const [errorCode, setErrorCode] = useState<GeolocationErrorCode | null>(null);
  const [isWatching, setIsWatching] = useState(false);
  const watchIdRef = useRef<number | null>(null);
  const previousRawRef = useRef<RawPosition | null>(null);

  const clearWatch = useCallback(() => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const stopWatch = useCallback(() => {
    clearWatch();
    previousRawRef.current = null;
    setIsWatching(false);
    setPosition(null);
    setErrorCode(null);
  }, [clearWatch]);

  const startWatch = useCallback(() => {
    if (watchIdRef.current !== null) return;
    if (!('geolocation' in navigator)) {
      previousRawRef.current = null;
      setPosition(null);
      setIsWatching(false);
      setErrorCode('unsupported');
      return;
    }

    setErrorCode(null);
    setIsWatching(true);

    watchIdRef.current = navigator.geolocation.watchPosition(
      (geo) => {
        const coordinate: Coordinate = [geo.coords.latitude, geo.coords.longitude];
        const timestamp = geo.timestamp || Date.now();
        const previous = previousRawRef.current;

        let headingDegrees =
          typeof geo.coords.heading === 'number' && Number.isFinite(geo.coords.heading)
            ? geo.coords.heading
            : null;
        let speedMetersPerSecond =
          typeof geo.coords.speed === 'number' && Number.isFinite(geo.coords.speed)
            ? geo.coords.speed
            : null;

        if (previous) {
          const movedMeters = haversineMeters(previous.coordinate, coordinate);
          if (headingDegrees === null && movedMeters > 2) {
            headingDegrees = bearingDegrees(previous.coordinate, coordinate);
          }
          const elapsedSeconds = Math.max(0, (timestamp - previous.timestamp) / 1000);
          if (speedMetersPerSecond === null && elapsedSeconds > 0 && movedMeters > 1) {
            speedMetersPerSecond = movedMeters / elapsedSeconds;
          }
        }

        previousRawRef.current = { coordinate, timestamp };
        setPosition({
          coordinate,
          accuracyMeters:
            typeof geo.coords.accuracy === 'number' && Number.isFinite(geo.coords.accuracy)
              ? geo.coords.accuracy
              : 0,
          headingDegrees,
          speedMetersPerSecond,
          timestamp,
        });
        setIsWatching(true);
        setErrorCode(null);
      },
      (geoError) => {
        clearWatch();
        previousRawRef.current = null;
        setPosition(null);
        setIsWatching(false);
        setErrorCode(errorCodeFor(geoError));
      },
      {
        enableHighAccuracy: true,
        maximumAge: 1_000,
        timeout: 15_000,
      }
    );
  }, [clearWatch]);

  const toggleWatch = useCallback(() => {
    if (watchIdRef.current !== null) stopWatch();
    else startWatch();
  }, [startWatch, stopWatch]);

  useEffect(
    () => () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    },
    []
  );

  return {
    position,
    errorCode,
    isWatching,
    startWatch,
    stopWatch,
    toggleWatch,
  };
}
