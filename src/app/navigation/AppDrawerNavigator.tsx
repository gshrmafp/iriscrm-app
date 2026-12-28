import React, { useMemo } from 'react';
import { endServerSession } from '@/services/api/sessions.api';
import { View, TouchableOpacity, StyleSheet, ScrollView, Image } from 'react-native';
import { createDrawerNavigator, DrawerContentComponentProps } from '@react-navigation/drawer';
import { getFocusedRouteNameFromRoute } from '@react-navigation/native';
import { LayoutDashboard, Settings, LogOut, IdCard, Fingerprint, Palmtree, House, Users, CalendarCheck } from 'lucide-react-native';
import type { SalesTabParamList } from '@/features/sales/navigation/types';
import { useQuery } from '@tanstack/react-query';
import { useTheme, useBrandingInfo } from '@/design-system';
import { brandingLogoUri } from '@/services/api/branding.api';
import { AppText } from '@/components/common/AppText';
import { AppDrawerParamList, MainTabParamList } from './types';
import { hrmsApi } from '@/services/api/hrms.api';
import { ProfileNavigator } from '@/features/profile/navigation/ProfileNavigator';
import { MainTabsNavigator } from './MainTabsNavigator';
import { useAppSelector, useAppDispatch } from '@/app/store/hooks';
import { logout } from '@/app/store/slices/authSlice';
import { clearTokens } from '@/services/storage/secureStorage';
import { usePostLoginPermissions } from '@/hooks/usePostLoginPermissions';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const Drawer = createDrawerNavigator<AppDrawerParamList>();

type DrawerNavItem = {
  name: keyof AppDrawerParamList | 'logout';
  /** Sales items open a specific Sales screen (Dashboard / Leads / Activities). */
  sales?: keyof SalesTabParamList;
  label: string;
  subtitle?: string;
  Icon: React.ComponentType<any>;
  danger?: boolean;
  /** Permission key the user needs to see this item. */
  requires?: string;
};

type DrawerSection = { title?: string; items: DrawerNavItem[] };

const DRAWER_SECTIONS: DrawerSection[] = [
  {
    items: [
      {
        name: 'HomeStack',
        label: 'Home',
        subtitle: 'Clock in, team & colleagues',
        Icon: House,
        requires: 'hr.employee.view',
      },
      {
        name: 'AttendanceStack',
        label: 'Attendance',
        subtitle: 'Punch in & out with selfie',
        Icon: Fingerprint,
        requires: 'hr.attendance.self',
      },
      {
        name: 'LeaveStack',
        label: 'Leave',
        subtitle: 'Apply, balances & holidays',
        Icon: Palmtree,
        requires: 'hr.leave.apply',
      },
      {
        name: 'HrmsStack',
        label: 'My Workspace',
        subtitle: 'Your employee profile',
        Icon: IdCard,
        requires: 'hr.employee.view',
      },
    ],
  },
  {
    title: 'Sales',
    items: [
      {
        name: 'SalesStack',
        sales: 'Home',
        label: 'Dashboard',
        subtitle: 'Pipeline, stages & follow-ups',
        Icon: LayoutDashboard,
        requires: 'sales.dashboard.view',
      },
      {
        name: 'SalesStack',
        sales: 'Leads',
        label: 'Leads',
        subtitle: 'Search and manage your leads',
        Icon: Users,
        requires: 'sales.lead.view',
      },
      {
        name: 'SalesStack',
        sales: 'Activities',
        label: 'Activities',
        subtitle: 'Your follow-up queue',
        Icon: CalendarCheck,
        requires: 'sales.lead.view',
      },
    ],
  },
  {
    title: 'Account',
    items: [
      {
        name: 'ProfileScreen',
        label: 'Profile & Settings',
        subtitle: 'Preferences and account info',
        Icon: Settings,
      },
    ],
  },
  {
    title: 'Session',
    items: [
      {
        name: 'logout',
        label: 'Sign Out',
        subtitle: 'End this session',
        Icon: LogOut,
        danger: true,
      },
    ],
  },
];

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  REGIONAL_ADMIN: 'Regional Admin',
  SALES_MANAGER: 'Sales Manager',
  SALES_EXECUTIVE: 'Sales Executive',
  AUDITOR: 'Auditor',
  HR_ADMIN: 'HR Admin',
};

