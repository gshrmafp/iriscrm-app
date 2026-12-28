import React from 'react';
import { FlatList, RefreshControl, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import {
  ATTENDANCE_KEYS,
  AttendanceDay,
  AttendancePunch,
  addDaysIso,
  attendanceApi,
  dayBadge,
  formatClock,
  formatDuration,
  minute12,
  todayIso,
} from '@/services/api/attendance.api';
import { StackHeader } from '@/features/attendance/components/StackHeader';
import { badgeColors } from '@/features/attendance/components/ClockCard';
import { AttendanceStackParamList } from '@/features/attendance/navigation/types';
import { SkeletonList } from '@/components/feedback';

type Nav = NativeStackNavigationProp<AttendanceStackParamList>;
const DAYS = 30;

export const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const shortDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' });

// "09:30 AM - 06:30 PM • (General)" from a day's shift snapshot, falling back to today's shift.
export function shiftLineFor(day: AttendanceDay | null | undefined, fallback?: { name: string; startMinute: number; endMinute: number } | null) {
  if (day?.shiftStartAt && day.shiftEndAt) {
    return `${formatClock(day.shiftStartAt)} - ${formatClock(day.shiftEndAt)} • (${day.shift?.name ?? 'Shift'})`;
  }
  return fallback ? `${minute12(fallback.startMinute)} - ${minute12(fallback.endMinute)} • (${fallback.name})` : 'No shift';
}

export function AttendanceLogsScreen() {
  const theme = useTheme();
  const navigation = useNavigation<Nav>();
  const to = todayIso();
  const from = addDaysIso(to, -(DAYS - 1));
  const months = [...new Set([from.slice(0, 7), to.slice(0, 7)])];

  const today = useQuery({ queryKey: ATTENDANCE_KEYS.today, queryFn: () => attendanceApi.today().then(r => r.data) });
  const m0 = useQuery({ queryKey: ATTENDANCE_KEYS.month(months[0]), queryFn: () => attendanceApi.month(months[0]).then(r => r.data) });
  const m1 = useQuery({
    queryKey: ATTENDANCE_KEYS.month(months[1] ?? months[0]),
    queryFn: () => attendanceApi.month(months[1] ?? months[0]).then(r => r.data),
    enabled: months.length > 1,
  });
  const punches = useQuery({ queryKey: ATTENDANCE_KEYS.punches(from, to), queryFn: () => attendanceApi.myPunches(from, to).then(r => r.data) });

  const dayMap = new Map<string, AttendanceDay>();
  for (const d of [...(m0.data?.days ?? []), ...(months.length > 1 ? m1.data?.days ?? [] : [])]) dayMap.set(d.workDate.slice(0, 10), d);
  const punchMap = new Map<string, AttendancePunch[]>();
  for (const p of punches.data ?? []) {
    const k = p.workDate.slice(0, 10);
    punchMap.set(k, [...(punchMap.get(k) ?? []), p]);
  }
  const dates = Array.from({ length: DAYS }, (_, i) => addDaysIso(to, -i));
  const shift = today.data?.shift ?? null;
  const loading = m0.isLoading || punches.isLoading;

  return (
    <Screen edges={['left', 'right']}>
      <StackHeader title="Attendance logs" />
      {loading ? (
        <SkeletonList count={7} avatar="square" style={styles.list} />
      ) : (
        <FlatList showsVerticalScrollIndicator={false}
          data={dates}
          keyExtractor={d => d}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={punches.isRefetching} onRefresh={() => { punches.refetch(); m0.refetch(); m1.refetch(); }} tintColor={theme.colors.primary} />}
          ListHeaderComponent={
            <View style={styles.rangeHead}>
              <AppText style={styles.rangeTitle} color={theme.colors.text}>Last 30 Days</AppText>
              <AppText style={styles.small} color={theme.colors.textMuted}>({shortDate(from)} - {shortDate(to)})</AppText>
            </View>
          }
          renderItem={({ item: date }) => {
            const day = dayMap.get(date) ?? null;
            const list = punchMap.get(date) ?? [];
            const remote = list.some(p => p.bypassAnywhere);
            const offDay = !day && !!shift && shift.weeklyOffs.includes(new Date(`${date}T00:00:00Z`).getUTCDay());
            const badge = dayBadge(day);
            const bc = badge ? badgeColors(badge.tone, theme) : null;
            const isToday = date === to;
            const open = isToday && today.data?.nextAction === 'OUT';
            const missing = !!day?.firstInAt && !day.lastOutAt && !open;
            const gross = day?.firstInAt && day.lastOutAt ? (new Date(day.lastOutAt).getTime() - new Date(day.firstInAt).getTime()) / 60000 : 0;
            return (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => navigation.navigate('AttendanceDay', { date })}
                style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: isToday ? theme.colors.primary : theme.colors.border }, isToday && styles.todayCard]}
              >
                <View style={[styles.cardHead, { borderBottomColor: theme.colors.border }]}>
                  <AppText style={styles.date} color={theme.colors.text}>{longDate(date)}</AppText>
                  {remote ? <AppText style={styles.small} color={theme.colors.textMuted}>Remote Clock in</AppText> : null}
                  {day?.status === 'MISSED_PUNCH' && bc ? (
                    <View style={[styles.badge, styles.headBadge, { backgroundColor: bc.bg }]}>
                      <AppText style={styles.badgeText} color={bc.fg}>SWIPE(S) MISSING</AppText>
                    </View>
                  ) : null}
                </View>
                <View style={styles.cardBody}>
                  <View style={styles.rowBetween}>
                    <AppText style={styles.shift} color={theme.colors.text} numberOfLines={1}>{shiftLineFor(day, shift)}</AppText>
                    {badge && bc && day?.status !== 'MISSED_PUNCH' ? (
                      <View style={[styles.badge, { backgroundColor: bc.bg }]}>
                        <AppText style={styles.badgeText} color={bc.fg}>{badge.label}</AppText>
                      </View>
                    ) : null}
                  </View>
                  {day?.firstInAt ? (
                    <>
                      <View style={[styles.rowBetween, styles.times]}>
                        <View style={styles.timeRow}>
                          <ArrowDownLeft size={16} color={theme.colors.success} />
                          <AppText style={styles.time} color={theme.colors.text}>{formatClock(day.firstInAt)}</AppText>
                        </View>
                        <View style={styles.timeRow}>
                          <ArrowUpRight size={16} color={theme.colors.error} />
                          <AppText style={styles.time} color={missing ? theme.colors.error : theme.colors.text}>
                            {missing ? 'MISSING' : open ? '—' : formatClock(day.lastOutAt)}
                          </AppText>
                        </View>
                      </View>
                      <View style={styles.rowBetween}>
                        <AppText style={styles.small} color={theme.colors.textMuted}>Effective hours: {formatDuration(day.workedMinutes)}</AppText>
                        <AppText style={styles.small} color={theme.colors.textMuted}>Gross hours: {formatDuration(gross)}</AppText>
                      </View>
                    </>
                  ) : (
                    <AppText style={styles.none} color={offDay || day?.status === 'WEEKLY_OFF' ? theme.colors.textMuted : theme.colors.error}>
                      {offDay || day?.status === 'WEEKLY_OFF' ? 'Weekly off' : isToday ? 'Not clocked in yet' : 'No entries logged'}
                    </AppText>
                  )}
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 14, gap: 12, paddingBottom: 40 },
  rangeHead: { marginBottom: 2 },
  rangeTitle: { fontSize: 22, fontFamily: 'Inter-Bold' },
  small: { fontSize: 12, fontFamily: 'Inter-Regular' },
  card: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  todayCard: { borderLeftWidth: 4 },
  cardHead: { paddingHorizontal: 14, paddingVertical: 10, gap: 2, borderBottomWidth: StyleSheet.hairlineWidth },
  date: { fontSize: 14, fontFamily: 'Inter-SemiBold' },
  headBadge: { alignSelf: 'flex-start', marginTop: 6 },
  cardBody: { paddingHorizontal: 14, paddingVertical: 12, gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  shift: { flex: 1, fontSize: 14, fontFamily: 'Inter-SemiBold' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontSize: 10, fontFamily: 'Inter-Bold', letterSpacing: 0.4 },
  times: { marginTop: 2 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  time: { fontSize: 16, fontFamily: 'Inter-SemiBold' },
  none: { fontSize: 13, fontFamily: 'Inter-Medium' },
});
