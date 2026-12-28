import React, { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNetInfo } from '@react-native-community/netinfo';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight, Clock3, History, FileText, Inbox, WifiOff } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import { ATTENDANCE_KEYS, attendanceApi, minute12 } from '@/services/api/attendance.api';
import { hrmsApi } from '@/services/api/hrms.api';
import { DayLogCard } from '@/features/attendance/components/DayLogCard';
import { DrawerMenuButton } from '@/features/attendance/components/DrawerMenuButton';
import { AttendanceStackParamList } from '@/features/attendance/navigation/types';
import { SkeletonBox, SkeletonFields } from '@/components/feedback';

type Nav = NativeStackNavigationProp<AttendanceStackParamList>;

function useNow(ms: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

// Simple, Keka-style: Clock card → today's log → links → Raise Request.
export function AttendanceHomeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const queryClient = useQueryClient();
  const net = useNetInfo();
  const now = useNow(1000);
  const today = useQuery({ queryKey: ATTENDANCE_KEYS.today, queryFn: () => attendanceApi.today().then(r => r.data), refetchInterval: 60000 });
  const permissions = useQuery({ queryKey: ['auth', 'my-permissions'], queryFn: () => hrmsApi.myPermissions().then(r => r.data), staleTime: 300000 });
  const canApprove = !!permissions.data?.some(p => p === 'hr.attendance.team' || p === 'hr.attendance.manage');
  const data = today.data;

  const links = [
    { label: 'Attendance logs', sub: 'Last 30 days', Icon: History, onPress: () => navigation.navigate('AttendanceLogs') },
    { label: 'My requests', sub: 'Attendance corrections', Icon: FileText, onPress: () => navigation.navigate('MyRegularizations') },
    ...(canApprove ? [{ label: 'Approvals', sub: "Your team's requests", Icon: Inbox, onPress: () => navigation.navigate('ApprovalsInbox') }] : []),
  ];

  return (
    <Screen edges={['left', 'right']}>
      <View style={[styles.header, { paddingTop: insets.top + 8, backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border }]}>
        <DrawerMenuButton />
        <AppText style={styles.headerTitle} color={theme.colors.text}>Attendance</AppText>
      </View>
      {net.isConnected === false ? (
        <View style={[styles.offline, { backgroundColor: theme.colors.errorLight }]}>
          <WifiOff size={14} color={theme.colors.error} />
          <AppText style={styles.small} color={theme.colors.error}>You're offline — clocking in needs internet</AppText>
        </View>
      ) : null}

      <ScrollView showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: 96 }]}
        refreshControl={
          <RefreshControl
            refreshing={today.isRefetching}
            onRefresh={() => queryClient.invalidateQueries({ queryKey: ATTENDANCE_KEYS.root })}
            tintColor={theme.colors.primary}
          />
        }
      >
        {/* Clocking in / out lives on Home only. */}
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => navigation.getParent()?.navigate('HomeStack', { screen: 'HrHome' })}
          style={[styles.clockLink, { backgroundColor: theme.colors.primaryLight, borderColor: `${theme.colors.primary}33` }]}
        >
          <Clock3 size={18} color={theme.colors.primary} />
          <AppText style={styles.clockLinkText} color={theme.colors.primary}>
            {data?.nextAction === 'OUT' ? 'Clocked in — clock out from Home' : 'Clock in or out from Home'}
          </AppText>
          <ChevronRight size={18} color={theme.colors.primary} />
        </TouchableOpacity>

        {today.isLoading ? (
          <>
            <SkeletonBox width="55%" height={14} borderRadius={6} style={styles.loader} />
            <SkeletonFields rows={3} />
          </>
        ) : data ? (
          <>
            <AppText style={styles.section} color={theme.colors.text}>
              {new Date(data.serverTime).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })}
            </AppText>
            <DayLogCard
              shiftLine={data.shift ? `${minute12(data.shift.startMinute)} - ${minute12(data.shift.endMinute)} • (${data.shift.name})` : 'No shift'}
              day={data.day}
              punches={data.punches}
              openSince={data.openSince}
              now={now}
              onSelfie={p =>
                navigation.navigate('SelfieViewer', {
                  punch: { ...p, officeName: p.nearestGeofence?.name ?? null },
                })
              }
            />
          </>
        ) : null}

        <View style={[styles.links, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          {links.map((l, i) => (
            <TouchableOpacity
              key={l.label}
              onPress={l.onPress}
              style={[styles.linkRow, i < links.length - 1 && { borderBottomColor: theme.colors.border, borderBottomWidth: StyleSheet.hairlineWidth }]}
            >
              <l.Icon size={18} color={theme.colors.textSecondary} />
              <View style={styles.flex1}>
                <AppText style={styles.linkLabel} color={theme.colors.text}>{l.label}</AppText>
                <AppText style={styles.small} color={theme.colors.textMuted}>{l.sub}</AppText>
              </View>
              <ChevronRight size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: 12, backgroundColor: theme.colors.surface, borderTopColor: theme.colors.border }]}>
        <TouchableOpacity onPress={() => navigation.navigate('RegularizationForm')} style={[styles.raise, { backgroundColor: theme.colors.primary }]} accessibilityRole="button">
          <AppText style={styles.raiseText} color="#FFF">Raise Request</AppText>
        </TouchableOpacity>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, gap: 6 },
  headerTitle: { fontSize: 18, fontFamily: 'Inter-Bold' },
  offline: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 8 },
  small: { fontSize: 12, fontFamily: 'Inter-Regular' },
  scroll: { padding: 14, gap: 14 },
  loader: { marginTop: 24 },
  clockLink: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 },
  clockLinkText: { flex: 1, fontSize: 14, fontFamily: 'Inter-SemiBold' },
  section: { fontSize: 16, fontFamily: 'Inter-Bold', marginTop: 4 },
  links: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  linkLabel: { fontSize: 14, fontFamily: 'Inter-SemiBold' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  raise: { height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  raiseText: { fontSize: 16, fontFamily: 'Inter-SemiBold' },
});