// Effective permission keys for the signed-in user; drives which modules
// appear in the drawer. Shared cache key so every consumer reuses one fetch.
function useMyPermissions() {
  const { data } = useQuery({
    queryKey: ['auth', 'my-permissions'],
    queryFn: () => hrmsApi.myPermissions().then(r => r.data),
    staleTime: 5 * 60_000,
  });
  return data;
}

// Which Sales screen is showing: Main → SalesStack → SalesTabs → Home | Leads | Activities.
// Before the Sales stack has its own state, it opens on the Dashboard ("Home").
type NavStateLike = { index?: number; routes: { name: string; state?: NavStateLike }[] };
function focusedSalesTab(drawerRoute: { state?: unknown } | undefined): string {
  const main = drawerRoute?.state as NavStateLike | undefined;
  const sales = main?.routes[main.index ?? 0]?.state;
  const tabs = sales?.routes[sales.index ?? 0];
  if (!tabs || tabs.name !== 'SalesTabs') return 'Home';
  return tabs.state?.routes[tabs.state.index ?? 0]?.name ?? 'Home';
}

function CustomDrawerContent(props: DrawerContentComponentProps) {
  const theme = useTheme();
  const logoUri = brandingLogoUri(useBrandingInfo());
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const user = useAppSelector(s => s.auth.user);
  const permissions = useMyPermissions();

  // Until permissions load, show only items that don't need one plus Sales
  // (the long-standing default) so the drawer doesn't flicker for sales users.
  const sections = useMemo(
    () =>
      DRAWER_SECTIONS.map(section => ({
        ...section,
        items: section.items.filter(item =>
          !item.requires
            ? true
            : permissions
            ? permissions.includes(item.requires)
            : item.name === 'SalesStack',
        ),
      })).filter(section => section.items.length > 0),
    [permissions],
  );

  const initials = user?.name
    ? user.name.split(' ').slice(0, 2).map(w => w[0] ?? '').join('').toUpperCase()
    : 'U';
  const displayName = user?.name ?? 'User';
  const roleLabel = ROLE_LABELS[user?.role ?? ''] ?? user?.role ?? 'Sales Rep';

  const handleLogout = async () => {
    await endServerSession();
    await clearTokens();
    dispatch(logout('user'));
  };

  const handleItemPress = (item: DrawerNavItem) => {
    if (item.name === 'logout') {
      handleLogout();
      return;
    }
    // Sections live in the footer tabs inside "Main"; Profile is its own screen.
    // The drawer only auto-closes when its own route changes, and every
    // section shares "Main", so close it ourselves or it stays open on top.
    props.navigation.closeDrawer();
    if (item.name === 'ProfileScreen') props.navigation.navigate('ProfileScreen');
    else if (item.sales) {
      props.navigation.navigate('Main', {
        screen: 'SalesStack',
        params: { screen: 'SalesTabs', params: { screen: item.sales } },
      } as never);
    } else props.navigation.navigate('Main', { screen: item.name as keyof MainTabParamList });
  };

  // Highlight the footer tab that's showing (or Profile).
  const drawerRoute = props.state.routes[props.state.index];
  const currentRouteName = drawerRoute?.name === 'Main' ? getFocusedRouteNameFromRoute(drawerRoute) ?? 'HomeStack' : drawerRoute?.name;
  const currentSalesTab = currentRouteName === 'SalesStack' ? focusedSalesTab(drawerRoute) : null;

  return (
    <View style={[styles.drawer, { backgroundColor: theme.colors.surface }]}>
      {/* Identity header */}
      <View style={[styles.drawerHeader, { backgroundColor: theme.colors.navy, paddingTop: insets.top + 16 }]}>
        {logoUri ? (
          <Image source={{ uri: logoUri }} style={styles.brandLogo} resizeMode="contain" accessibilityLabel="Company logo" />
        ) : null}
        <View style={styles.identityRow}>
          <View style={styles.avatarWrap}>
            <AppText style={styles.avatarText}>{initials}</AppText>
          </View>
          <View style={{ flex: 1 }}>
            <AppText style={styles.drawerName}>{displayName}</AppText>
            <AppText style={styles.drawerRole}>{roleLabel} · IRIS workspace</AppText>
          </View>
        </View>
      </View>

      <ScrollView style={styles.menuList} showsVerticalScrollIndicator={false}>
        {sections.map((section, si) => (
          <View key={si} style={styles.section}>
            {section.title ? (
              <AppText style={[styles.sectionTitle, { color: theme.colors.textMuted }]}>
                {section.title.toUpperCase()}
              </AppText>
            ) : null}
            {section.items.map(item => {
              const focused = !item.danger && currentRouteName === item.name && (!item.sales || item.sales === currentSalesTab);
              const iconColor = item.danger
                ? theme.colors.error
                : focused
                ? theme.colors.primary
                : theme.colors.textSecondary;
              return (
                <TouchableOpacity
                  key={`${item.name}-${item.sales ?? ''}`}
                  onPress={() => handleItemPress(item)}
                  activeOpacity={0.75}
                  style={[
                    styles.menuItem,
                    focused && { backgroundColor: theme.colors.primaryLight },
                    { borderRadius: theme.radii.md },
                  ]}
                >
                  <View
                    style={[
                      styles.menuIconWrap,
                      {
                        backgroundColor: item.danger
                          ? '#FEE2E2'
                          : focused
                          ? theme.colors.primary
                          : theme.colors.surfaceAlt,
                      },
                    ]}
                  >
                    <item.Icon
                      size={18}
                      color={focused ? '#FFF' : iconColor}
                      strokeWidth={2}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppText
                      style={styles.menuItemLabel}
                      color={item.danger ? theme.colors.error : focused ? theme.colors.primary : theme.colors.text}
                    >
                      {item.label}
                    </AppText>
                    {item.subtitle ? (
                      <AppText style={styles.menuItemSub} color={theme.colors.textMuted}>
                        {item.subtitle}
                      </AppText>
                    ) : null}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </ScrollView>

      <View style={[styles.drawerFooter, { borderTopColor: theme.colors.border, paddingBottom: insets.bottom + 4 }]}>
        <AppText style={styles.version} color={theme.colors.textMuted}>IRIS CRM · v1.0.0</AppText>
      </View>
    </View>
  );
}

export function AppDrawerNavigator() {
  usePostLoginPermissions();

  return (
    <Drawer.Navigator
      // Everyone starts on the HR Home (clock in, team, colleagues); Sales and
      // the rest are one tap away in the drawer.
      initialRouteName="Main"
      drawerContent={props => <CustomDrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
        drawerType: 'slide',
        drawerStyle: { width: '78%' },
        overlayColor: 'rgba(0,0,0,0.45)',
        swipeEdgeWidth: 60,
      }}
    >
      <Drawer.Screen name="Main" component={MainTabsNavigator} />
      <Drawer.Screen name="ProfileScreen" component={ProfileNavigator} />
    </Drawer.Navigator>
  );
}

const styles = StyleSheet.create({
  drawer: { flex: 1 },

  drawerHeader: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 16,
  },
  brandLogo: { height: 28, width: 140, alignSelf: 'flex-start' },
  identityRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatarWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarText: { fontSize: 20, fontFamily: 'Inter-Bold', color: '#FFF' },
  drawerName: { fontSize: 16, fontFamily: 'Inter-SemiBold', color: '#FFF', lineHeight: 21 },
  drawerRole: { fontSize: 12, fontFamily: 'Inter-Regular', color: 'rgba(255,255,255,0.65)', marginTop: 2 },

  menuList: { flex: 1, paddingTop: 8 },
  section: { marginBottom: 4 },
  sectionTitle: {
    fontSize: 10,
    fontFamily: 'Inter-SemiBold',
    letterSpacing: 1.1,
    paddingHorizontal: 20,
    paddingVertical: 8,
    paddingBottom: 4,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginHorizontal: 10,
    marginBottom: 2,
  },
  menuIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  menuItemLabel: { fontSize: 15, fontFamily: 'Inter-Medium' },
  menuItemSub: { fontSize: 12, fontFamily: 'Inter-Regular', marginTop: 1 },

  drawerFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
    paddingHorizontal: 20,
  },
  version: { fontSize: 12, fontFamily: 'Inter-Regular', textAlign: 'center' },
});
