import { useState } from 'react';
import { Alert, Linking } from 'react-native';
import { StackActions, useNavigation } from '@react-navigation/native';
import { useNetInfo } from '@react-native-community/netinfo';
import { checkLocationPermission, requestLocationPermission, getBestLocation, promptEnableLocationServices } from '@/services/location';
import type { BestLocation } from '@/services/location/locationService';
import { MyToday, formatDistance, nearestFence } from '@/services/api/attendance.api';
import { toast } from '@/components/feedback/Toast';

// A live reading from the clock card is reused when it is at most this old.
const LIVE_FIX_MAX_AGE_MS = 30000;
// Upper bound on a fresh search when there is no usable live reading.
const SEARCH_TIMEOUT_MS = 10000;

// One Clock In / Clock Out flow for Home and Attendance: check permission,
// get a location, check accuracy / mock / geofence on the phone (the server
// checks again), then open the selfie camera. Problems are shown as a toast
// instead of opening the camera.
//
// Speed: the clock card already watches the location (`liveFix`). If that
// reading is recent and accurate enough for the server, it is used at once;
// otherwise a search runs only until the fix is good enough for the server
// (not a stricter target), for at most SEARCH_TIMEOUT_MS.
export function usePunchAction(today: MyToday | undefined, liveFix?: (BestLocation & { at: number }) | null) {
  const navigation = useNavigation();
  const net = useNetInfo();
  const [locating, setLocating] = useState(false);

  async function start() {
    if (!today) return;
    if (net.isConnected === false) {
      toast.warning("You're offline", 'Clocking in needs an internet connection.');
      return;
    }
    let perm = await checkLocationPermission();
    if (perm === 'denied') perm = await requestLocationPermission();
    if (perm !== 'granted') {
      Alert.alert('Location needed', 'Allow location for IRIS to clock in or out.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open settings', onPress: () => Linking.openSettings() },
      ]);
      return;
    }

    let fix: BestLocation;
    if (liveFix && Date.now() - liveFix.at <= LIVE_FIX_MAX_AGE_MS && liveFix.accuracy <= today.maxAccuracyM) {
      fix = liveFix;
    } else {
      setLocating(true);
      try {
        fix = await getBestLocation({ targetAccuracyM: today.maxAccuracyM, timeoutMs: SEARCH_TIMEOUT_MS });
      } catch (e: any) {
        setLocating(false);
        if (e?.code === 2) promptEnableLocationServices();
        else toast.error('Location unavailable', "Couldn't get your location. Turn on GPS and try again.");
        return;
      }
      setLocating(false);
    }

    if (fix.mocked) {
      toast.error('Mock location detected', 'Turn off any fake-GPS app to clock in.');
      return;
    }
    if (fix.accuracy > today.maxAccuracyM) {
      toast.warning('Weak GPS signal', `Your location is only accurate to ±${formatDistance(fix.accuracy)}. Move near a window or outdoors and try again.`);
      return;
    }
    const match = nearestFence(fix, today.fences);
    if (!today.employee.punchAnywhere) {
      if (!match) {
        toast.warning('No office set up', 'No office location has been set up for you yet. Please contact HR.');
        return;
      }
      if (!match.inside) {
        toast.error('You are outside the office', `You are ${formatDistance(match.distanceM, true)} from ${match.fence.name}. Clocking in is allowed within ${formatDistance(match.fence.radiusM)}.`);
        return;
      }
    }
    navigation.dispatch(
      StackActions.push('SelfieCamera', {
        type: today.nextAction,
        latitude: fix.latitude,
        longitude: fix.longitude,
        accuracyM: fix.accuracy,
        isMocked: fix.mocked,
      }),
    );
  }

  return { start, locating };
}
