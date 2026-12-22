import { Platform } from 'react-native';
import DeviceInfo from 'react-native-device-info';
import { API_BASE_URL as ENV_API_BASE_URL } from '@env';

// One .env (http://localhost:3000/...) for every local setup:
//  - iOS simulator: localhost is the Mac — used as is.
//  - Android emulator: localhost is the emulator itself; the Mac is 10.0.2.2.
//  - Android phone over USB: localhost works after `adb reverse tcp:3000 tcp:3000`.
// Production URLs are never touched.
function forPlatform(url: string) {
  if (Platform.OS !== 'android' || !DeviceInfo.isEmulatorSync()) return url;
  return url.replace(/^(https?:\/\/)(localhost|127\.0\.0\.1)(?=[:/]|$)/, '$110.0.2.2');
}

export const API_BASE_URL = forPlatform(ENV_API_BASE_URL);
