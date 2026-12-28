import React, { useState } from 'react';
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import { LEAVE_KEYS, dateOf, isoOf, leaveApi } from '@/services/api/leave.api';
import { StackHeader } from '@/features/attendance/components/StackHeader';
import { SkeletonList } from '@/components/feedback';

export function HolidaysScreen() {
  const theme = useTheme();
  const [year, setYear] = useState(new Date().getFullYear());
  const holidays = useQuery({ queryKey: LEAVE_KEYS.holidays(year), queryFn: () => leaveApi.holidays(year).then(r => r.data) });
  const today = isoOf(new Date());
  return (
    <Screen edges={['left', 'right']}>
      <StackHeader
        title="Holidays"
        right={
          <View style={styles.yearNav}>
            <TouchableOpacity onPress={() => setYear(y => y - 1)} accessibilityLabel="Previous year"><ChevronLeft size={20} color={theme.colors.text} /></TouchableOpacity>
            <AppText style={styles.year} color={theme.colors.text}>{year}</AppText>
            <TouchableOpacity onPress={() => setYear(y => y + 1)} accessibilityLabel="Next year"><ChevronRight size={20} color={theme.colors.text} /></TouchableOpacity>
          </View>
        }
      />
      {holidays.isLoading ? (
        <SkeletonList count={8} avatar="square" trailing={false} gap={6} style={styles.list} />
      ) : (
        <FlatList showsVerticalScrollIndicator={false}
          data={holidays.data ?? []}
          keyExtractor={h => h.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<AppText style={styles.empty} color={theme.colors.textMuted}>No holidays added for {year}.</AppText>}
          renderItem={({ item: h }) => {
            const d = dateOf(h.date);
            const past = h.date.slice(0, 10) < today;
            return (
              <View style={[styles.row, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, opacity: past ? 0.55 : 1 }]}>
                <View style={[styles.tile, { borderColor: theme.colors.border }]}>
                  <AppText style={styles.month} color="#7C3AED">{d.toLocaleDateString('en-IN', { month: 'short' }).toUpperCase()}</AppText>
                  <AppText style={styles.day} color={theme.colors.text}>{d.getDate()}</AppText>
                </View>
                <View style={styles.flex1}>
                  <AppText style={styles.name} color={theme.colors.text}>{h.name}</AppText>
                  <AppText style={styles.small} color={theme.colors.textMuted}>
                    {d.toLocaleDateString('en-IN', { weekday: 'long' })} · {h.region?.name ?? 'All branches'}
                  </AppText>
                </View>
              </View>
            );
          }}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  yearNav: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  year: { fontSize: 14, fontFamily: 'Inter-SemiBold' },
  list: { padding: 14, gap: 6, paddingBottom: 40 },
  empty: { textAlign: 'center', marginTop: 40, fontSize: 14, fontFamily: 'Inter-Regular' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  tile: { width: 42, borderWidth: 1, borderRadius: 8, alignItems: 'center', paddingVertical: 3 },
  month: { fontSize: 10, fontFamily: 'Inter-Bold' },
  day: { fontSize: 16, fontFamily: 'Inter-Bold' },
  name: { fontSize: 14, fontFamily: 'Inter-SemiBold' },
  small: { fontSize: 12, fontFamily: 'Inter-Regular' },
});
