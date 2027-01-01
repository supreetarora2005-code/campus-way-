import { useCallback, useEffect, useRef, useState } from 'react';
import { bearingDegrees, haversineMeters } from './geo';
import type { Coordinate, UserPosition } from './types';

interface RawPosition {
  coordinate: Coordinate;
  timestamp: number;
}

function describeGeolocationError(error: GeolocationPositionError): string {
  if (error.code === error.PERMISSION_DENIED) {
    return 'Location permission was denied. Allow GPS access in your browser settings to use live navigation.';
  }
  if (error.code === error.POSITION_UNAVAILABLE) {
    return 'Your location is unavailable right now. Move to an open area or try again.';
  }
  if (error.code === error.TIMEOUT) {
    return 'Getting your location timed out. Try again.';
  }
  return 'Live GPS is unavailable right now. Try again.';
}

export function useGeolocationWatch() {
  const [position, setPosition] = useState<UserPosition | null>(null);
  const [error, setError] = useState('');
  const [isWatching, setIsWatching] = useState(false);
  const watchIdRef = useRef<number | null>(null);
  const previousRawRef = useRef<RawPosition | null>(null);

  const stopWatch = useCallback(() => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    previousRawRef.current = null;
    setIsWatching(false);
    setPosition(null);
    setError('');
  }, []);

  const startWatch = useCallback(() => {
    if (watchIdRef.current !== null) return;
    if (!('geolocation' in navigator)) {
      setError('Live GPS is not supported in this browser.');
      return;
    }

    setError('');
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
        setError('');
      },
      (geoError) => {
        setError(describeGeolocationError(geoError));
        setIsWatching(false);
        if (watchIdRef.current !== null) {
          navigator.geolocation.clearWatch(watchIdRef.current);
          watchIdRef.current = null;
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 1_000,
        timeout: 15_000,
      }
    );
  }, []);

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
    error,
    isWatching,
    startWatch,
    stopWatch,
    toggleWatch,
  };
}
