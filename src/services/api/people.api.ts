import { apiClient } from './client';
import type { Holiday } from './leave.api';

export interface Person {
  userId: string;
  employeeId: string;
  name: string;
  email: string;
  role: string;
  designation: string | null;
  department: { id: string; name: string } | null;
  region: { id: string; name: string };
  workLocation: string | null;
}

export interface TodayStatus {
  inAt: string | null;
  late: boolean;
  onTime: boolean;
  remote: boolean;
  onLeave: boolean;
}
export type Teammate = Person & { today: TodayStatus };

export interface OffEntry {
  person: Person;
  fromDate: string;
  toDate: string;
}

export interface MyTeam {
  departments: { id: string; name: string; people: number }[];
  manager: Teammate | null;
  peers: Teammate[];
  reports: Teammate[];
  counts: { all: number; late: number; onTime: number; remote: number; onLeave: number };
  offThisWeek: OffEntry[];
}

export interface Celebration {
  person: Person;
  kind: 'BIRTHDAY' | 'ANNIVERSARY';
  date: string;
  years: number | null;
}

export interface HomeFeed {
  celebrations: Celebration[];
  offThisWeek: OffEntry[];
  upcomingHolidays: Holiday[];
}

export type ActivityKind =
  | 'CLOCK_IN'
  | 'CLOCK_OUT'
  | 'LEAVE_APPLIED'
  | 'LEAVE_APPROVED'
  | 'LEAVE_REJECTED'
  | 'LEAVE_CANCELLED'
  | 'LEAVE_DECIDED_BY_ME'
  | 'LEAD_CREATED'
  | 'FOLLOW_UP_SCHEDULED'
  | 'FOLLOW_UP_DONE'
  | 'MEETING_LOGGED'
  | 'OPPORTUNITY_CREATED';

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  title: string;
  subtitle: string | null;
  at: string;
  target: { type: 'lead' | 'leaveRequest' | 'attendance'; id: string } | null;
}

export interface PeoplePage {
  items: Person[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export const peopleApi = {
  search: (params: { q?: string; departmentId?: string; regionId?: string; page?: number; pageSize?: number }) =>
    apiClient.get<PeoplePage>('/hrms/people', { params }),
  person: (userId: string) => apiClient.get<Person & { manager: { id: string; name: string } | null }>(`/hrms/people/${userId}`),
  myTeam: () => apiClient.get<MyTeam>('/hrms/people/me/team'),
  home: () => apiClient.get<HomeFeed>('/hrms/home'),
  activity: (limit = 15) => apiClient.get<ActivityItem[]>('/hrms/home/activity', { params: { limit } }),
  departments: () => apiClient.get<{ id: string; name: string; code: string }[]>('/hrms/departments'),
  regions: () => apiClient.get<{ id: string; name: string; code: string }[]>('/regions'),
};

export const PEOPLE_KEYS = {
  root: ['hrms', 'people'] as const,
  home: ['hrms', 'people', 'home'] as const,
  activity: ['hrms', 'people', 'activity'] as const,
  team: ['hrms', 'people', 'team'] as const,
  person: (id: string) => ['hrms', 'people', 'person', id] as const,
  search: (p: { q?: string; departmentId?: string; regionId?: string }) => ['hrms', 'people', 'search', p] as const,
  departments: ['hrms', 'people', 'departments'] as const,
  regions: ['hrms', 'people', 'regions'] as const,
};

export const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  REGIONAL_ADMIN: 'Regional Admin',
  SALES_MANAGER: 'Sales Manager',
  SALES_EXECUTIVE: 'Sales Executive',
  AUDITOR: 'Auditor',
  HR_ADMIN: 'HR Admin',
};
export const titleOf = (p: Pick<Person, 'designation' | 'role'>) => p.designation ?? ROLE_LABEL[p.role] ?? p.role;

const fmtDay = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
};
// "09 - 11 Dec" / "09 Dec"
export function rangeLabel(from: string, to: string) {
  if (from.slice(0, 10) === to.slice(0, 10)) return fmtDay(from);
  const a = fmtDay(from);
  const b = fmtDay(to);
  return a.slice(3) === b.slice(3) ? `${a.slice(0, 2)} - ${b}` : `${a} - ${b}`;
}
// "Today" / "Tomorrow" / "11 Dec"
export function relativeDay(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((date.getTime() - today.getTime()) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  return fmtDay(iso);
}

// "Just now" / "25 min ago" / "3h ago" / "Yesterday, 4:10 pm" / "5 Dec, 4:10 pm"
export function timeAgo(iso: string) {
  const at = new Date(iso);
  const mins = Math.floor((Date.now() - at.getTime()) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  if (mins < 6 * 60) return `${Math.floor(mins / 60)}h ago`;
  const time = at.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (at.toDateString() === today.toDateString()) return `Today, ${time}`;
  if (at.toDateString() === yesterday.toDateString()) return `Yesterday, ${time}`;
  return `${at.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${time}`;
}
