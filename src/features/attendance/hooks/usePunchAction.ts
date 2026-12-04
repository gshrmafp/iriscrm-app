import { useState } from 'react';
import { Alert, Linking } from 'react-native';
import { StackActions, useNavigation } from '@react-navigation/native';
import { useNetInfo } from '@react-native-community/netinfo';
import { checkLocationPermission, requestLocationPermission, getBestLocation, promptEnableLocationServices } from '@/services/location';
import { MyToday, formatDistance, nearestFence } from '@/services/api/attendance.api';

// One Clock In / Clock Out flow for Home and Attendance: check permission,
// take a fresh GPS fix, check accuracy / mock / geofence on the phone (the
// server checks again), then open the selfie camera. Problems are explained
// in an alert instead of opening the camera.
export function usePunchAction(today: MyToday | undefined) {
  const navigation = useNavigation();
  const net = useNetInfo();
  const [locating, setLocating] = useState(false);

  async function start() {
    if (!today) return;
    if (net.isConnected === false) {
      Alert.alert("You're offline", 'Clocking in needs an internet connection.');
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

    setLocating(true);
    let fix;
    try {
      fix = await getBestLocation({ targetAccuracyM: 50, timeoutMs: 15000 });
    } catch (e: any) {
      setLocating(false);
      if (e?.code === 2) promptEnableLocationServices();
      else Alert.alert('Location unavailable', "Couldn't get your location. Turn on GPS and try again.");
      return;
    }
    setLocating(false);

    if (fix.mocked) {
      Alert.alert('Mock location detected', 'Turn off any fake-GPS app to clock in.');
      return;
    }
    if (fix.accuracy > today.maxAccuracyM) {
      Alert.alert('Weak GPS signal', `Your location is only accurate to ±${formatDistance(fix.accuracy)}. Move near a window or outdoors and try again.`);
      return;
    }
    const match = nearestFence(fix, today.fences);
    if (!today.employee.punchAnywhere) {
      if (!match) {
        Alert.alert('No office set up', 'No office location has been set up for you yet. Please contact HR.');
        return;
      }
      if (!match.inside) {
        Alert.alert(
          'You are outside the office',
          `You are ${formatDistance(match.distanceM, true)} from ${match.fence.name}. Clocking in is allowed within ${formatDistance(match.fence.radiusM)}.`,
        );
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
