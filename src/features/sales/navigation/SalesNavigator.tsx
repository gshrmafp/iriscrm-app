import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { STACK_SCREEN_OPTIONS } from '@/app/navigation/stackOptions';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SalesStackParamList, SalesTabParamList } from './types';
import { DashboardScreen } from '@/features/sales/dashboard/screens/DashboardScreen';
import { LeadsScreen } from '@/features/sales/leads/screens/LeadsScreen';
import { LeadDetailScreen } from '@/features/sales/leads/screens/LeadDetailScreen';
import { LeadCreateScreen } from '@/features/sales/leads/screens/LeadCreateScreen';

import { CustomerDetailScreen } from '@/features/sales/customers/screens/CustomerDetailScreen';
import { CustomerCreateScreen } from '@/features/sales/customers/screens/CustomerCreateScreen';
import { ActivitiesScreen } from '@/features/sales/activities/screens/ActivitiesScreen';
import { EditProfileScreen } from '@/features/profile/screens/EditProfileScreen';
import { NotificationSettingsScreen } from '@/features/profile/screens/NotificationSettingsScreen';
import { ChangePasswordScreen } from '@/features/profile/screens/ChangePasswordScreen';
import { PrivacySecurityScreen } from '@/features/profile/screens/PrivacySecurityScreen';
import { OpportunityDetailScreen } from '@/features/sales/opportunities/screens/OpportunityDetailScreen';
import { NotificationsScreen } from '@/features/sales/notifications/screens/NotificationsScreen';
import { SelfieCameraScreen } from '@/features/attendance/screens/SelfieCameraScreen';

const Tab = createBottomTabNavigator<SalesTabParamList>();
const Stack = createNativeStackNavigator<SalesStackParamList>();

// Dashboard / Leads / Activities. No bar of its own: they're opened from the
// drawer's Sales section, and the app-wide footer is below.
function SalesTabNavigator() {
  return (
    <Tab.Navigator tabBar={() => null} screenOptions={{ headerShown: false, freezeOnBlur: true, animation: 'none' }}>
      <Tab.Screen name="Home" component={DashboardScreen} />
      <Tab.Screen name="Leads" component={LeadsScreen} />
      <Tab.Screen name="Activities" component={ActivitiesScreen} />
    </Tab.Navigator>
  );
}

export function SalesNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{ ...STACK_SCREEN_OPTIONS, animationTypeForReplace: 'push' }}
    >
      <Stack.Screen name="SalesTabs"         component={SalesTabNavigator} />
      <Stack.Screen name="LeadCreate"        component={LeadCreateScreen}
        options={{ animation: 'slide_from_bottom', presentation: 'modal' }} />
      <Stack.Screen name="LeadDetail"        component={LeadDetailScreen} />
      <Stack.Screen name="OpportunityDetail" component={OpportunityDetailScreen} />
      <Stack.Screen name="CustomerDetail"    component={CustomerDetailScreen} />
      <Stack.Screen name="CustomerCreate"    component={CustomerCreateScreen}
        options={{ animation: 'slide_from_bottom', presentation: 'modal' }} />
      <Stack.Screen name="Notifications"     component={NotificationsScreen} />
      <Stack.Screen name="EditProfile"       component={EditProfileScreen} />
      <Stack.Screen name="NotificationSettings" component={NotificationSettingsScreen} />
      <Stack.Screen name="ChangePassword"    component={ChangePasswordScreen} />
      <Stack.Screen name="PrivacySecurity"   component={PrivacySecurityScreen} />
      <Stack.Screen name="SelfieCamera"      component={SelfieCameraScreen} options={{ animation: 'slide_from_bottom' }} />
    </Stack.Navigator>
  );
}
