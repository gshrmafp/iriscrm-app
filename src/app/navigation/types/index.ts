import { NavigatorScreenParams } from '@react-navigation/native';
import { SalesStackParamList } from '@/features/sales/navigation/types';
import { HrmsStackParamList } from '@/features/hrms/navigation/types';
import { AttendanceStackParamList } from '@/features/attendance/navigation/types';
import { LeaveStackParamList } from '@/features/leave/navigation/types';

export type RootStackParamList = {
  Auth: undefined;
  App: undefined;
};

export type AuthStackParamList = {
  Login: undefined;
};

export type AppDrawerParamList = {
  SalesStack: NavigatorScreenParams<SalesStackParamList>;
  AttendanceStack: NavigatorScreenParams<AttendanceStackParamList>;
  LeaveStack: NavigatorScreenParams<LeaveStackParamList>;
  HrmsStack: NavigatorScreenParams<HrmsStackParamList>;
  ProfileScreen: undefined;
};
