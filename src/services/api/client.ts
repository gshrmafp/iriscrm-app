import axios from 'axios';
import { getTokens, storeTokens, clearTokens } from '@/services/storage/secureStorage';
import { API_BASE_URL } from '@/app/config/env';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use(async config => {
  const tokens = await getTokens();
  if (tokens?.accessToken) {
    config.headers.Authorization = `Bearer ${tokens.accessToken}`;
  }
  return config;
});

let isRefreshing = false;
let refreshSubscribers: Array<(token: string) => void> = [];

function onRefreshed(token: string) {
  refreshSubscribers.forEach(cb => cb(token));
  refreshSubscribers = [];
}

// The backend wraps every response as { success, data } (plus a sibling
// `meta` for the few endpoints using the true paginated() helper, e.g.
// /notifications). Every feature API file's types assume `response.data` is
// already unwrapped to that inner `data` (and `meta` when present) — this is
// the one place that unwrapping happens, so it only needs fixing once.
function unwrapEnvelope(body: unknown): unknown {
  if (body && typeof body === 'object' && 'success' in (body as Record<string, unknown>) && 'data' in (body as Record<string, unknown>)) {
    const envelope = body as { data: unknown; meta?: unknown };
    return envelope.meta !== undefined ? { data: envelope.data, meta: envelope.meta } : envelope.data;
  }
  return body;
}

apiClient.interceptors.response.use(
  res => {
    res.data = unwrapEnvelope(res.data);
    return res;
  },
  async error => {
    const original = error.config;
    const isAuthEndpoint = (original?.url as string | undefined)?.includes('/auth/');
    // Rate limited: one toast, stay signed in. Sign-in shows its own message inline.
    if (error.response?.status === 429) {
      if (!(original?.url as string | undefined)?.includes('/auth/login')) notifyRateLimited(error.response?.headers?.['retry-after']);
      return Promise.reject(error);
    }
    if (error.response?.status === 401 && !original._retry && !isAuthEndpoint) {
      if (isRefreshing) {
        return new Promise(resolve => {
          refreshSubscribers.push(token => {
            original.headers.Authorization = `Bearer ${token}`;
            resolve(apiClient(original));
          });
        });
      }
      original._retry = true;
      isRefreshing = true;
      try {
        const tokens = await getTokens();
        if (!tokens?.refreshToken) {
          return Promise.reject(error);
        }
        const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
          refreshToken: tokens.refreshToken,
        });
        const refreshed = unwrapEnvelope(response.data) as { accessToken: string; refreshToken?: string };
        const { accessToken } = refreshed;
        // A login from before session tracking gets a new refresh token once — keep it.
        await storeTokens({ accessToken, refreshToken: refreshed.refreshToken ?? tokens.refreshToken });
        onRefreshed(accessToken);
        original.headers.Authorization = `Bearer ${accessToken}`;
        return apiClient(original);
      } catch (refreshError) {
        // A rate-limited refresh is temporary: keep the session, fail just this request.
        if ((refreshError as { response?: { status?: number } })?.response?.status === 429) {
          notifyRateLimited();
          return Promise.reject(error);
        }
        await clearTokens();
        const { store } = await import('@/app/store');
        const { logout } = await import('@/app/store/slices/authSlice');
        // SESSION_ENDED: an admin (or the user, from another device) signed this phone out.
        const code = (refreshError as { response?: { data?: { error?: { code?: string } } } })?.response?.data?.error?.code;
        store.dispatch(logout(code === 'SESSION_ENDED' ? 'signed-out-remotely' : 'session-expired'));
        return Promise.reject(error);
      } finally {
        isRefreshing = false;
      }
    }
    // The backend's error envelope is { success: false, error: { code, message } }
    // — not { code } at the top level.
    if (error.response?.status === 403 && error.response?.data?.error?.code === 'REGION_INACTIVE') {
      const { store } = await import('@/app/store');
      const { markRegionInactive } = await import('@/app/store/slices/authSlice');
      store.dispatch(markRegionInactive());
    }
    return Promise.reject(error);
  },
);

let lastRateLimitToast = 0;
function notifyRateLimited(retryAfterHeader?: string) {
  if (Date.now() - lastRateLimitToast < 10_000) return;
  lastRateLimitToast = Date.now();
  const s = Number(retryAfterHeader);
  // Lazy import: the toast module pulls in UI code the API layer shouldn't load eagerly.
  import('@/components/feedback/Toast').then(({ toast }) =>
    toast.warning('Too many requests', s > 0 ? `Please wait ${s} second${s === 1 ? '' : 's'} and try again.` : 'Please wait a moment and try again.'),
  );
}

/** React Query retry rule: never retry 4xx (incl. 429); retry network/5xx up to `max` times. */
export function shouldRetry(max: number) {
  return (failureCount: number, error: unknown) => {
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status && status < 500) return false;
    return failureCount < max;
  };
}

// Multipart upload (e.g. attendance selfies). Drops the default JSON
// Content-Type so the boundary is set automatically, and allows longer for
// slow mobile uploads. Token refresh still applies via the interceptors.
export function postMultipart<T>(url: string, form: FormData, timeoutMs = 60000) {
  return apiClient.post<T>(url, form, {
    timeout: timeoutMs,
    headers: { 'Content-Type': 'multipart/form-data' },
    transformRequest: data => data,
  });
}
