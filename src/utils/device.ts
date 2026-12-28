import { Platform } from 'react-native';
import DeviceInfo from 'react-native-device-info';

export interface LoginDevice {
  id: string | null;
  name: string;
  platform: 'ANDROID' | 'IOS' | 'OTHER';
  model: string;
  osVersion: string;
  appVersion: string;
}

/**
 * What the app tells the server at login, so admins can see where each person
 * is signed in. The id is Android's per-app device ID / iOS's vendor ID: stable
 * for this install on this phone, not a hardware serial.
 */
export async function getLoginDevice(): Promise<LoginDevice> {
  const [id, name] = await Promise.all([DeviceInfo.getUniqueId().catch(() => null), DeviceInfo.getDeviceName().catch(() => '')]);
  const model = `${DeviceInfo.getBrand()} ${DeviceInfo.getModel()}`.trim();
  return {
    id,
    // Android often reports a generic name ("Redmi Note 13"); fall back to the model.
    name: (name && name !== 'unknown' ? name : model).slice(0, 120),
    platform: Platform.OS === 'android' ? 'ANDROID' : Platform.OS === 'ios' ? 'IOS' : 'OTHER',
    model: model.slice(0, 120),
    osVersion: `${Platform.OS === 'ios' ? 'iOS' : DeviceInfo.getSystemName()} ${DeviceInfo.getSystemVersion()}`.slice(0, 60),
    appVersion: `${DeviceInfo.getVersion()} (${DeviceInfo.getBuildNumber()})`.slice(0, 40),
  };
}
