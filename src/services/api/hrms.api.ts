import { apiClient } from './client';
import { API_BASE_URL } from '@/app/config/env';

export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN' | 'CONSULTANT';
export type EmployeeLifecycleStatus = 'ONBOARDING' | 'PROBATION' | 'CONFIRMED' | 'NOTICE' | 'EXITED';

export type HrDocumentCategory =
  | 'RESUME' | 'OFFER_LETTER' | 'APPOINTMENT_LETTER' | 'ID_PROOF' | 'ADDRESS_PROOF' | 'EDUCATION'
  | 'EXPERIENCE' | 'POLICY' | 'AADHAAR' | 'PAN' | 'BANK_PROOF' | 'OTHER';

export interface PersonRef {
  id: string;
  name: string;
  email?: string | null;
}

export interface Employee {
  id: string;
  userId: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    status: 'ACTIVE' | 'INACTIVE';
    regionId: string;
    region?: { id: string; code: string; name: string } | null;
    reportingTo: { id: string; name: string } | null;
    firstName?: string | null;
    lastName?: string | null;
  };
  // Reporting hierarchy beyond the reporting manager.
  alternateManager?: PersonRef | null;
  coordinator?: PersonRef | null;
  accountsManager?: PersonRef | null;
  groupMemberships?: { group: { id: string; name: string; active: boolean } }[];
  photoStorageKey?: string | null;
  currentCity?: string | null;
  currentState?: string | null;
  currentPincode?: string | null;
  permanentCity?: string | null;
  permanentState?: string | null;
  permanentPincode?: string | null;
  // Own weekly offs (0 = Sunday … 6 = Saturday); empty = the shift's.
  weeklyOffsOverride?: number[];
  phone?: string | null;
  personalEmail?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  currentAddress?: string | null;
  permanentAddress?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyContactRel?: string | null;
  designation?: { id: string; code: string; name: string } | null;
  department?: { id: string; code: string; name: string } | null;
  employmentType: EmploymentType;
  lifecycleStatus: EmployeeLifecycleStatus;
  joiningDate?: string | null;
  probationEndsOn?: string | null;
  confirmedOn?: string | null;
  noticePeriodDays?: number | null;
  workLocation?: string | null;
}

export interface UpdateMyEmployeeBody {
  phone?: string | null;
  personalEmail?: string | null;
  currentAddress?: string | null;
  currentCity?: string | null;
  currentState?: string | null;
  currentPincode?: string | null;
  permanentAddress?: string | null;
  permanentCity?: string | null;
  permanentState?: string | null;
  permanentPincode?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyContactRel?: string | null;
}

// Bank & IDs. For the person themself every number comes back masked.
export interface EmployeeStatutory {
  employeeId: string;
  masked: boolean;
  bankId?: string | null;
  bankName: string | null;
  accountHolderName?: string | null;
  ifsc: string | null;
  bankAccount: string | null;
  pan: string | null;
  aadhaar: string | null;
  uan: string | null;
  pfNumber: string | null;
  esiNumber: string | null;
  updatedAt: string | null;
}

export interface HrDocument {
  id: string;
  category: HrDocumentCategory;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  verifiedById: string | null;
  verifiedAt: string | null;
  createdAt: string;
}

export const hrmsApi = {
  myPermissions: () => apiClient.get<string[]>('/auth/me/permissions'),
  getMyEmployee: () => apiClient.get<Employee>('/hrms/employees/me'),
  updateMyEmployee: (body: UpdateMyEmployeeBody) => apiClient.patch<Employee>('/hrms/employees/me', body),
  getStatutory: (employeeCode: string) => apiClient.get<EmployeeStatutory>(`/hrms/employees/${employeeCode}/statutory`),
  listDocuments: (employeeCode: string) => apiClient.get<HrDocument[]>(`/hrms/employees/${employeeCode}/documents`),
  // A 5-minute link that opens the file without auth headers (browser / viewer).
  documentLink: (employeeCode: string, documentId: string) =>
    apiClient.post<{ path: string; expiresAt: string }>(`/hrms/employees/${employeeCode}/documents/${documentId}/link`),
};

export const documentLinkUrl = (path: string) => `${API_BASE_URL}${path}`;

// The photo endpoint needs the bearer token; `v` changes with each new photo
// so the image cache never shows an old one.
export const employeePhotoPath = (employeeCode: string, photoKey: string) =>
  `/hrms/employees/${employeeCode}/photo?v=${encodeURIComponent(photoKey)}`;

export const DOCUMENT_CATEGORY_LABELS: Record<HrDocumentCategory, string> = {
  RESUME: 'Resume',
  OFFER_LETTER: 'Offer letter',
  APPOINTMENT_LETTER: 'Appointment letter',
  ID_PROOF: 'Identity proof',
  ADDRESS_PROOF: 'Address proof',
  EDUCATION: 'Education certificate',
  EXPERIENCE: 'Experience letter',
  POLICY: 'Signed policy',
  AADHAAR: 'Aadhaar card',
  PAN: 'PAN card',
  BANK_PROOF: 'Bank proof',
  OTHER: 'Other',
};

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const formatWeekdays = (days?: number[] | null) =>
  days && days.length ? [...days].sort((a, b) => a - b).map(d => WEEKDAY_LABELS[d]).join(', ') : null;

export const LIFECYCLE_LABELS: Record<EmployeeLifecycleStatus, string> = {
  ONBOARDING: 'Onboarding',
  PROBATION: 'Probation',
  CONFIRMED: 'Confirmed',
  NOTICE: 'Notice period',
  EXITED: 'Exited',
};

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  FULL_TIME: 'Full-time',
  PART_TIME: 'Part-time',
  CONTRACT: 'Contract',
  INTERN: 'Intern',
  CONSULTANT: 'Consultant',
};

// HR dates are stored at UTC midnight — format in UTC so they never shift a day.
export function formatHrDate(value?: string | null): string {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function apiErrorMessage(err: any, fallback: string): string {
  return err?.response?.data?.error?.message ?? err?.response?.data?.message ?? err?.message ?? fallback;
}
