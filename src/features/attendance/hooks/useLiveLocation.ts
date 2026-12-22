import { useCallback, useRef, useState } from 'react';
import Geolocation from '@react-native-community/geolocation';
import { useFocusEffect } from '@react-navigation/native';
import { checkLocationPermission, requestLocationPermission } from '@/services/location';
import type { BestLocation } from '@/services/location/locationService';

export type LiveLocationError = 'denied' | 'blocked' | 'unavailable' | 'timeout' | null;

const STALE_MS = 20000;

// Watches location while the screen is focused and keeps the best recent fix
// (a reading replaces the current one when at least as accurate, or when the
// current is older than 20 s). Stops when the screen loses focus.
export function useLiveLocation() {
  const [fix, setFix] = useState<(BestLocation & { at: number }) | null>(null);
  const [error, setError] = useState<LiveLocationError>(null);
  const [attempt, setAttempt] = useState(0);
  const best = useRef<(BestLocation & { at: number }) | null>(null);

  useFocusEffect(
    useCallback(() => {
      // `attempt` changes on retry(), which re-runs this effect and restarts the watch.
      if (attempt < 0) return undefined;
      let watchId: number | null = null;
      let cancelled = false;
      let timer: ReturnType<typeof setTimeout> | null = null;
      (async () => {
        let status = await checkLocationPermission();
        if (status === 'denied') status = await requestLocationPermission();
        if (cancelled) return;
        if (status !== 'granted') {
          setError(status === 'blocked' ? 'blocked' : status === 'unavailable' ? 'unavailable' : 'denied');
          return;
        }
        setError(null);
        watchId = Geolocation.watchPosition(
          pos => {
            const next = {
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracy: pos.coords.accuracy,
              mocked: Boolean((pos as unknown as { mocked?: boolean }).mocked),
              at: Date.now(),
            };
            const cur = best.current;
            if (!cur || next.accuracy <= cur.accuracy || next.at - cur.at > STALE_MS) {
              best.current = next;
              setFix(next);
              setError(null);
            }
          },
          err => {
            if (err.code === 1) setError('denied');
            else if (err.code === 2 && !best.current) setError('unavailable');
          },
          { enableHighAccuracy: true, maximumAge: 0, timeout: 20000, distanceFilter: 0, interval: 2000, fastestInterval: 1000 },
        );
        timer = setTimeout(() => {
          if (!best.current && !cancelled) setError('timeout');
        }, 20000);
      })();
      return () => {
        cancelled = true;
        if (watchId !== null) Geolocation.clearWatch(watchId);
        if (timer) clearTimeout(timer);
      };
    }, [attempt]),
  );

  const retry = useCallback(() => {
    best.current = null;
    setFix(null);
    setError(null);
    setAttempt(a => a + 1);
  }, []);

  return { fix, error, retry };
}
