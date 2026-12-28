import React, { useEffect } from 'react';
import { Linking, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { Building2, Mail, MapPin, UserRound } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import { PEOPLE_KEYS, peopleApi, titleOf } from '@/services/api/people.api';
import { StackHeader } from '@/features/attendance/components/StackHeader';
import { Avatar } from '@/features/home/components/PeopleBits';
import { rememberPerson } from '@/features/home/recentPeople';
import { HomeStackParamList } from '@/features/home/navigation/types';
import { SkeletonDetail } from '@/components/feedback';

// A colleague's work profile (no personal data).
export function PersonScreen() {
  const theme = useTheme();
  const { params } = useRoute<RouteProp<HomeStackParamList, 'Person'>>();
  const person = useQuery({ queryKey: PEOPLE_KEYS.person(params.userId), queryFn: () => peopleApi.person(params.userId).then(r => r.data) });
  const p = person.data;
  useEffect(() => {
    if (p) void rememberPerson({ userId: p.userId, name: p.name });
  }, [p]);

  const rows = p
    ? [
        { Icon: Mail, label: 'Work email', value: p.email, onPress: () => Linking.openURL(`mailto:${p.email}`) },
        { Icon: Building2, label: 'Department', value: p.department?.name ?? '—' },
        { Icon: MapPin, label: 'Branch', value: [p.region.name, p.workLocation].filter(Boolean).join(' · ') },
        { Icon: UserRound, label: 'Reports to', value: p.manager?.name ?? '—' },
      ]
    : [];

  return (
    <Screen edges={['left', 'right']}>
      <StackHeader title="Profile" />
      {!p ? (
        person.isError ? (
          <View style={styles.center}>
            <AppText color={theme.colors.textMuted}>This colleague isn&apos;t available.</AppText>
          </View>
        ) : (
          <SkeletonDetail sections={2} />
        )
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
          <View style={styles.hero}>
            <Avatar name={p.name} size={84} />
            <AppText style={styles.name} color={theme.colors.text}>{p.name}</AppText>
            <AppText style={styles.title} color={theme.colors.textSecondary}>{titleOf(p)}</AppText>
          </View>
          <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            {rows.map((r, i) => (
              <TouchableOpacity
                key={r.label}
                disabled={!r.onPress}
                onPress={r.onPress}
                style={[styles.row, i < rows.length - 1 && { borderBottomColor: theme.colors.border, borderBottomWidth: StyleSheet.hairlineWidth }]}
              >
                <r.Icon size={18} color={theme.colors.textSecondary} />
                <View style={styles.flex1}>
                  <AppText style={styles.label} color={theme.colors.textMuted}>{r.label}</AppText>
                  <AppText style={styles.value} color={r.onPress ? theme.colors.primary : theme.colors.text}>{r.value}</AppText>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 16, gap: 16 },
  hero: { alignItems: 'center', gap: 6, paddingVertical: 10 },
  name: { fontSize: 20, fontFamily: 'Inter-Bold', marginTop: 6 },
  title: { fontSize: 14, fontFamily: 'Inter-Regular' },
  card: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  label: { fontSize: 11, fontFamily: 'Inter-Medium' },
  value: { fontSize: 14, fontFamily: 'Inter-SemiBold', marginTop: 1 },
});
