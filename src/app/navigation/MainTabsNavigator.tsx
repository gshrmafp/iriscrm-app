import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { createBottomTabNavigator, BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { getFocusedRouteNameFromRoute, RouteProp } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Fingerprint, House, IdCard, LayoutDashboard, Palmtree } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { AppText } from '@/components/common/AppText';
import { hrmsApi } from '@/services/api/hrms.api';
import { HomeNavigator } from '@/features/home/navigation/HomeNavigator';
import { SalesNavigator } from '@/features/sales/navigation/SalesNavigator';
import { AttendanceNavigator } from '@/features/attendance/navigation/AttendanceNavigator';
import { LeaveNavigator } from '@/features/leave/navigation/LeaveNavigator';
import { HrmsNavigator } from '@/features/hrms/navigation/HrmsNavigator';
import { MainTabParamList } from './types';
import { SkeletonList } from '@/components/feedback';
import { useAppSelector } from '@/app/store/hooks';
import { isSalesRole } from '@/utils/roles';

const Tab = createBottomTabNavigator<MainTabParamList>();

type TabDef = {
  name: keyof MainTabParamList;
  label: string;
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  requires: string;
  component: React.ComponentType;
  // The section's first screen(s) — the footer shows only there.
  roots: string[];
};

const TABS: TabDef[] = [
  { name: 'HomeStack', label: 'Home', Icon: House, requires: 'hr.employee.view', component: HomeNavigator, roots: ['HrHome'] },
  { name: 'SalesStack', label: 'Sales', Icon: LayoutDashboard, requires: 'sales.lead.view', component: SalesNavigator, roots: ['SalesTabs'] },
  { name: 'AttendanceStack', label: 'Attendance', Icon: Fingerprint, requires: 'hr.attendance.self', component: AttendanceNavigator, roots: ['AttendanceHome'] },
  { name: 'LeaveStack', label: 'Leave', Icon: Palmtree, requires: 'hr.leave.apply', component: LeaveNavigator, roots: ['LeaveHome'] },
  { name: 'HrmsStack', label: 'Workspace', Icon: IdCard, requires: 'hr.employee.view', component: HrmsNavigator, roots: ['MyHrProfile'] },
];

function isRootScreen(route: RouteProp<MainTabParamList>, tab: TabDef) {
  const focused = getFocusedRouteNameFromRoute(route);
  return !focused || tab.roots.includes(focused);
}

// Mount the other sections quietly once the first screen has settled, one at a
// time, so the first switch to Sales / Leave / … is instant instead of
// building the whole screen (and its data) mid-animation.
function usePreloadTabs({ state, navigation }: Pick<BottomTabBarProps, 'state' | 'navigation'>) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const pending = state.routes.filter((r, i) => i !== state.index && !state.preloadedRouteKeys.includes(r.key));
    const timers = pending.map((r, i) => setTimeout(() => navigation.preload(r.name), 1500 + i * 500));
    return () => timers.forEach(clearTimeout);
    // Once per mount of the tab navigator.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

// One footer slot: a soft pill grows in behind the active icon (Material 3
// style) and the label turns bold primary. Runs on the native driver.
function FooterItem({ tab, focused, onPress }: { tab: TabDef; focused: boolean; onPress: () => void }) {
  const theme = useTheme();
  const anim = useRef(new Animated.Value(focused ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(anim, { toValue: focused ? 1 : 0, useNativeDriver: true, speed: 22, bounciness: 6 }).start();
  }, [anim, focused]);
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={tab.label}
      onPress={onPress}
      android_ripple={{ color: theme.colors.primaryLight, borderless: true, radius: 36 }}
      style={styles.item}
    >
      <View style={styles.iconSlot}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            styles.pill,
            { backgroundColor: theme.colors.primaryLight, opacity: anim, transform: [{ scaleX: anim.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] },
          ]}
        />
        <tab.Icon size={21} color={focused ? theme.colors.primary : theme.colors.textMuted} strokeWidth={focused ? 2.3 : 1.8} />
      </View>
      <AppText
        style={focused ? styles.labelActive : styles.label}
        color={focused ? theme.colors.primary : theme.colors.textMuted}
        numberOfLines={1}
      >
        {tab.label}
      </AppText>
    </Pressable>
  );
}

function Footer({ state, navigation, descriptors }: BottomTabBarProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  usePreloadTabs({ state, navigation });
  const focusedOptions = descriptors[state.routes[state.index].key].options;
  if ((focusedOptions.tabBarStyle as { display?: string } | undefined)?.display === 'none') return null;
  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.border,
          // Some Android phones report a 0 inset with 3-button navigation.
          paddingBottom: insets.bottom > 0 ? insets.bottom : 8,
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const tab = TABS.find(t => t.name === route.name)!;
        const focused = state.index === index;
        return (
          <FooterItem
            key={route.key}
            tab={tab}
            focused={focused}
            onPress={() => {
              const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (event.defaultPrevented) return;
              // Tapping the current section returns to its first screen.
              if (focused) navigation.navigate(route.name, { screen: tab.roots[0] } as never);
              else navigation.navigate(route.name);
            }}
          />
        );
      })}
    </View>
  );
}

// The common footer for Home · Sales · Attendance · Leave · Workspace. Each
// person sees only the sections their permissions allow.
export function MainTabsNavigator() {
  const theme = useTheme();
  const role = useAppSelector(st => st.auth.user?.role);
  const permissions = useQuery({ queryKey: ['auth', 'my-permissions'], queryFn: () => hrmsApi.myPermissions().then(r => r.data), staleTime: 300000 });
  // Wait for permissions before building the tabs: building a provisional set
  // and swapping it later remounted every screen right after login.
  if (permissions.isPending) {
    return (
      <View style={[styles.loading, { backgroundColor: theme.colors.background }]}>
        <SkeletonList count={5} trailing={false} style={styles.skeleton} />
      </View>
    );
  }
  const allowed = permissions.data;
  // If permissions couldn't load, fall back to Home (plus Sales for sales roles).
  const tabs = TABS.filter(t =>
    allowed ? allowed.includes(t.requires) : t.name === 'HomeStack' || (t.name === 'SalesStack' && isSalesRole(role)),
  );
  const visible = tabs.length ? tabs : TABS.slice(0, 1);
  return (
    <Tab.Navigator
      key={visible.map(t => t.name).join('|')}
      initialRouteName={visible.some(t => t.name === 'HomeStack') ? 'HomeStack' : visible[0].name}
      tabBar={props => <Footer {...props} />}
      // Hidden sections stop re-rendering (e.g. Home's ticking clock) and
      // catch up when shown again.
      screenOptions={{ headerShown: false, freezeOnBlur: true, animation: 'none' }}
    >
      {visible.map(tab => (
        <Tab.Screen
          key={tab.name}
          name={tab.name}
          component={tab.component}
          options={({ route }) => ({ tabBarStyle: isRootScreen(route, tab) ? undefined : { display: 'none' } })}
        />
      ))}
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1 },
  skeleton: { padding: 16, paddingTop: 72 },
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8, paddingHorizontal: 4 },
  item: { flex: 1, alignItems: 'center', gap: 4 },
  iconSlot: { width: 58, height: 30, alignItems: 'center', justifyContent: 'center' },
  pill: { borderRadius: 15 },
  label: { fontSize: 11, fontFamily: 'Inter-Medium', lineHeight: 14 },
  labelActive: { fontSize: 11, fontFamily: 'Inter-SemiBold', lineHeight: 14 },
});
