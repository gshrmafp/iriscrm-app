import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { HomeStackParamList } from './types';
import { HrHomeScreen } from '@/features/home/screens/HrHomeScreen';
import { MyTeamScreen } from '@/features/home/screens/MyTeamScreen';
import { PeopleSearchScreen } from '@/features/home/screens/PeopleSearchScreen';
import { PersonScreen } from '@/features/home/screens/PersonScreen';
import { SelfieCameraScreen } from '@/features/attendance/screens/SelfieCameraScreen';

const Stack = createNativeStackNavigator<HomeStackParamList>();

// Home is the section's root (the app's common footer sits below it); My Team,
// search and profiles open on top.
export function HomeNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="HrHome" component={HrHomeScreen} />
      <Stack.Screen name="MyTeam" component={MyTeamScreen} options={{ animation: 'slide_from_right', animationDuration: 200 }} />
      <Stack.Screen name="PeopleSearch" component={PeopleSearchScreen} options={{ animation: 'fade' }} />
      <Stack.Screen name="Person" component={PersonScreen} />
      <Stack.Screen name="SelfieCamera" component={SelfieCameraScreen} options={{ animation: 'slide_from_bottom' }} />
    </Stack.Navigator>
  );
}
