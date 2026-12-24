import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { STACK_SCREEN_OPTIONS } from '@/app/navigation/stackOptions';
import { ProfileScreen } from '@/features/profile/screens/ProfileScreen';
import { EditProfileScreen } from '@/features/profile/screens/EditProfileScreen';
import { NotificationSettingsScreen } from '@/features/profile/screens/NotificationSettingsScreen';
import { ChangePasswordScreen } from '@/features/profile/screens/ChangePasswordScreen';
import { PrivacySecurityScreen } from '@/features/profile/screens/PrivacySecurityScreen';

export type ProfileStackParamList = {
  ProfileHome: undefined;
  EditProfile: undefined;
  NotificationSettings: undefined;
  ChangePassword: undefined;
  PrivacySecurity: undefined;
};

const Stack = createNativeStackNavigator<ProfileStackParamList>();

// "Profile & Settings" in the drawer. Its sub-pages used to live only in the
// Sales stack, which the drawer's Profile screen can't reach (and people
// without Sales don't have), so they get their own stack here.
export function ProfileNavigator() {
  return (
    <Stack.Navigator screenOptions={STACK_SCREEN_OPTIONS}>
      <Stack.Screen name="ProfileHome" component={ProfileScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="NotificationSettings" component={NotificationSettingsScreen} />
      <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
      <Stack.Screen name="PrivacySecurity" component={PrivacySecurityScreen} />
    </Stack.Navigator>
  );
}
