import { SelfieCameraParams } from '@/features/attendance/navigation/types';
import type { NavigatorScreenParams } from '@react-navigation/native';

export type SalesTabParamList = {
  Home: undefined;
  Leads: { filter?: string; ownerId?: string } | undefined;
  Activities: undefined;
  Profile: undefined;
};

export type SalesStackParamList = {
  SalesTabs: NavigatorScreenParams<SalesTabParamList> | undefined;
  LeadDetail: { id: string };
  LeadCreate: { resumeLeadId?: string } | undefined;
  OpportunityDetail: { id: string };
  CustomerDetail: { id: string };
  CustomerCreate: undefined;
  Notifications: undefined;
  EditProfile: undefined;
  NotificationSettings: undefined;
  ChangePassword: undefined;
  PrivacySecurity: undefined;
  // Clock In / Clock Out from the Home card.
  SelfieCamera: SelfieCameraParams;
};
