import React from 'react';
import { Image, Linking, StyleSheet, TouchableOpacity, View } from 'react-native';
import { ArrowDownLeft, ArrowUpRight, MapPin, ImageOff } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { AppText } from '@/components/common/AppText';
import { AttendanceDay, AttendancePunch, dayBadge, formatClock, formatDuration, formatDurationLive, shortAddress } from '@/services/api/attendance.api';
import { useSelfieSource } from '@/features/attendance/hooks/useAuthImage';
import { badgeColors } from './ClockCard';

function SelfieThumb({ punch, onOpen }: { punch: AttendancePunch; onOpen: () => void }) {
  const theme = useTheme();
  const source = useSelfieSource(punch.hasSelfie ? punch.id : null);
  return (
    <TouchableOpacity onPress={onOpen} disabled={!source} style={[styles.thumb, { backgroundColor: theme.colors.surfaceAlt }]} accessibilityLabel="View selfie">
      {source ? <Image source={source} style={styles.thumbImg} /> : <ImageOff size={14} color={theme.colors.textMuted} />}
    </TouchableOpacity>
  );
}

export function openInMaps(lat?: number | null, lng?: number | null) {
  if (lat == null || lng == null) return;
  Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`);
}

// Keka "Attendance - Today" block: shift + status, clock in/out, effective /
// gross hours, and the time logs (selfie + map pin per punch).
export function DayLogCard({
  shiftLine,
  day,
  punches,
  openSince,
  now = Date.now(),
  onSelfie,
}: {
  shiftLine: string;
  day: AttendanceDay | null;
  punches: AttendancePunch[];
  openSince?: string | null;
  now?: number;
  onSelfie: (punch: AttendancePunch) => void;
}) {
  const theme = useTheme();
  const badge = dayBadge(day);
  const bc = badge ? badgeColors(badge.tone, theme) : null;
  const firstIn = day?.firstInAt ?? openSince ?? null;
  const isOpen = !!openSince;
  const lastOut = isOpen ? null : day?.lastOutAt ?? null;
  const effective = (day?.workedMinutes ?? 0) + (isOpen && openSince ? (now - new Date(openSince).getTime()) / 60000 : 0);
  const grossEnd = isOpen ? now : lastOut ? new Date(lastOut).getTime() : null;
  const gross = firstIn && grossEnd ? (grossEnd - new Date(firstIn).getTime()) / 60000 : 0;
  const missing = !!firstIn && !lastOut && !isOpen;

  return (
    <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <View style={styles.section}>
        <View style={styles.rowBetween}>
          <AppText style={styles.shift} color={theme.colors.text} numberOfLines={1}>{shiftLine}</AppText>
          {badge && bc ? (
            <View style={[styles.badge, { backgroundColor: bc.bg }]}>
              <AppText style={styles.badgeText} color={bc.fg}>{badge.label}</AppText>
            </View>
          ) : null}
        </View>
        <View style={[styles.rowBetween, styles.mt]}>
          <AppText style={styles.label} color={theme.colors.textMuted}>Clock In</AppText>
          <AppText style={styles.label} color={theme.colors.textMuted}>Clock Out</AppText>
        </View>
        <View style={styles.rowBetween}>
          <View style={styles.timeRow}>
            <ArrowDownLeft size={16} color={theme.colors.success} />
            <AppText style={styles.time} color={theme.colors.text}>{formatClock(firstIn)}</AppText>
          </View>
          <View style={styles.timeRow}>
            <ArrowUpRight size={16} color={theme.colors.error} />
            <AppText style={styles.time} color={missing ? theme.colors.error : theme.colors.text}>
              {missing ? 'MISSING' : isOpen ? '—' : formatClock(lastOut)}
            </AppText>
          </View>
        </View>
      </View>
      <View style={[styles.hoursRow, { borderTopColor: theme.colors.border, borderBottomColor: theme.colors.border }]}>
        <AppText style={styles.small} color={theme.colors.textMuted}>
          Effective hours <AppText style={styles.smallBold} color={theme.colors.text}>{isOpen ? formatDurationLive(effective) : formatDuration(effective)}</AppText>
        </AppText>
        <AppText style={styles.small} color={theme.colors.textMuted}>
          Gross hours <AppText style={styles.smallBold} color={theme.colors.text}>{isOpen ? formatDurationLive(gross) : formatDuration(gross)}</AppText>
        </AppText>
      </View>
      <View style={styles.section}>
        <AppText style={styles.logsTitle} color={theme.colors.text}>Time Logs</AppText>
        {punches.length === 0 ? (
          <AppText style={styles.small} color={theme.colors.error}>No entries logged</AppText>
        ) : (
          <View style={[styles.logs, { backgroundColor: theme.colors.surfaceAlt }]}>
            {punches.map(p => (
              <View key={p.id} style={styles.logRow}>
                {p.type === 'IN' ? <ArrowDownLeft size={18} color={theme.colors.success} /> : <ArrowUpRight size={18} color={theme.colors.error} />}
                <View style={styles.flex1}>
                  <AppText style={styles.logTime} color={theme.colors.text}>{formatClock(p.punchedAt, true)}</AppText>
                  <AppText style={styles.small} color={theme.colors.textMuted} numberOfLines={1}>
                    {p.source === 'SYSTEM' ? 'Closed automatically' : shortAddress(p.address) ?? p.nearestGeofence?.name ?? '—'}
                  </AppText>
                </View>
                {p.source !== 'SYSTEM' ? <SelfieThumb punch={p} onOpen={() => onSelfie(p)} /> : null}
                {p.latitude != null ? (
                  <TouchableOpacity onPress={() => openInMaps(p.latitude, p.longitude)} style={styles.pin} accessibilityLabel="Open location in maps">
                    <MapPin size={22} color={theme.colors.primary} />
                  </TouchableOpacity>
                ) : null}
              </View>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  card: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  section: { padding: 14, gap: 4 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  mt: { marginTop: 10 },
  shift: { flex: 1, fontSize: 14, fontFamily: 'Inter-SemiBold' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontSize: 10, fontFamily: 'Inter-Bold', letterSpacing: 0.4 },
  label: { fontSize: 12, fontFamily: 'Inter-Regular' },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  time: { fontSize: 17, fontFamily: 'Inter-SemiBold' },
  hoursRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
  small: { fontSize: 12, fontFamily: 'Inter-Regular' },
  smallBold: { fontSize: 12, fontFamily: 'Inter-SemiBold' },
  logsTitle: { fontSize: 14, fontFamily: 'Inter-SemiBold', marginBottom: 6 },
  logs: { borderRadius: 10, paddingVertical: 4 },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingVertical: 8 },
  logTime: { fontSize: 15, fontFamily: 'Inter-SemiBold' },
  thumb: { width: 30, height: 38, borderRadius: 6, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  thumbImg: { width: '100%', height: '100%' },
  pin: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
});
