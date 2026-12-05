import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import { ATTENDANCE_KEYS, attendanceApi, todayIso } from '@/services/api/attendance.api';
import { StackHeader } from '@/features/attendance/components/StackHeader';
import { DayLogCard } from '@/features/attendance/components/DayLogCard';
import { AttendanceStackParamList } from '@/features/attendance/navigation/types';
import { longDate, shiftLineFor } from './AttendanceLogsScreen';

type Nav = NativeStackNavigationProp<AttendanceStackParamList>;

export function AttendanceDayScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<RouteProp<AttendanceStackParamList, 'AttendanceDay'>>();
  const date = params.date;
  const today = useQuery({ queryKey: ATTENDANCE_KEYS.today, queryFn: () => attendanceApi.today().then(r => r.data) });
  const month = useQuery({ queryKey: ATTENDANCE_KEYS.month(date.slice(0, 7)), queryFn: () => attendanceApi.month(date.slice(0, 7)).then(r => r.data) });
  const punches = useQuery({ queryKey: ATTENDANCE_KEYS.punches(date, date), queryFn: () => attendanceApi.myPunches(date, date).then(r => r.data) });
  const day = month.data?.days.find(d => d.workDate.slice(0, 10) === date) ?? null;
  const isToday = date === todayIso();
  const openSince = isToday && today.data?.nextAction === 'OUT' ? today.data.openSince : null;

  return (
    <Screen edges={['left', 'right']}>
      <StackHeader title={isToday ? 'Attendance - Today' : 'Attendance'} />
      {month.isLoading || punches.isLoading ? (
        <View style={styles.center}><ActivityIndicator color={theme.colors.primary} /></View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 96 }]}>
          <AppText style={styles.date} color={theme.colors.text}>{longDate(date)}</AppText>
          <DayLogCard
            shiftLine={shiftLineFor(day, today.data?.shift)}
            day={day}
            punches={punches.data ?? []}
            openSince={openSince}
            onSelfie={p => navigation.navigate('SelfieViewer', { punch: { ...p, officeName: p.nearestGeofence?.name ?? null } })}
          />
        </ScrollView>
      )}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12, backgroundColor: theme.colors.surface, borderTopColor: theme.colors.border }]}>
        <TouchableOpacity onPress={() => navigation.navigate('RegularizationForm', { date })} style={[styles.raise, { backgroundColor: theme.colors.primary }]}>
          <AppText style={styles.raiseText} color="#FFF">Raise Request</AppText>
        </TouchableOpacity>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 14, gap: 12 },
  date: { fontSize: 20, fontFamily: 'Inter-Bold' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  raise: { height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  raiseText: { fontSize: 16, fontFamily: 'Inter-SemiBold' },
});
