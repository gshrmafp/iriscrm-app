import type { AttendancePunch, PunchType } from '@/services/api/attendance.api';

export type SelfieCameraParams = {
  type: PunchType;
  latitude: number;
  longitude: number;
  accuracyM: number;
  isMocked: boolean;
};

export type SelfieViewerParams = {
  punch: Pick<AttendancePunch, 'id' | 'type' | 'punchedAt' | 'address' | 'latitude' | 'longitude' | 'bypassAnywhere' | 'withinGeofence'> & {
    officeName?: string | null;
  };
};

export type AttendanceStackParamList = {
  AttendanceHome: undefined;
  SelfieCamera: SelfieCameraParams;
  SelfieViewer: SelfieViewerParams;
  AttendanceLogs: undefined;
  AttendanceDay: { date: string };
  RegularizationForm: { date?: string } | undefined;
  MyRegularizations: undefined;
  ApprovalsInbox: undefined;
};
