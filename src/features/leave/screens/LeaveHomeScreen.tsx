import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Briefcase, ChevronRight, Inbox, PartyPopper } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import { hrmsApi } from '@/services/api/hrms.api';
import { LEAVE_KEYS, LeaveRequest, dateOf, formatDays, isPending, leaveApi } from '@/services/api/leave.api';
import { DrawerMenuButton } from '@/features/attendance/components/DrawerMenuButton';
import { RequestRow } from '@/features/leave/components/LeaveBits';
import { LeaveStackParamList } from '@/features/leave/navigation/types';
import { SkeletonBox, SkeletonList } from '@/components/feedback';

type Nav = NativeStackNavigationProp<LeaveStackParamList>;
type Filter = 'ALL' | 'PENDING' | 'APPROVED';
const PAGE = 10;

// Balance card → quick actions → next holiday → requests (filter + show more).
export function LeaveHomeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const queryClient = useQueryClient();
  const year = new Date().getFullYear();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [shown, setShown] = useState(PAGE);
  const balances = useQuery({ queryKey: LEAVE_KEYS.balances(year), queryFn: () => leaveApi.balances(year).then(r => r.data) });
  const requests = useQuery({ queryKey: LEAVE_KEYS.requests(year), queryFn: () => leaveApi.myRequests(year).then(r => r.data) });
  const holidays = useQuery({ queryKey: LEAVE_KEYS.upcoming, queryFn: () => leaveApi.upcomingHolidays().then(r => r.data), staleTime: 600000 });
  const permissions = useQuery({ queryKey: ['auth', 'my-permissions'], queryFn: () => hrmsApi.myPermissions().then(r => r.data), staleTime: 300000 });
  const canApprove = !!permissions.data?.some(p => p === 'hr.leave.approve' || p === 'hr.leave.manage');

  const tracked = (balances.data ?? []).filter(b => b.tracksBalance);
  const usedOthers = (balances.data ?? []).filter(b => !b.tracksBalance && (b.used > 0 || b.pending > 0));
  const all = requests.data ?? [];
  const counts = { ALL: all.length, PENDING: all.filter(r => isPending(r.status)).length, APPROVED: all.filter(r => r.status === 'APPROVED').length };
  const list = all.filter((r: LeaveRequest) => (filter === 'ALL' ? true : filter === 'PENDING' ? isPending(r.status) : r.status === 'APPROVED'));
  const next = holidays.data?.[0];

  const actions = [
    { label: 'Comp-off', Icon: Briefcase, tint: '#F59E0B', onPress: () => navigation.navigate('CompOff') },
    { label: 'Holidays', Icon: PartyPopper, tint: '#7C3AED', onPress: () => navigation.navigate('Holidays') },
    ...(canApprove ? [{ label: 'Approvals', Icon: Inbox, tint: theme.colors.primary, onPress: () => navigation.navigate('LeaveApprovals') }] : []),
  ];

  return (
    <Screen edges={['left', 'right']}>
      <View style={[styles.header, { paddingTop: insets.top + 8, backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border }]}>
        <DrawerMenuButton />
        <AppText style={styles.headerTitle} color={theme.colors.text}>Leave</AppText>
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: 84 }]}
        refreshControl={<RefreshControl refreshing={balances.isRefetching || requests.isRefetching} onRefresh={() => queryClient.invalidateQueries({ queryKey: LEAVE_KEYS.root })} tintColor={theme.colors.primary} />}
      >
        {/* Balances */}
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <AppText style={styles.cardLabel} color={theme.colors.textMuted}>LEAVE BALANCE · {year}</AppText>
          {balances.isLoading ? (
            <View style={styles.grid}>
              {[0, 1, 2, 3].map(i => (
                <View key={i} style={styles.cell}>
                  <SkeletonBox width="70%" height={20} borderRadius={6} />
                  <SkeletonBox width="55%" height={9} borderRadius={4} style={styles.skelSub} />
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.grid}>
              {tracked.map(b => (
                <TouchableOpacity key={b.leaveType.id} style={styles.cell} activeOpacity={0.7} onPress={() => navigation.navigate('ApplyLeave', { typeId: b.leaveType.id })}>
                  <View style={styles.cellHead}>
                    <View style={[styles.dot, { backgroundColor: b.leaveType.color }]} />
                    <AppText style={styles.cellCode} color={theme.colors.textSecondary}>{b.leaveType.code}</AppText>
                  </View>
                  <AppText style={styles.cellValue} color={b.available < 0 ? theme.colors.error : theme.colors.text}>{formatDays(b.available)}</AppText>
                  <AppText style={styles.cellSub} color={theme.colors.textMuted}>
                    {b.pending ? `${formatDays(b.pending)} pending` : `of ${formatDays(b.balance + b.used)}`}
                  </AppText>
                </TouchableOpacity>
              ))}
            </View>
          )}
          {usedOthers.length ? (
            <AppText style={styles.others} color={theme.colors.textMuted} numberOfLines={1}>
              Also: {usedOthers.map(b => `${b.leaveType.code} ${formatDays(b.used)} used${b.pending ? ` (+${formatDays(b.pending)})` : ''}`).join(' · ')}
            </AppText>
          ) : null}
        </View>

        {/* Quick actions */}
        <View style={styles.actions}>
          {actions.map(a => (
            <TouchableOpacity key={a.label} onPress={a.onPress} activeOpacity={0.75} style={[styles.action, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              <View style={[styles.actionIcon, { backgroundColor: `${a.tint}1A` }]}>
                <a.Icon size={16} color={a.tint} />
              </View>
              <AppText style={styles.actionText} color={theme.colors.text}>{a.label}</AppText>
            </TouchableOpacity>
          ))}
        </View>

        {next ? (
          <TouchableOpacity onPress={() => navigation.navigate('Holidays')} activeOpacity={0.7} style={[styles.holiday, { backgroundColor: '#7C3AED0F', borderColor: '#7C3AED33' }]}>
            <PartyPopper size={14} color="#7C3AED" />
            <AppText style={styles.holidayText} color={theme.colors.text} numberOfLines={1}>
              Next holiday: <AppText style={styles.holidayName} color={theme.colors.text}>{next.name}</AppText> · {dateOf(next.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
            </AppText>
            <ChevronRight size={16} color={theme.colors.textMuted} />
          </TouchableOpacity>
        ) : null}

        {/* Requests */}
        <View style={styles.sectionRow}>
          <AppText style={styles.section} color={theme.colors.text}>My requests</AppText>
        </View>
        <View style={[styles.seg, { backgroundColor: theme.colors.surfaceAlt }]}>
          {(['ALL', 'PENDING', 'APPROVED'] as const).map(f => (
            <TouchableOpacity
              key={f}
              onPress={() => {
                setFilter(f);
                setShown(PAGE);
              }}
              style={[styles.segItem, filter === f && { backgroundColor: theme.colors.surface }]}
            >
              <AppText style={styles.segText} color={filter === f ? theme.colors.text : theme.colors.textMuted}>
                {f === 'ALL' ? 'All' : f === 'PENDING' ? 'Pending' : 'Approved'} {counts[f] ? counts[f] : ''}
              </AppText>
            </TouchableOpacity>
          ))}
        </View>
        {requests.isLoading ? (
          <SkeletonList count={3} avatar="square" />
        ) : list.length === 0 ? (
          <AppText style={styles.empty} color={theme.colors.textMuted}>{filter === 'ALL' ? 'No leave requests this year.' : `No ${filter === 'PENDING' ? 'pending' : 'approved'} requests.`}</AppText>
        ) : (
          <View style={styles.list}>
            {list.slice(0, shown).map(r => (
              <RequestRow key={r.id} request={r} onPress={() => navigation.navigate('LeaveRequestDetail', { id: r.id })} />
            ))}
            {list.length > shown ? (
              <TouchableOpacity onPress={() => setShown(n => n + PAGE)} style={styles.more}>
                <AppText style={styles.moreText} color={theme.colors.primary}>Show more ({list.length - shown})</AppText>
              </TouchableOpacity>
            ) : null}
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: 10, backgroundColor: theme.colors.surface, borderTopColor: theme.colors.border }]}>
        <TouchableOpacity onPress={() => navigation.navigate('ApplyLeave')} style={[styles.apply, { backgroundColor: theme.colors.primary }]} accessibilityRole="button">
          <AppText style={styles.applyText} color="#FFF">Apply Leave</AppText>
        </TouchableOpacity>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, gap: 6 },
  headerTitle: { fontSize: 18, fontFamily: 'Inter-Bold' },
  scroll: { padding: 14, gap: 10 },
  loader: { marginVertical: 18 },
  card: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 },
  cardLabel: { fontSize: 10, fontFamily: 'Inter-SemiBold', letterSpacing: 0.6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  cell: { width: '25%', paddingVertical: 2 },
  skelSub: { marginTop: 6 },
  cellHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  cellCode: { fontSize: 11, fontFamily: 'Inter-SemiBold' },
  cellValue: { fontSize: 22, fontFamily: 'Inter-Bold', marginTop: 2 },
  cellSub: { fontSize: 10, fontFamily: 'Inter-Regular' },
  others: { fontSize: 11, fontFamily: 'Inter-Regular', marginTop: 8 },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 9 },
  actionIcon: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontSize: 13, fontFamily: 'Inter-SemiBold' },
  holiday: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 },
  holidayText: { flex: 1, fontSize: 13, fontFamily: 'Inter-Regular' },
  holidayName: { fontSize: 13, fontFamily: 'Inter-SemiBold' },
  sectionRow: { marginTop: 4 },
  section: { fontSize: 15, fontFamily: 'Inter-Bold' },
  seg: { flexDirection: 'row', borderRadius: 10, padding: 3, gap: 3 },
  segItem: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 8 },
  segText: { fontSize: 12, fontFamily: 'Inter-SemiBold' },
  empty: { textAlign: 'center', fontSize: 13, fontFamily: 'Inter-Regular', marginVertical: 20 },
  list: { gap: 8 },
  more: { alignItems: 'center', paddingVertical: 10 },
  moreText: { fontSize: 13, fontFamily: 'Inter-SemiBold' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
  apply: { height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  applyText: { fontSize: 15, fontFamily: 'Inter-SemiBold' },
});
