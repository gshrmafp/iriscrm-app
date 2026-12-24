import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { STACK_SCREEN_OPTIONS } from '@/app/navigation/stackOptions';
import { AttendanceStackParamList } from './types';
import { AttendanceHomeScreen } from '@/features/attendance/screens/AttendanceHomeScreen';
import { SelfieCameraScreen } from '@/features/attendance/screens/SelfieCameraScreen';
import { SelfieViewerScreen } from '@/features/attendance/screens/SelfieViewerScreen';
import { AttendanceLogsScreen } from '@/features/attendance/screens/AttendanceLogsScreen';
import { AttendanceDayScreen } from '@/features/attendance/screens/AttendanceDayScreen';
import { RegularizationFormScreen } from '@/features/attendance/screens/RegularizationFormScreen';
import { MyRegularizationsScreen } from '@/features/attendance/screens/MyRegularizationsScreen';
import { ApprovalsInboxScreen } from '@/features/attendance/screens/ApprovalsInboxScreen';

const Stack = createNativeStackNavigator<AttendanceStackParamList>();

export function AttendanceNavigator() {
  return (
    <Stack.Navigator screenOptions={STACK_SCREEN_OPTIONS}>
      <Stack.Screen name="AttendanceHome" component={AttendanceHomeScreen} />
      <Stack.Screen name="SelfieCamera" component={SelfieCameraScreen} options={{ animation: 'slide_from_bottom' }} />
      <Stack.Screen name="SelfieViewer" component={SelfieViewerScreen} options={{ animation: 'fade' }} />
      <Stack.Screen name="AttendanceLogs" component={AttendanceLogsScreen} />
      <Stack.Screen name="AttendanceDay" component={AttendanceDayScreen} />
      <Stack.Screen name="RegularizationForm" component={RegularizationFormScreen} />
      <Stack.Screen name="MyRegularizations" component={MyRegularizationsScreen} />
      <Stack.Screen name="ApprovalsInbox" component={ApprovalsInboxScreen} />
    </Stack.Navigator>
  );
}
