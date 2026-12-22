import { Platform } from 'react-native';
import DeviceInfo from 'react-native-device-info';
import { apiClient, postMultipart } from './client';

export type PunchType = 'IN' | 'OUT';
export type AttendanceStatus =
  | 'PRESENT' | 'LATE' | 'HALF_DAY' | 'ABSENT' | 'WEEKLY_OFF' | 'MISSED_PUNCH' | 'REGULARIZED' | 'ON_LEAVE' | 'HOLIDAY' | 'WFH' | 'ON_DUTY';
export type RegularizationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface AllowedFence {
  id: string;
  name: string;
  address: string | null;
  latitude: number;
  longitude: number;
  radiusM: number;
}

export interface AttendancePunch {
  id: string;
  type: PunchType;
  source: 'MOBILE' | 'WEB' | 'SYSTEM';
  punchedAt: string;
  workDate: string;
  distanceM: number | null;
  accuracyM: number | null;
  withinGeofence: boolean;
  bypassAnywhere: boolean;
  hasSelfie: boolean;
  address?: string | null;
  latitude: number | null;
  longitude: number | null;
  nearestGeofence?: { name: string } | null;
}

export interface AttendanceDay {
  id: string;
  workDate: string;
  shiftStartAt?: string | null;
  shiftEndAt?: string | null;
  shift?: { id: string; name: string } | null;
  firstInAt: string | null;
  lastOutAt: string | null;
  workedMinutes: number;
  lateMinutes: number;
  status: AttendanceStatus;
  hasOpenPunch: boolean;
}

export interface ShiftSummary {
  id: string;
  name: string;
  startMinute: number;
  endMinute: number;
  weeklyOffs: number[];
  isWeeklyOff: boolean;
}

export interface MyToday {
  employee: { id: string; userId: string; name: string; punchAnywhere: boolean };
  serverTime: string;
  workDate: string;
  shift: ShiftSummary | null;
  day: AttendanceDay | null;
  punches: AttendancePunch[];
  nextAction: PunchType;
  openSince: string | null;
  fences: AllowedFence[];
  maxAccuracyM: number;
  leaveToday?: { requestId: string; code: string; name: string; color: string; weight: number; kind: 'LEAVE' | 'WFH' | 'ON_DUTY' } | null;
  holidayToday?: { id: string; name: string } | null;
}

export interface AttendanceMonth {
  month: string;
  days: AttendanceDay[];
  summary: Partial<Record<AttendanceStatus, number>>;
  workedMinutes: number;
}

export interface RegularizationRequest {
  id: string;
  workDate: string;
  requestedInAt: string;
  requestedOutAt: string;
  reason: string;
  status: RegularizationStatus;
  approverName: string | null;
  decidedByName: string | null;
  decisionRemark: string | null;
  employee?: { userId: string; user: { name: string } };
}

export interface PunchUpload {
  type: PunchType;
  latitude: number;
  longitude: number;
  accuracyM: number;
  isMocked: boolean;
  idempotencyKey: string;
  selfieUri: string;
}

export const attendanceApi = {
  today: () => apiClient.get<MyToday>('/hrms/attendance/me/today'),
  month: (month: string) => apiClient.get<AttendanceMonth>('/hrms/attendance/me/days', { params: { month } }),
  myPunches: (from: string, to: string) => apiClient.get<AttendancePunch[]>('/hrms/attendance/me/punches', { params: { from, to } }),
  reverseGeocode: (lat: number, lng: number) => apiClient.get<{ address: string | null }>('/geo/reverse-geocode', { params: { lat, lng } }),

  async punch(p: PunchUpload) {
    const form = new FormData();
    form.append('type', p.type);
    form.append('source', 'MOBILE');
    form.append('latitude', String(p.latitude));
    form.append('longitude', String(p.longitude));
    form.append('accuracyM', String(Math.round(p.accuracyM * 10) / 10));
    form.append('isMocked', String(p.isMocked));
    form.append('idempotencyKey', p.idempotencyKey);
    form.append('clientTime', new Date().toISOString());
    form.append('platform', Platform.OS);
    form.append('deviceModel', `${DeviceInfo.getBrand()} ${DeviceInfo.getModel()}`);
    form.append('appVersion', DeviceInfo.getVersion());
    try {
      form.append('deviceId', await DeviceInfo.getUniqueId());
    } catch {
      /* optional */
    }
    form.append('selfie', { uri: p.selfieUri, name: 'selfie.jpg', type: 'image/jpeg' } as unknown as Blob);
    return postMultipart<{ punch: AttendancePunch; day: AttendanceDay; replayed: boolean }>('/hrms/attendance/punch', form);
  },

  createRegularization: (body: { workDate: string; requestedInAt: string; requestedOutAt: string; reason: string }) =>
    apiClient.post<RegularizationRequest>('/hrms/regularizations', body),
  myRegularizations: () => apiClient.get<RegularizationRequest[]>('/hrms/regularizations/mine'),
  inbox: () => apiClient.get<RegularizationRequest[]>('/hrms/regularizations/inbox', { params: { status: 'PENDING' } }),
  decide: (id: string, action: 'approve' | 'reject' | 'cancel', remark?: string) =>
    apiClient.post<RegularizationRequest>(`/hrms/regularizations/${id}/${action}`, action === 'cancel' ? {} : { remark }),
};

