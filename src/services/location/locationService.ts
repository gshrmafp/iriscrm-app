import { Platform, Linking, Alert } from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import { LocationCoords } from './locationTypes';

// Android: use Google's fused provider (GPS + Wi-Fi + cell). With 'auto' the
// library stays on the raw GPS chip whenever enableHighAccuracy is set, which
// gets no fix indoors — punch in/out then waits forever for a location.
// ('playServices' quietly stays on the plain provider if Play Services is missing.)
Geolocation.setRNConfiguration({
  skipPermissionRequests: true,
  locationProvider: Platform.OS === 'android' ? 'playServices' : 'auto',
});

// watchPosition keeps the location subsystem open and resolves with whatever
// fix arrives first, rather than a single getCurrentPosition call's hard
// deadline — this succeeds much more often on providers that are slow to
// warm up. PERMISSION_DENIED fails fast; any other error is transient and
// the watch is left running until the overall timeout below.
export function getCurrentLocation(timeoutMs = 20000): Promise<LocationCoords> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const watchId = Geolocation.watchPosition(
      pos => {
        if (settled) return;
        settled = true;
        Geolocation.clearWatch(watchId);
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
      },
      err => {
        if (settled) return;
        if (err.code === 1) {
          settled = true;
          Geolocation.clearWatch(watchId);
          reject(err);
        }
        // else: transient — keep watching, the overall timeout below covers a full failure.
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: timeoutMs, interval: 2000, fastestInterval: 1000 },
    );
    setTimeout(() => {
      if (settled) return;
      settled = true;
      Geolocation.clearWatch(watchId);
      reject({ code: 2, message: 'Timed out waiting for location' });
    }, timeoutMs);
  });
}

export interface BestLocation extends LocationCoords {
  mocked: boolean;
}

// Keeps watching and returns the most accurate fix seen: resolves as soon as
// accuracy reaches `targetAccuracyM`, otherwise with the best fix when
// `timeoutMs` runs out (rejects only if there was no fix at all).
// `onUpdate` reports every improvement so the UI can show live accuracy.
// `mocked` is true when Android reports a mock-location provider.
export function getBestLocation({
  targetAccuracyM = 50,
  timeoutMs = 20000,
  onUpdate,
}: { targetAccuracyM?: number; timeoutMs?: number; onUpdate?: (fix: BestLocation) => void } = {}): Promise<BestLocation> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let best: BestLocation | null = null;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      Geolocation.clearWatch(watchId);
      clearTimeout(timer);
      fn();
    };
    const watchId = Geolocation.watchPosition(
      pos => {
        const fix: BestLocation = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          mocked: Boolean((pos as unknown as { mocked?: boolean }).mocked),
        };
        if (!best || fix.accuracy <= best.accuracy) {
          best = fix;
          onUpdate?.(fix);
        }
        if (fix.accuracy <= targetAccuracyM) finish(() => resolve(fix));
      },
      err => {
        if (err.code === 1) finish(() => reject(err));
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: timeoutMs, distanceFilter: 0, interval: 2000, fastestInterval: 1000 },
    );
    const timer = setTimeout(() => {
      finish(() => (best ? resolve(best) : reject({ code: 2, message: 'Timed out waiting for location' })));
    }, timeoutMs);
  });
}

export function promptEnableLocationServices(): void {
  Alert.alert(
    'Turn On Location',
    'Your device location (GPS) is turned off. Please enable it to continue.',
    Platform.OS === 'android'
      ? [
          {
            text: 'Open Location Settings',
            onPress: () => Linking.sendIntent('android.settings.LOCATION_SOURCE_SETTINGS').catch(() => Linking.openSettings()),
          },
          { text: 'Cancel', style: 'cancel' },
        ]
      : [
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
          { text: 'Cancel', style: 'cancel' },
        ],
  );
}
