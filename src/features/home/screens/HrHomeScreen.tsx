import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { NavigationProp, useNavigation } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Fingerprint, ListChecks, PartyPopper, Plane, Umbrella, UserPlus, Users } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import { PEOPLE_KEYS, peopleApi, relativeDay, rangeLabel } from '@/services/api/people.api';
import { dateOf } from '@/services/api/leave.api';
import { ATTENDANCE_KEYS } from '@/services/api/attendance.api';
import { hrmsApi } from '@/services/api/hrms.api';
import { FOLLOW_UPS_KEY, FollowUpsCard } from '@/features/home/components/FollowUpsCard';
import { ClockCard } from '@/features/attendance/components/ClockCard';
import { AppDrawerParamList } from '@/app/navigation/types';
import { HomeHeader } from '@/features/home/components/HomeHeader';
import { Avatar } from '@/features/home/components/PeopleBits';
import { HomeStackParamList } from '@/features/home/navigation/types';
import { SkeletonBox } from '@/components/feedback';

// Keka-style Home: quick actions · clock card · off this week · wish them · holidays.
export function HrHomeScreen() {
  const theme = useTheme();
  const queryClient = useQueryClient();
  // Navigating by drawer route name bubbles up from this nested stack.
  const nav = useNavigation<NavigationProp<AppDrawerParamList & HomeStackParamList>>();
  const feed = useQuery({ queryKey: PEOPLE_KEYS.home, queryFn: () => peopleApi.home().then(r => r.data), staleTime: 300000 });
  const data = feed.data;
  // Sales people also get "Create Lead" and their follow-up queue on Home.
  const permissions = useQuery({ queryKey: ['auth', 'my-permissions'], queryFn: () => hrmsApi.myPermissions().then(r => r.data), staleTime: 300000 });
  const canCreateLead = !!permissions.data?.includes('sales.lead.create');
  const canSeeLeads = !!permissions.data?.includes('sales.lead.view');

  const actions = [
    ...(canCreateLead ? [{ label: 'Create\nLead', Icon: UserPlus, onPress: () => nav.navigate('SalesStack', { screen: 'LeadCreate' }) }] : []),
    { label: 'My\nTeam', Icon: Users, onPress: () => nav.navigate('MyTeam') },
    { label: 'Apply\nLeave', Icon: Plane, onPress: () => nav.navigate('LeaveStack', { screen: 'ApplyLeave' }) },
    { label: 'Leave\nBalance', Icon: ListChecks, onPress: () => nav.navigate('LeaveStack', { screen: 'LeaveHome' }) },
    { label: 'My\nAttendance', Icon: Fingerprint, onPress: () => nav.navigate('AttendanceStack', { screen: 'AttendanceHome' }) },
    { label: 'Holiday\nList', Icon: PartyPopper, onPress: () => nav.navigate('LeaveStack', { screen: 'Holidays' }) },
  ];
  const off = data?.offThisWeek ?? [];
  const next = data?.upcomingHolidays?.[0];

  return (
    <Screen edges={['left', 'right']}>
      <HomeHeader />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={feed.isRefetching}
            onRefresh={() => {
              void queryClient.invalidateQueries({ queryKey: PEOPLE_KEYS.root });
              void queryClient.invalidateQueries({ queryKey: ATTENDANCE_KEYS.root });
              void queryClient.invalidateQueries({ queryKey: FOLLOW_UPS_KEY });
            }}
            tintColor={theme.colors.primary}
          />
        }
      >
        {/* Quick actions — one row that scrolls sideways. Bleeds to the screen
            edges so the next icon peeks in as a hint to swipe. */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.actionsScroll}
          contentContainerStyle={styles.actions}
        >
          {actions.map(a => (
            <TouchableOpacity key={a.label} onPress={a.onPress} activeOpacity={0.75} style={styles.action}>
              <View style={[styles.actionIcon, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
                <a.Icon size={22} color={theme.colors.text} />
              </View>
              <AppText style={styles.actionText} color={theme.colors.text}>{a.label}</AppText>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <ClockCard onOpen={() => nav.navigate('AttendanceStack', { screen: 'AttendanceHome' })} />

        {canSeeLeads ? (
          <FollowUpsCard
            onOpenLead={id => nav.navigate('SalesStack', { screen: 'LeadDetail', params: { id } })}
            onViewAll={() => nav.navigate('SalesStack', { screen: 'SalesTabs', params: { screen: 'Activities' } })}
          />
        ) : null}

        {/* Off this week */}
        <TouchableOpacity activeOpacity={0.75} onPress={() => nav.navigate('MyTeam')} style={[styles.card, styles.rowCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <View style={[styles.roundIcon, { backgroundColor: theme.colors.primaryLight }]}>
            <Umbrella size={20} color={theme.colors.primary} />
          </View>
          <View style={styles.flex1}>
            <AppText style={styles.cardTitle} color={theme.colors.text}>Off this week</AppText>
            {feed.isLoading ? <SkeletonBox width="70%" height={10} borderRadius={5} style={styles.skelSub} /> : <AppText style={styles.cardSub} color={theme.colors.textMuted} numberOfLines={1}>
              {off.length ? off.map(o => `${o.person.name.split(' ')[0]} (${rangeLabel(o.fromDate, o.toDate)})`).join(', ') : 'Everyone on your team is in this week'}
            </AppText>}
          </View>
          <ChevronRight size={18} color={theme.colors.textMuted} />
        </TouchableOpacity>

        {/* Wish them */}
        {data?.celebrations.length ? (
          <View>
            <AppText style={styles.section} color={theme.colors.text}>Wish them</AppText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} showsVerticalScrollIndicator={false} contentContainerStyle={styles.wishRow}>
              {data.celebrations.map(c => {
                const bday = c.kind === 'BIRTHDAY';
                return (
                  <TouchableOpacity key={`${c.kind}-${c.person.userId}`} activeOpacity={0.75} onPress={() => nav.navigate('Person', { userId: c.person.userId })} style={styles.wish}>
                    <Avatar name={c.person.name} size={60} />
                    <View style={[styles.wishTag, { backgroundColor: bday ? '#C084FC' : '#5EEAD4' }]}>
                      <AppText style={styles.wishTagText} color="#111827">{bday ? "B'DAY" : `${c.years} YR${c.years === 1 ? '' : 'S'}`}</AppText>
                    </View>
                    <AppText style={styles.wishName} color={theme.colors.text} numberOfLines={1}>{c.person.name.split(' ')[0]}</AppText>
                    <AppText style={styles.wishDate} color={theme.colors.textMuted}>{relativeDay(c.date)}</AppText>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {/* Upcoming holidays */}
        <TouchableOpacity activeOpacity={0.75} onPress={() => nav.navigate('LeaveStack', { screen: 'Holidays' })} style={[styles.card, styles.rowCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <View style={[styles.roundIcon, { backgroundColor: '#C084FC26' }]}>
            <PartyPopper size={20} color="#A855F7" />
          </View>
          <View style={styles.flex1}>
            <AppText style={styles.cardTitle} color={theme.colors.text}>Upcoming holidays</AppText>
            {feed.isLoading ? <SkeletonBox width="60%" height={10} borderRadius={5} style={styles.skelSub} /> : <AppText style={styles.cardSub} color={theme.colors.textMuted} numberOfLines={1}>
              {next ? `${next.name} · ${dateOf(next.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}` : 'Find out what holidays are coming up'}
            </AppText>}
          </View>
          <ChevronRight size={18} color={theme.colors.textMuted} />
        </TouchableOpacity>

      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  skelSub: { marginTop: 6 },
  flex1: { flex: 1 },
  scroll: { padding: 14, gap: 14, paddingBottom: 28 },
  actionsScroll: { marginHorizontal: -14 },
  actions: { paddingHorizontal: 8, gap: 2 },
  action: { width: 78, alignItems: 'center', gap: 6 },
  actionIcon: { width: 50, height: 50, borderRadius: 25, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontSize: 11, fontFamily: 'Inter-Medium', textAlign: 'center' },
  card: { borderWidth: 1, borderRadius: 14 },
  rowCard: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  roundIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 15, fontFamily: 'Inter-SemiBold' },
  cardSub: { fontSize: 12, fontFamily: 'Inter-Regular', marginTop: 2 },
  section: { fontSize: 17, fontFamily: 'Inter-Bold', marginBottom: 10 },
  wishRow: { gap: 14, paddingRight: 8 },
  wish: { width: 72, alignItems: 'center' },
  wishTag: { marginTop: -9, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 },
  wishTagText: { fontSize: 9, fontFamily: 'Inter-Bold' },
  wishName: { fontSize: 12, fontFamily: 'Inter-Medium', marginTop: 4 },
  wishDate: { fontSize: 11, fontFamily: 'Inter-Regular' },
});