export const ATTENDANCE_KEYS = {
  root: ['hrms', 'attendance'] as const,
  today: ['hrms', 'attendance', 'today'] as const,
  month: (m: string) => ['hrms', 'attendance', 'month', m] as const,
  punches: (from: string, to: string) => ['hrms', 'attendance', 'punches', from, to] as const,
  mine: ['hrms', 'attendance', 'regularizations', 'mine'] as const,
  inbox: ['hrms', 'attendance', 'regularizations', 'inbox'] as const,
};

// ── Display helpers (company HR timezone = IST) ──
export const HR_TIMEZONE = 'Asia/Kolkata';
export const STATUS_LABELS: Record<AttendanceStatus, string> = {
  PRESENT: 'Present',
  LATE: 'Late',
  HALF_DAY: 'Half day',
  ABSENT: 'Absent',
  WEEKLY_OFF: 'Weekly off',
  MISSED_PUNCH: 'Missed punch',
  REGULARIZED: 'Regularized',
  ON_LEAVE: 'On leave',
  HOLIDAY: 'Holiday',
  WFH: 'Work from home',
  ON_DUTY: 'On duty',
};

export function formatTime(iso?: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: HR_TIMEZONE });
}

export function formatDuration(minutes: number) {
  const m = Math.max(0, Math.round(minutes));
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}

// Live counter while punched in, to the second: "2h 05m 37s".
export function formatDurationLive(minutes: number) {
  const total = Math.max(0, Math.floor(minutes * 60));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

export function minuteLabel(minute: number) {
  const m = ((minute % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function todayIso() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: HR_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

export function hrDateTimeToIso(date: string, time: string) {
  return new Date(`${date}T${time}:00+05:30`).toISOString();
}

// "85 m" below a kilometre (rounded to 10 m when `coarse`), "1.2 km" / "32.8 km" above.
export function formatDistance(meters: number, coarse = false) {
  if (meters < 1000) return `${coarse ? Math.round(meters / 10) * 10 : Math.round(meters)} m`;
  const km = meters / 1000;
  return km < 100 ? `${km.toFixed(1)} km` : `${Math.round(km).toLocaleString('en-IN')} km`;
}

// Nominatim's long address → "Place, City" (e.g. "Cyber Hub, Gurugram").
export function shortAddress(address?: string | null) {
  if (!address) return null;
  const parts = address
    .split(',')
    .map(p => p.trim())
    .filter(Boolean)
    .slice(0, -1) // country
    .filter(p => !/^\d[\d\s-]*$/.test(p) && !/\b(district|county|division|tehsil)\b/i.test(p));
  if (parts.length === 0) return address;
  if (parts.length < 3) return parts.join(', ');
  return `${parts[0]}, ${parts[parts.length - 2]}`;
}

// 09:34 AM / 09:34:26 AM in the HR timezone.
export function formatClock(iso?: string | null, seconds = false) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', ...(seconds ? { second: '2-digit' } : {}), hour12: true, timeZone: HR_TIMEZONE }).toUpperCase();
}

export function minute12(minute: number) {
  const m = ((minute % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return `${String(h % 12 === 0 ? 12 : h % 12).padStart(2, '0')}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export function addDaysIso(date: string, days: number) {
  return new Date(new Date(`${date}T00:00:00Z`).getTime() + days * 86400000).toISOString().slice(0, 10);
}

// Keka-style label + tone for a day.
export function dayBadge(day: AttendanceDay | null | undefined): { label: string; tone: 'success' | 'warning' | 'error' | 'muted' | 'info' } | null {
  if (!day) return null;
  switch (day.status) {
    case 'PRESENT':
      return { label: 'ON TIME', tone: 'success' };
    case 'LATE': {
      const m = day.lateMinutes;
      return { label: `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} LATE`, tone: 'warning' };
    }
    case 'HALF_DAY':
      return { label: 'HALF DAY', tone: 'warning' };
    case 'MISSED_PUNCH':
      return { label: 'SWIPE MISSING', tone: 'error' };
    case 'ABSENT':
      return { label: 'ABSENT', tone: 'error' };
    case 'REGULARIZED':
      return { label: 'REGULARIZED', tone: 'info' };
    case 'WEEKLY_OFF':
      return { label: 'WEEKLY OFF', tone: 'muted' };
    case 'WFH':
    case 'ON_DUTY':
      return { label: day.status === 'WFH' ? 'WFH' : 'ON DUTY', tone: 'success' };
    default:
      return { label: STATUS_LABELS[day.status].toUpperCase(), tone: 'info' };
  }
}

export function distanceMeters(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function nearestFence(point: { latitude: number; longitude: number }, fences: AllowedFence[]) {
  let best: { fence: AllowedFence; distanceM: number; inside: boolean } | null = null;
  for (const fence of fences) {
    const distanceM = distanceMeters(point, fence);
    const m = { fence, distanceM, inside: distanceM <= fence.radiusM };
    const score = (x: typeof m) => (x.inside ? x.distanceM : x.distanceM - x.fence.radiusM);
    if (!best || (m.inside && !best.inside) || (m.inside === best.inside && score(m) < score(best))) best = m;
  }
  return best;
}

export function newIdempotencyKey() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${Math.random().toString(36).slice(2, 10)}`;
}
