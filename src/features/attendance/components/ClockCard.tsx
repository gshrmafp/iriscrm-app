import React, { useEffect, useMemo, useState } from 'react';
import { shouldRetry } from '@/services/api/client';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, IdCard, LogIn, LogOut, MapPin, Palmtree } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { AppText } from '@/components/common/AppText';
import {
  ATTENDANCE_KEYS,
  attendanceApi,
  dayBadge,
  formatDistance,
  formatClock,
  formatDuration,
  formatDurationLive,
  minute12,
  nearestFence,
  shortAddress,
} from '@/services/api/attendance.api';
import { useLiveLocation } from '@/features/attendance/hooks/useLiveLocation';
import { usePunchAction } from '@/features/attendance/hooks/usePunchAction';
import { SkeletonBox } from '@/components/feedback';

function useNow(ms: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

export function badgeColors(tone: 'success' | 'warning' | 'error' | 'muted' | 'info', theme: ReturnType<typeof useTheme>) {
  return {
    success: { bg: theme.colors.successLight, fg: theme.colors.success },
    warning: { bg: theme.colors.warningLight, fg: theme.colors.warning },
    error: { bg: theme.colors.errorLight, fg: theme.colors.error },
    muted: { bg: theme.colors.surfaceAlt, fg: theme.colors.textMuted },
    info: { bg: theme.colors.primaryLight, fg: theme.colors.primary },
  }[tone];
}

// Keka-style card: shift · date · worked / shift hours · where you are ·
// Clock In / Clock Out. `onOpen` makes the card open the attendance details.
export function ClockCard({ onOpen }: { onOpen?: () => void }) {
  const theme = useTheme();
  const now = useNow(1000);
  const today = useQuery({ queryKey: ATTENDANCE_KEYS.today, queryFn: () => attendanceApi.today().then(r => r.data), refetchInterval: 60000 });
  const location = useLiveLocation();
  const data = today.data;
  // Pass the live reading so Clock In / Out can skip a fresh GPS search.
  const { start, locating } = usePunchAction(data, location.fix);
  const [punchAnyway, setPunchAnyway] = useState(false);

  // Detected place — re-looked-up only after moving ~100 m (coords rounded to 3 dp).
  const fix = location.fix;
  const key = fix ? `${fix.latitude.toFixed(3)},${fix.longitude.toFixed(3)}` : null;
  const place = useQuery({
    queryKey: ['geo', 'reverse', key],
    // An empty answer (free geocoder busy) is retried, not cached for good.
    queryFn: async () => {
      const address = (await attendanceApi.reverseGeocode(fix!.latitude, fix!.longitude)).data.address;
      if (!address) throw new Error('No address yet');
      return address;
    },
    enabled: !!key,
    staleTime: Infinity,
    retry: shouldRetry(3), // an empty address retries; a 429 doesn't
    retryDelay: attempt => 2000 * (attempt + 1),
  });
  const match = useMemo(() => (data && fix ? nearestFence(fix, data.fences) : null), [data, fix]);

  if (today.isLoading) {
    return (
      <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <SkeletonBox width="55%" height={11} borderRadius={5} />
        <View style={styles.skelRow}>
          <SkeletonBox width={44} height={44} borderRadius={22} />
          <View style={styles.skelCol}>
            <SkeletonBox width="38%" height={11} borderRadius={5} />
            <SkeletonBox width="48%" height={20} borderRadius={7} />
          </View>
        </View>
        <SkeletonBox width="78%" height={10} borderRadius={5} />
        <SkeletonBox width="100%" height={48} borderRadius={12} />
      </View>
    );
  }
  if (!data) return null;

  const isIn = data.nextAction === 'OUT';
  // A full-day approved leave replaces the Clock In button (unless already punched in).
  const onLeave = !isIn && data.leaveToday?.kind === 'LEAVE' && data.leaveToday.weight >= 1;
  const openMin = isIn && data.openSince ? (now - new Date(data.openSince).getTime()) / 60000 : 0;
  const worked = (data.day?.workedMinutes ?? 0) + openMin;
  const shift = data.shift;
  const shiftLen = shift ? ((shift.endMinute - shift.startMinute + 1440) % 1440 || 1440) : 0;
  const badge = dayBadge(data.day);
  const bc = badge ? badgeColors(badge.tone, theme) : null;
  const dateLabel = new Date(data.serverTime).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', weekday: 'short', timeZone: 'Asia/Kolkata' });

  let where = location.error ? 'Location unavailable — turn on GPS' : fix ? '' : 'Finding your location…';
  let whereColor = theme.colors.textMuted;
  if (fix) {
    const placeName = shortAddress(place.data) ?? `${fix.latitude.toFixed(4)}, ${fix.longitude.toFixed(4)}`;
    where = match ? `${placeName} · ${match.inside ? 'at' : `${formatDistance(match.distanceM, true)} from`} ${match.fence.name}` : placeName;
    whereColor = match?.inside ? theme.colors.success : match ? theme.colors.error : theme.colors.textMuted;
  }

  return (
    <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <TouchableOpacity activeOpacity={onOpen ? 0.7 : 1} disabled={!onOpen} onPress={onOpen}>
        <View style={styles.rowBetween}>
          <AppText style={styles.shift} color={theme.colors.textSecondary} numberOfLines={1}>
            {shift ? `${minute12(shift.startMinute)} - ${minute12(shift.endMinute)} • ${shift.name.toUpperCase()}` : 'No shift assigned'}
          </AppText>
          {badge && bc ? (
            <View style={[styles.badge, { backgroundColor: bc.bg }]}>
              <AppText style={styles.badgeText} color={bc.fg}>{badge.label}</AppText>
            </View>
          ) : null}
        </View>
        <View style={styles.mainRow}>
          <View style={[styles.iconTile, { backgroundColor: theme.colors.success }]}>
            <IdCard size={22} color="#FFF" />
          </View>
          <View style={styles.flex1}>
            <View style={styles.dateRow}>
              <AppText style={styles.date} color={theme.colors.textSecondary}>{dateLabel}</AppText>
              {isIn && data.openSince ? (
                <View style={[styles.livePill, { backgroundColor: theme.colors.successLight }]}>
                  <View style={[styles.liveDot, { backgroundColor: theme.colors.success }]} />
                  <AppText style={styles.liveText} color={theme.colors.success}>In since {formatClock(data.openSince)}</AppText>
                </View>
              ) : null}
            </View>
            <AppText style={styles.hours} color={theme.colors.text}>
              {/* Ticks every second while punched in. */}
              {isIn ? formatDurationLive(worked) : formatDuration(worked)}
              {shiftLen ? <AppText style={styles.hoursOf} color={theme.colors.textMuted}>{` / ${Math.round(shiftLen / 6) / 10}h`}</AppText> : null}
            </AppText>
          </View>
          {onOpen ? <ChevronRight size={20} color={theme.colors.textMuted} /> : null}
        </View>
      </TouchableOpacity>

      <View style={styles.whereRow}>
        <MapPin size={13} color={whereColor} />
        <AppText style={styles.where} color={whereColor} numberOfLines={1}>{where}</AppText>
      </View>

      {onLeave && !punchAnyway ? (
        <View style={[styles.leaveBox, { backgroundColor: `${data.leaveToday!.color}14`, borderColor: `${data.leaveToday!.color}55` }]}>
          <Palmtree size={18} color={data.leaveToday!.color} />
          <View style={styles.flex1}>
            <AppText style={styles.leaveTitle} color={theme.colors.text}>On leave today</AppText>
            <AppText style={styles.where} color={theme.colors.textMuted}>{data.leaveToday!.name} · approved</AppText>
          </View>
          <TouchableOpacity onPress={() => setPunchAnyway(true)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <AppText style={styles.anyway} color={theme.colors.primary}>Punch anyway</AppText>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          onPress={start}
          disabled={locating}
          activeOpacity={0.85}
          style={[styles.button, { backgroundColor: isIn ? theme.colors.error : theme.colors.primary, opacity: locating ? 0.7 : 1 }]}
          accessibilityRole="button"
          accessibilityLabel={isIn ? 'Clock out' : 'Clock in'}
        >
          {locating ? <ActivityIndicator color="#FFF" /> : isIn ? <LogOut size={18} color="#FFF" /> : <LogIn size={18} color="#FFF" />}
          <AppText style={styles.buttonText} color="#FFF">{locating ? 'Getting location…' : isIn ? 'Clock Out' : 'Clock In'}</AppText>
        </TouchableOpacity>
      )}
      {data.holidayToday && !onLeave ? (
        <AppText style={styles.where} color={theme.colors.textMuted}>Today is a holiday: {data.holidayToday.name}</AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 12 },
  skelRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  skelCol: { flex: 1, gap: 7 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  shift: { flex: 1, fontSize: 12, fontFamily: 'Inter-Medium', letterSpacing: 0.2 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontSize: 10, fontFamily: 'Inter-Bold', letterSpacing: 0.4 },
  mainRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  iconTile: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  date: { fontSize: 14, fontFamily: 'Inter-Medium' },
  hours: { fontSize: 18, fontFamily: 'Inter-Bold', marginTop: 1, fontVariant: ['tabular-nums'] },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  livePill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2 },
  liveDot: { width: 6, height: 6, borderRadius: 3 },
  liveText: { fontSize: 11, fontFamily: 'Inter-SemiBold' },
  hoursOf: { fontSize: 14, fontFamily: 'Inter-Medium' },
  whereRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  where: { flex: 1, fontSize: 12, fontFamily: 'Inter-Medium' },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 12 },
  buttonText: { fontSize: 16, fontFamily: 'Inter-SemiBold' },
  leaveBox: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  leaveTitle: { fontSize: 14, fontFamily: 'Inter-SemiBold' },
  anyway: { fontSize: 12, fontFamily: 'Inter-SemiBold' },
});
