import axios from 'axios';
import { API_BASE_URL } from '@/app/config/env';
import { getTokens } from '@/services/storage/secureStorage';
import { apiClient } from './client';

export type DevicePlatform = 'ANDROID' | 'IOS' | 'WEB' | 'OTHER';

export interface UserSession {
  id: string;
  deviceId: string | null;
  deviceName: string;
  platform: DevicePlatform;
  model: string | null;
  osVersion: string | null;
  appVersion: string | null;
  ipAddress: string | null;
  loginAt: string;
  lastSeenAt: string;
  endedAt: string | null;
  status: 'ACTIVE' | 'ENDED' | 'EXPIRED';
  current: boolean;
}

export const SESSION_KEYS = { mine: ['sessions', 'me'] as const };

export const sessionsApi = {
  mine: () => apiClient.get<{ active: UserSession[]; history: UserSession[] }>('/auth/me/sessions'),
  signOut: (id: string) => apiClient.post(`/auth/me/sessions/${id}/sign-out`),
  signOutOthers: () => apiClient.post<{ signedOut: number }>('/auth/me/sessions/sign-out-others'),
};

/**
 * Tells the server this device logged out. Call before clearing tokens.
 * Never throws and never blocks the logout for long.
 */
export async function endServerSession() {
  try {
    const tokens = await getTokens();
    if (!tokens?.refreshToken) return;
    axios.post(`${API_BASE_URL}/auth/logout`, { refreshToken: tokens.refreshToken }, { timeout: 2500 }).catch(() => {});
  } catch {
    // Keychain unavailable — the session simply expires on its own.
  }
}
