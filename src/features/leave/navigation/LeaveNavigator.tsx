import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { STACK_SCREEN_OPTIONS } from '@/app/navigation/stackOptions';
import { LeaveStackParamList } from './types';
import { LeaveHomeScreen } from '@/features/leave/screens/LeaveHomeScreen';
import { ApplyLeaveScreen } from '@/features/leave/screens/ApplyLeaveScreen';
import { DocumentCameraScreen } from '@/features/leave/screens/DocumentCameraScreen';
import { LeaveRequestDetailScreen } from '@/features/leave/screens/LeaveRequestDetailScreen';
import { LeaveApprovalsScreen } from '@/features/leave/screens/LeaveApprovalsScreen';
import { HolidaysScreen } from '@/features/leave/screens/HolidaysScreen';
import { CompOffScreen } from '@/features/leave/screens/CompOffScreen';

const Stack = createNativeStackNavigator<LeaveStackParamList>();

export function LeaveNavigator() {
  return (
    <Stack.Navigator screenOptions={STACK_SCREEN_OPTIONS}>
      <Stack.Screen name="LeaveHome" component={LeaveHomeScreen} />
      <Stack.Screen name="ApplyLeave" component={ApplyLeaveScreen} />
      <Stack.Screen name="DocumentCamera" component={DocumentCameraScreen} options={{ animation: 'slide_from_bottom' }} />
      <Stack.Screen name="LeaveRequestDetail" component={LeaveRequestDetailScreen} />
      <Stack.Screen name="LeaveApprovals" component={LeaveApprovalsScreen} />
      <Stack.Screen name="Holidays" component={HolidaysScreen} />
      <Stack.Screen name="CompOff" component={CompOffScreen} />
    </Stack.Navigator>
  );
}
