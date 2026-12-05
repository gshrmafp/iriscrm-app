import { apiClient, postMultipart } from './client';

// ── Types (mirror the backend /hrms/leave API) ──
export type LeaveKind = 'PAID' | 'UNPAID' | 'COMP_OFF' | 'PER_EVENT' | 'ATTENDANCE';
export type LeaveSession = 'FULL' | 'FIRST_HALF' | 'SECOND_HALF';
export type LeaveRequestStatus = 'PENDING_MANAGER' | 'PENDING_HR' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface LeaveType {
  id: string;
  code: string;
  name: string;
  description: string | null;
  color: string;
  kind: LeaveKind;
  accrualPerMonth: number | null;
  perRequestDays: number | null;
  allowHalfDay: boolean;
  attachmentAfterDays: number | null;
  requiresHrApproval: boolean;
  tracksBalance: boolean;
}

export interface LeaveBalance {
  leaveType: LeaveType;
  tracksBalance: boolean;
  opening: number;
  accrued: number;
  adjusted: number;
  used: number;
  lapsed: number;
  pending: number;
  balance: number;
  available: number;
}

export interface BreakdownDay {
  date: string;
  weight: number;
  session: LeaveSession;
  nonWorking?: 'WEEKLY_OFF' | 'HOLIDAY';
  holidayName?: string;
}

export interface LeavePreview {
  days: number;
  breakdown: BreakdownDay[];
  available: number | null;
  balanceAfter: number | null;
  issue: { code: string; message: string; details: Record<string, unknown> | null } | null;
}

export interface LeaveRequest {
  id: string;
  leaveTypeId: string;
  leaveType: LeaveType;
  fromDate: string;
  toDate: string;
  fromSession: LeaveSession;
  toSession: LeaveSession;
  days: number;
  dayBreakdown: BreakdownDay[];
  dateLabel: string;
  reason: string;
  hasAttachment: boolean;
  attachmentName: string | null;
  status: LeaveRequestStatus;
  managerApproverId: string | null;
  managerApproverName: string | null;
  managerDecidedAt: string | null;
  managerDecidedByName: string | null;
  managerRemark: string | null;
  hrDecidedAt: string | null;
  hrDecidedByName: string | null;
  hrRemark: string | null;
  cancelledAt: string | null;
  cancelledByName: string | null;
  cancelReason: string | null;
  hrApprovers?: { id: string; name: string }[];
  createdAt: string;
  employee: { employeeId: string; userId: string; name: string; department: { name: string } | null; designation: { name: string } | null };
}

export interface LeaveInboxItem extends LeaveRequest {
  canAct: boolean;
  balance: { available: number; balance: number } | null;
  teamOverlap: { name: string; leaveType: string; dateLabel: string }[];
}

export interface CompOffClaim {
  id: string;
  workDate: string;
  days: number;
  reason: string;
  status: LeaveRequestStatus;
  managerRemark: string | null;
  hrRemark: string | null;
  employee: { name: string; department: string | null };
  canAct?: boolean;
}

export interface CompOffEligibleDay {
  date: string;
  workedMinutes: number;
  days: number;
  reason: 'WEEKLY_OFF' | 'HOLIDAY';
  holidayName: string | null;
}

export interface Holiday {
  id: string;
  name: string;
  date: string;
  regionId: string | null;
  region?: { name: string } | null;
}

export interface LeaveRange {
  leaveTypeId: string;
  fromDate: string;
  toDate: string;
  fromSession: LeaveSession;
  toSession: LeaveSession;
}

export const leaveApi = {
  types: () => apiClient.get<LeaveType[]>('/hrms/leave/types'),
  balances: (year: number) => apiClient.get<LeaveBalance[]>('/hrms/leave/me/balances', { params: { year } }),
  myRequests: (year: number) => apiClient.get<LeaveRequest[]>('/hrms/leave/me/requests', { params: { year } }),
  request: (id: string) => apiClient.get<LeaveRequest>(`/hrms/leave/requests/${id}`),
  preview: (body: LeaveRange & { hasAttachment?: boolean }) => apiClient.post<LeavePreview>('/hrms/leave/preview', body),
  apply(body: LeaveRange & { reason: string; attachmentUri?: string | null }) {
    const form = new FormData();
    form.append('leaveTypeId', body.leaveTypeId);
    form.append('fromDate', body.fromDate);
    form.append('toDate', body.toDate);
    form.append('fromSession', body.fromSession);
    form.append('toSession', body.toSession);
    form.append('reason', body.reason);
    if (body.attachmentUri) form.append('attachment', { uri: body.attachmentUri, name: 'document.jpg', type: 'image/jpeg' } as unknown as Blob);
    return postMultipart<LeaveRequest>('/hrms/leave/requests', form);
  },
  cancel: (id: string, reason?: string) => apiClient.post<LeaveRequest>(`/hrms/leave/requests/${id}/cancel`, { reason }),
  decide: (id: string, action: 'approve' | 'reject', remark?: string) => apiClient.post<LeaveRequest>(`/hrms/leave/requests/${id}/${action}`, { remark }),
  inbox: (status: 'PENDING' | 'ALL' = 'PENDING') =>
    apiClient.get<{ leaves: LeaveInboxItem[]; compOffs: CompOffClaim[]; counts: { leaves: number; compOffs: number } }>('/hrms/leave/inbox', { params: { status } }),
  compOff: () => apiClient.get<{ claims: CompOffClaim[]; eligible: CompOffEligibleDay[] }>('/hrms/leave/comp-off'),
  claimCompOff: (body: { workDate: string; reason: string }) => apiClient.post<CompOffClaim>('/hrms/leave/comp-off', body),
  decideCompOff: (id: string, action: 'approve' | 'reject', remark?: string) => apiClient.post<CompOffClaim>(`/hrms/leave/comp-off/${id}/${action}`, { remark }),
  cancelCompOff: (id: string) => apiClient.post<CompOffClaim>(`/hrms/leave/comp-off/${id}/cancel`, {}),
  holidays: (year: number) => apiClient.get<Holiday[]>('/hrms/leave/holidays', { params: { year } }),
  upcomingHolidays: () => apiClient.get<Holiday[]>('/hrms/leave/holidays/upcoming'),
};

