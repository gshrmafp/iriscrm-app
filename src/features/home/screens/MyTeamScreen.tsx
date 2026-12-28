import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { NavigationProp, useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Users } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import { PEOPLE_KEYS, Teammate, peopleApi, rangeLabel } from '@/services/api/people.api';
import { StackHeader } from '@/features/attendance/components/StackHeader';
import { Avatar, PersonRow, StatusTag } from '@/features/home/components/PeopleBits';
import { HomeStackParamList } from '@/features/home/navigation/types';
import { SkeletonList } from '@/components/feedback';

type Filter = 'all' | 'late' | 'onTime' | 'remote';
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'late', label: 'Late arrivals' },
  { key: 'onTime', label: 'On time' },
  { key: 'remote', label: 'Remote' },
];

// Keka-style My Team: departments · off this week · teammates by today's attendance.
export function MyTeamScreen() {
  const theme = useTheme();
  const nav = useNavigation<NavigationProp<HomeStackParamList>>();
  const [filter, setFilter] = useState<Filter>('all');
  const team = useQuery({ queryKey: PEOPLE_KEYS.team, queryFn: () => peopleApi.myTeam().then(r => r.data), refetchInterval: 120000 });
  const t = team.data;
  const keep = (p: Teammate) => filter === 'all' || p.today[filter];
  const manager = t?.manager && keep(t.manager) ? t.manager : null;
  const peers = (t?.peers ?? []).filter(keep);
  const reports = (t?.reports ?? []).filter(keep);
  const open = (userId: string) => nav.navigate('Person', { userId });

  const Section = ({ title, people }: { title: string; people: Teammate[] }) =>
    people.length ? (
      <View>
        <AppText style={styles.section} color={theme.colors.text}>{title}</AppText>
        <View style={[styles.list, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          {people.map((p, i) => (
            <PersonRow key={p.userId} person={p} divider={i < people.length - 1} onPress={() => open(p.userId)} right={<StatusTag today={p.today} />} />
          ))}
        </View>
      </View>
    ) : null;

  return (
    <Screen edges={['left', 'right']}>
      <StackHeader title="My Team" />
      {team.isLoading ? (
        <SkeletonList count={6} trailing={false} style={styles.scroll} />
      ) : team.isError || !t ? (
        <View style={styles.center}>
          <AppText style={styles.muted} color={theme.colors.textMuted}>Your team isn&apos;t set up yet. Ask HR to add your reporting manager.</AppText>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={team.isRefetching} onRefresh={() => { void team.refetch(); }} tintColor={theme.colors.primary} />}
        >
          {/* Departments */}
          {t.departments.map(d => (
            <TouchableOpacity
              key={d.id}
              activeOpacity={0.75}
              onPress={() => nav.navigate('PeopleSearch', { departmentId: d.id, departmentName: d.name })}
              style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
            >
              <View style={styles.flex1}>
                <AppText style={styles.kicker} color={theme.colors.textMuted}>MY DEPARTMENT</AppText>
                <AppText style={styles.deptName} color={theme.colors.text}>
                  {d.name} <AppText style={styles.deptCount} color={theme.colors.textMuted}>• {d.people} people</AppText>
                </AppText>
                <View style={styles.deptHint}>
                  <Users size={14} color={theme.colors.textSecondary} />
                  <AppText style={styles.muted} color={theme.colors.textSecondary}>See everyone in this department</AppText>
                </View>
              </View>
              <ChevronRight size={20} color={theme.colors.primary} />
            </TouchableOpacity>
          ))}

          {/* Off this week */}
          <View>
            <AppText style={styles.section} color={theme.colors.text}>Off this week</AppText>
            {t.offThisWeek.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} showsVerticalScrollIndicator={false} contentContainerStyle={styles.offRow}>
                {t.offThisWeek.map(o => (
                  <TouchableOpacity key={`${o.person.userId}-${o.fromDate}`} style={styles.off} onPress={() => open(o.person.userId)}>
                    <Avatar name={o.person.name} size={56} />
                    <AppText style={styles.offName} color={theme.colors.text} numberOfLines={1}>{o.person.name.split(' ')[0]}</AppText>
                    <AppText style={styles.offDate} color={theme.colors.textMuted}>{rangeLabel(o.fromDate, o.toDate)}</AppText>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : (
              <AppText style={styles.muted} color={theme.colors.textMuted}>No one on your team is off this week.</AppText>
            )}
          </View>

          {/* Teammates */}
          <View>
            <AppText style={styles.section} color={theme.colors.text}>My teammates</AppText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} showsVerticalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {FILTERS.map(f => {
                const active = filter === f.key;
                return (
                  <TouchableOpacity
                    key={f.key}
                    onPress={() => setFilter(f.key)}
                    style={[styles.chip, { borderColor: theme.colors.primary, backgroundColor: active ? theme.colors.primary : 'transparent' }]}
                  >
                    <AppText style={styles.chipText} color={active ? '#FFF' : theme.colors.primary}>
                      {f.label} ({t.counts[f.key]})
                    </AppText>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {manager ? <Section title="Manager" people={[manager]} /> : null}
          <Section title={`Peers (${peers.length})`} people={peers} />
          <Section title={`Direct reports (${reports.length})`} people={reports} />
          {!manager && !peers.length && !reports.length ? (
            <AppText style={styles.muted} color={theme.colors.textMuted}>{filter === 'all' ? 'No teammates yet.' : 'No one matches this filter today.'}</AppText>
          ) : null}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  scroll: { padding: 14, gap: 16, paddingBottom: 28 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14 },
  kicker: { fontSize: 11, fontFamily: 'Inter-SemiBold', letterSpacing: 0.6 },
  deptName: { fontSize: 18, fontFamily: 'Inter-Bold', marginTop: 4 },
  deptCount: { fontSize: 14, fontFamily: 'Inter-Regular' },
  deptHint: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  muted: { fontSize: 13, fontFamily: 'Inter-Regular', textAlign: 'left' },
  section: { fontSize: 17, fontFamily: 'Inter-Bold', marginBottom: 10 },
  offRow: { gap: 16, paddingRight: 8 },
  off: { width: 70, alignItems: 'center' },
  offName: { fontSize: 12, fontFamily: 'Inter-Medium', marginTop: 6 },
  offDate: { fontSize: 11, fontFamily: 'Inter-Regular' },
  chips: { gap: 8 },
  chip: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 7 },
  chipText: { fontSize: 13, fontFamily: 'Inter-SemiBold' },
  list: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
});
