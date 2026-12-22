import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { AppText } from '@/components/common/AppText';
import { Person, TodayStatus, titleOf } from '@/services/api/people.api';
import { formatClock } from '@/services/api/attendance.api';

const PALETTE = ['#6366F1', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#14B8A6'];
const colorFor = (seed: string) => PALETTE[[...seed].reduce((s, c) => s + c.charCodeAt(0), 0) % PALETTE.length];
export const initials = (name: string) => name.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

// Initials in a colour picked from the name, so the same person always looks the same.
export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  const c = colorFor(name);
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: `${c}22`, borderColor: `${c}55` }]}>
      <AppText style={{ fontSize: Math.round(size * 0.36), fontFamily: 'Inter-SemiBold' }} color={c}>{initials(name)}</AppText>
    </View>
  );
}

// Today's attendance as a small coloured tag.
export function StatusTag({ today }: { today: TodayStatus }) {
  const theme = useTheme();
  const tag = today.onLeave
    ? { label: 'On leave', fg: theme.colors.primary, bg: theme.colors.primaryLight }
    : today.remote
      ? { label: today.inAt ? `Remote · ${formatClock(today.inAt)}` : 'Remote', fg: '#0EA5E9', bg: '#0EA5E91A' }
      : today.late
        ? { label: `Late · ${formatClock(today.inAt)}`, fg: theme.colors.warning, bg: theme.colors.warningLight }
        : today.onTime
          ? { label: `On time · ${formatClock(today.inAt)}`, fg: theme.colors.success, bg: theme.colors.successLight }
          : { label: 'Not in yet', fg: theme.colors.textMuted, bg: theme.colors.surfaceAlt };
  return (
    <View style={[styles.tag, { backgroundColor: tag.bg }]}>
      <AppText style={styles.tagText} color={tag.fg}>{tag.label}</AppText>
    </View>
  );
}

export function PersonRow({ person, right, onPress, divider = true }: { person: Person; right?: React.ReactNode; onPress?: () => void; divider?: boolean }) {
  const theme = useTheme();
  return (
    <TouchableOpacity activeOpacity={0.7} disabled={!onPress} onPress={onPress} style={styles.row}>
      <Avatar name={person.name} />
      <View style={[styles.rowBody, divider && { borderBottomColor: theme.colors.border, borderBottomWidth: StyleSheet.hairlineWidth }]}>
        <View style={styles.flex1}>
          <AppText style={styles.name} color={theme.colors.text} numberOfLines={1}>{person.name}</AppText>
          <AppText style={styles.sub} color={theme.colors.textMuted} numberOfLines={1}>
            {titleOf(person)}
            {person.department ? ` · ${person.department.name}` : ''}
          </AppText>
        </View>
        {right ?? (onPress ? <ChevronRight size={16} color={theme.colors.textMuted} /> : null)}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  avatar: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  tag: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  tagText: { fontSize: 10, fontFamily: 'Inter-SemiBold' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14 },
  rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 11, paddingRight: 14 },
  name: { fontSize: 14, fontFamily: 'Inter-SemiBold' },
  sub: { fontSize: 12, fontFamily: 'Inter-Regular', marginTop: 1 },
});