export const LEAVE_KEYS = {
  root: ['hrms', 'leave'] as const,
  types: ['hrms', 'leave', 'types'] as const,
  balances: (year: number) => ['hrms', 'leave', 'balances', year] as const,
  requests: (year: number) => ['hrms', 'leave', 'requests', year] as const,
  request: (id: string) => ['hrms', 'leave', 'request', id] as const,
  inbox: ['hrms', 'leave', 'inbox'] as const,
  compOff: ['hrms', 'leave', 'comp-off'] as const,
  holidays: (year: number) => ['hrms', 'leave', 'holidays', year] as const,
  upcoming: ['hrms', 'leave', 'holidays', 'upcoming'] as const,
};

// ── Display helpers ──
export const STATUS_LABEL: Record<LeaveRequestStatus, string> = {
  PENDING_MANAGER: 'Pending · Manager',
  PENDING_HR: 'Pending · HR',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
};
export const STATUS_TONE: Record<LeaveRequestStatus, 'warning' | 'info' | 'success' | 'error' | 'muted'> = {
  PENDING_MANAGER: 'warning',
  PENDING_HR: 'info',
  APPROVED: 'success',
  REJECTED: 'error',
  CANCELLED: 'muted',
};
export const isPending = (s: LeaveRequestStatus) => s === 'PENDING_MANAGER' || s === 'PENDING_HR';

export function formatDays(n: number | null | undefined) {
  if (n == null) return '—';
  const v = Math.round(n * 100) / 100;
  return Number.isInteger(v) ? String(v) : String(v);
}
export const daysWord = (n: number) => `${formatDays(n)} day${n === 1 ? '' : 's'}`;

// Calendar dates as YYYY-MM-DD in the device's local time.
export const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dateOf = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const prettyDate = (iso: string, withWeekday = true) =>
  dateOf(iso).toLocaleDateString('en-IN', { ...(withWeekday ? { weekday: 'short' } : {}), day: 'numeric', month: 'short', year: 'numeric' });

export function canSelfCancel(r: LeaveRequest) {
  if (isPending(r.status)) return true;
  return r.status === 'APPROVED' && r.fromDate.slice(0, 10) > isoOf(new Date());
}

export function namesLabel(people?: { name: string }[] | null) {
  if (!people?.length) return null;
  const shown = people.slice(0, 2).map(p => p.name).join(', ');
  return people.length > 2 ? `${shown} +${people.length - 2}` : shown;
}

// "With Priya (manager), then HR: Meera".
export function pendingWithLabel(r: LeaveRequest) {
  const hr = namesLabel(r.hrApprovers) ?? 'HR';
  if (r.status === 'PENDING_MANAGER') {
    const manager = r.managerApproverName ?? 'your manager';
    return r.leaveType.requiresHrApproval ? `With ${manager} (manager), then HR: ${hr}` : `With ${manager} (manager)`;
  }
  if (r.status === 'PENDING_HR') return `With HR: ${hr}`;
  return null;
}

// Applied → Manager → HR (→ Cancelled). `who` = who acted, or who will act next.
export function timeline(r: LeaveRequest) {
  type Step = { label: string; state: 'done' | 'current' | 'rejected' | 'skipped' | 'todo'; who?: string | null; at?: string | null; note?: string | null };
  const steps: Step[] = [{ label: 'Applied', state: 'done', at: r.createdAt }];
  const rejectedAtManager = r.status === 'REJECTED' && !!r.managerDecidedAt && !r.hrDecidedAt;
  if (r.managerApproverId) {
    steps.push({
      label: 'Manager',
      who: r.managerDecidedByName ?? r.managerApproverName,
      at: r.managerDecidedAt,
      note: r.managerRemark,
      state: rejectedAtManager ? 'rejected' : r.managerDecidedAt ? 'done' : r.status === 'PENDING_MANAGER' ? 'current' : r.hrDecidedAt ? 'skipped' : 'todo',
    });
  }
  if (r.leaveType.requiresHrApproval || !r.managerApproverId || r.hrDecidedAt) {
    steps.push({
      label: 'HR',
      who: r.hrDecidedByName ?? namesLabel(r.hrApprovers),
      at: r.hrDecidedAt,
      note: r.hrRemark,
      state: r.status === 'REJECTED' && r.hrDecidedAt ? 'rejected' : r.hrDecidedAt ? 'done' : r.status === 'PENDING_HR' ? 'current' : r.status === 'REJECTED' || r.status === 'CANCELLED' ? 'skipped' : 'todo',
    });
  }
  if (r.status === 'CANCELLED') steps.push({ label: 'Cancelled', state: 'rejected', who: r.cancelledByName, at: r.cancelledAt, note: r.cancelReason });
  return steps;
}
