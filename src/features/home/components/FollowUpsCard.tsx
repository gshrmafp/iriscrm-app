import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Building2, CalendarCheck, ChevronRight, Mail, Phone } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { AppText } from '@/components/common/AppText';
import { FollowUp, leadsApi } from '@/services/api/leads.api';
import { formatFollowUpTime, isDueToday, isOverdue } from '@/utils/date';
import { SkeletonSection } from '@/components/feedback';

const CHANNEL_ICON: Record<string, React.ComponentType<{ size?: number; color?: string }>> = {
  call: Phone,
  email: Mail,
  meeting: CalendarCheck,
  visit: Building2,
};
const SHOW = 5;
export const FOLLOW_UPS_KEY = ['leads', 'follow-ups', 'home'] as const;

// "Upcoming follow-ups" on Home for sales people: overdue first, then due
// soonest. Tap a row to open the lead; "View all" opens the Activities queue.
export function FollowUpsCard({ onOpenLead, onViewAll }: { onOpenLead: (leadId: string) => void; onViewAll: () => void }) {
  const theme = useTheme();
  const feed = useQuery({
    queryKey: FOLLOW_UPS_KEY,
    queryFn: () => leadsApi.followUpsFeed({ page: 1, pageSize: 20, completed: false }).then(r => r.data),
    staleTime: 60000,
  });
  // Pending only; dated ones soonest first, then those saved without a date.
  const items = [...(feed.data?.items ?? [])]
    .filter((f: FollowUp) => !f.completedAt)
    .sort((a, b) => (a.nextActionAt ? new Date(a.nextActionAt).getTime() : Infinity) - (b.nextActionAt ? new Date(b.nextActionAt).getTime() : Infinity));
  const overdue = items.filter(f => isOverdue(f.nextActionAt) && !isDueToday(f.nextActionAt)).length;
  const today = items.filter(f => isDueToday(f.nextActionAt)).length;

  return (
    <View>
      <View style={styles.head}>
        <View style={styles.flex1}>
          <AppText style={styles.title} color={theme.colors.text}>Upcoming follow-ups</AppText>
          {items.length ? (
            <AppText style={styles.sub} color={theme.colors.textMuted}>
              {[overdue ? `${overdue} overdue` : null, today ? `${today} due today` : null, `${feed.data?.total ?? items.length} pending`].filter(Boolean).join(' · ')}
            </AppText>
          ) : null}
        </View>
        <TouchableOpacity onPress={onViewAll} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <AppText style={styles.link} color={theme.colors.primary}>View all</AppText>
        </TouchableOpacity>
      </View>
      <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        {feed.isLoading ? (
          <SkeletonSection rows={3} style={styles.loader} />
        ) : items.length === 0 ? (
          <AppText style={styles.empty} color={theme.colors.textMuted}>No pending follow-ups. You&apos;re all caught up.</AppText>
        ) : (
          items.slice(0, SHOW).map((f, i) => {
            const late = isOverdue(f.nextActionAt) && !isDueToday(f.nextActionAt);
            const due = isDueToday(f.nextActionAt);
            const undated = !f.nextActionAt;
            const tone = late ? theme.colors.error : due ? theme.colors.warning : undated ? theme.colors.textMuted : theme.colors.primary;
            const [whenDay, whenTime] = undated ? ['No date set', ''] : formatFollowUpTime(f.nextActionAt).split(' · ');
            const Icon = CHANNEL_ICON[f.channel?.toLowerCase()] ?? CalendarCheck;
            const who = f.lead?.companyName || f.lead?.contactName || 'Lead';
            return (
              <TouchableOpacity
                key={f.id}
                activeOpacity={0.7}
                disabled={!f.lead}
                onPress={() => f.lead && onOpenLead(f.lead.id)}
                style={[styles.row, i < Math.min(items.length, SHOW) - 1 && { borderBottomColor: theme.colors.border, borderBottomWidth: StyleSheet.hairlineWidth }]}
              >
                <View style={[styles.icon, { backgroundColor: `${tone}1A` }]}>
                  <Icon size={16} color={tone} />
                </View>
                <View style={styles.flex1}>
                  <AppText style={styles.who} color={theme.colors.text} numberOfLines={1}>{who}</AppText>
                  <AppText style={styles.note} color={theme.colors.textMuted} numberOfLines={1}>{f.note || f.channel}</AppText>
                </View>
                <View style={styles.right}>
                  <AppText style={styles.when} color={tone}>{late ? 'Overdue' : whenDay}</AppText>
                  {late || whenTime ? (
                    <AppText style={styles.time} color={theme.colors.textMuted}>{late ? whenDay : whenTime}</AppText>
                  ) : null}
                </View>
                <ChevronRight size={16} color={theme.colors.textMuted} />
              </TouchableOpacity>
            );
          })
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 10 },
  title: { fontSize: 17, fontFamily: 'Inter-Bold' },
  sub: { fontSize: 12, fontFamily: 'Inter-Regular', marginTop: 2 },
  link: { fontSize: 13, fontFamily: 'Inter-SemiBold' },
  card: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  loader: { marginVertical: 18 },
  empty: { textAlign: 'center', fontSize: 13, fontFamily: 'Inter-Regular', paddingVertical: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  icon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  who: { fontSize: 14, fontFamily: 'Inter-SemiBold' },
  note: { fontSize: 12, fontFamily: 'Inter-Regular', marginTop: 1 },
  right: { alignItems: 'flex-end' },
  when: { fontSize: 12, fontFamily: 'Inter-SemiBold' },
  time: { fontSize: 11, fontFamily: 'Inter-Regular', marginTop: 1 },
});
