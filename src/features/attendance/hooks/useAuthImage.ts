import { useEffect, useState } from 'react';
import { getTokens } from '@/services/storage/secureStorage';
import { API_BASE_URL } from '@/app/config/env';

// Image source for an API path that needs the bearer token (`path` after the
// API base, e.g. "/hrms/employees/EMP042/photo"). Null until the token is read.
export function useAuthImageSource(path?: string | null) {
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    getTokens().then(t => alive && setToken(t?.accessToken ?? null));
    return () => {
      alive = false;
    };
  }, [path]);
  if (!path || !token) return null;
  return { uri: `${API_BASE_URL}${path}`, headers: { Authorization: `Bearer ${token}` } };
}

// Image source for a punch selfie (the endpoint needs the bearer token).
export function useSelfieSource(punchId?: string | null) {
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    getTokens().then(t => alive && setToken(t?.accessToken ?? null));
    return () => {
      alive = false;
    };
  }, []);
  if (!punchId || !token) return null;
  return { uri: `${API_BASE_URL}/hrms/attendance/punches/${punchId}/selfie`, headers: { Authorization: `Bearer ${token}` } };
}
