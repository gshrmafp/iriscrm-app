import { SelfieCameraParams } from '@/features/attendance/navigation/types';

export type HomeStackParamList = {
  HrHome: undefined;
  MyTeam: undefined;
  PeopleSearch: { departmentId?: string; departmentName?: string } | undefined;
  Person: { userId: string };
  SelfieCamera: SelfieCameraParams;
};
