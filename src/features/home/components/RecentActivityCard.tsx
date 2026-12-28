import React, { useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { NavigationProp } from '@react-navigation/native';
import {
  Briefcase,
  CalendarCheck,
  CalendarPlus,
  CalendarX,
  CheckCircle2,
  LogIn,
  LogOut,
  PhoneCall,
  Stamp,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { AppText } from '@/components/common/AppText';
import { ActivityItem, ActivityKind, PEOPLE_KEYS, peopleApi, timeAgo } from '@/services/api/people.api';
import { AppDrawerParamList } from '@/app/navigation/types';
import { SkeletonSection } from '@/components/feedback';

const LOOK: Record<ActivityKind, { Icon: React.ComponentType<{ size?: number; color?: string }>; color: string }> = {
  CLOCK_IN: { Icon: LogIn, color: '#10B981' },
  CLOCK_OUT: { Icon: LogOut, color: '#EF4444' },
  LEAVE_APPLIED: { Icon: CalendarPlus, color: '#6366F1' },
  LEAVE_APPROVED: { Icon: CheckCircle2, color: '#10B981' },
  LEAVE_REJECTED: { Icon: XCircle, color: '#EF4444' },
  LEAVE_CANCELLED: { Icon: CalendarX, color: '#94A3B8' },
  LEAVE_DECIDED_BY_ME: { Icon: Stamp, color: '#8B5CF6' },
  LEAD_CREATED: { Icon: UserPlus, color: '#0EA5E9' },
  FOLLOW_UP_SCHEDULED: { Icon: PhoneCall, color: '#F59E0B' },
  FOLLOW_UP_DONE: { Icon: CalendarCheck, color: '#10B981' },
  MEETING_LOGGED: { Icon: Users, color: '#14B8A6' },
  OPPORTUNITY_CREATED: { Icon: Briefcase, color: '#3B82F6' },
};
const FIRST = 5;

// Open what an activity points at. Goes through the drawer's "Main" route so it
// works from inside the footer tabs (Home) and from Profile, which sits beside them.
export function openActivity(nav: Pick<NavigationProp<AppDrawerParamList>, 'navigate'>, a: ActivityItem) {
  if (!a.target) return;
  if (a.target.type === 'lead') nav.navigate('Main', { screen: 'SalesStack', params: { screen: 'LeadDetail', params: { id: a.target.id } } });
  else if (a.target.type === 'leaveRequest') nav.navigate('Main', { screen: 'LeaveStack', params: { screen: 'LeaveRequestDetail', params: { id: a.target.id } } });
  else nav.navigate('Main', { screen: 'AttendanceStack', params: { screen: 'AttendanceHome' } });
}

// Your last 30 days on Home: clock in/out, leave, approvals, leads, follow-ups.
export function RecentActivityCard({ onOpen }: { onOpen: (item: ActivityItem) => void }) {
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);
  const feed = useQuery({ queryKey: PEOPLE_KEYS.activity, queryFn: () => peopleApi.activity(20).then(r => r.data), staleTime: 60000 });
  const items = feed.data ?? [];
  const shown = expanded ? items : items.slice(0, FIRST);

  return (
    <View>
      <AppText style={styles.title} color={theme.colors.text}>Recent activity</AppText>
      <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        {feed.isLoading ? (
          <SkeletonSection rows={4} style={styles.loader} />
        ) : items.length === 0 ? (
          <AppText style={styles.empty} color={theme.colors.textMuted}>Nothing yet in the last 30 days.</AppText>
        ) : (
          shown.map((a, i) => {
            const look = LOOK[a.kind];
            const last = i === shown.length - 1;
            return (
              <TouchableOpacity key={a.id} activeOpacity={0.7} disabled={!a.target} onPress={() => onOpen(a)} style={styles.row}>
                {/* Timeline rail: icon dot with a line to the next item. */}
                <View style={styles.rail}>
                  <View style={[styles.dot, { backgroundColor: `${look.color}1F` }]}>
                    <look.Icon size={15} color={look.color} />
                  </View>
                  {!last ? <View style={[styles.line, { backgroundColor: theme.colors.border }]} /> : null}
                </View>
                <View style={[styles.body, !last && styles.bodyGap]}>
                  <AppText style={styles.itemTitle} color={theme.colors.text} numberOfLines={2}>{a.title}</AppText>
                  {a.subtitle ? <AppText style={styles.sub} color={theme.colors.textMuted} numberOfLines={1}>{a.subtitle}</AppText> : null}
                  <AppText style={styles.time} color={theme.colors.textMuted}>{timeAgo(a.at)}</AppText>
                </View>
              </TouchableOpacity>
            );
          })
        )}
        {items.length > FIRST ? (
          <TouchableOpacity onPress={() => setExpanded(e => !e)} style={[styles.more, { borderTopColor: theme.colors.border }]}>
            <AppText style={styles.moreText} color={theme.colors.primary}>{expanded ? 'Show less' : `Show ${items.length - FIRST} more`}</AppText>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 17, fontFamily: 'Inter-Bold', marginBottom: 10 },
  card: { borderWidth: 1, borderRadius: 14, paddingTop: 12, overflow: 'hidden' },
  loader: { marginVertical: 18 },
  empty: { textAlign: 'center', fontSize: 13, fontFamily: 'Inter-Regular', paddingBottom: 14, paddingTop: 4 },
  row: { flexDirection: 'row', gap: 12, paddingHorizontal: 14 },
  rail: { alignItems: 'center', width: 30 },
  dot: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  line: { width: 1.5, flex: 1, marginVertical: 2 },
  body: { flex: 1, paddingBottom: 12 },
  bodyGap: { paddingBottom: 14 },
  itemTitle: { fontSize: 14, fontFamily: 'Inter-SemiBold', marginTop: 5 },
  sub: { fontSize: 12, fontFamily: 'Inter-Regular', marginTop: 1 },
  time: { fontSize: 11, fontFamily: 'Inter-Regular', marginTop: 2 },
  more: { alignItems: 'center', paddingVertical: 11, borderTopWidth: StyleSheet.hairlineWidth },
  moreText: { fontSize: 13, fontFamily: 'Inter-SemiBold' },
});
