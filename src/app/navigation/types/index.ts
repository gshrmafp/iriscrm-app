import { NavigatorScreenParams } from '@react-navigation/native';
import { SalesStackParamList } from '@/features/sales/navigation/types';
import { HrmsStackParamList } from '@/features/hrms/navigation/types';
import { AttendanceStackParamList } from '@/features/attendance/navigation/types';
import { LeaveStackParamList } from '@/features/leave/navigation/types';
import { HomeStackParamList } from '@/features/home/navigation/types';

export type RootStackParamList = {
  Auth: undefined;
  App: undefined;
};

export type AuthStackParamList = {
  Login: undefined;
};

// The common footer: one tab per section. Tab names match the old drawer
// routes, so `navigate('LeaveStack', { screen: … })` works from anywhere.
export type MainTabParamList = {
  HomeStack: NavigatorScreenParams<HomeStackParamList>;
  SalesStack: NavigatorScreenParams<SalesStackParamList>;
  AttendanceStack: NavigatorScreenParams<AttendanceStackParamList>;
  LeaveStack: NavigatorScreenParams<LeaveStackParamList>;
  HrmsStack: NavigatorScreenParams<HrmsStackParamList>;
};

// Drawer screens are Main (the footer tabs) and Profile; the tab names are
// included so nested screens can navigate to a section directly.
export type AppDrawerParamList = MainTabParamList & {
  Main: NavigatorScreenParams<MainTabParamList>;
  ProfileScreen: undefined;
};
