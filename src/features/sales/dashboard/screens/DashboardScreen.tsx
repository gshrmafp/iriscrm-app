import React, { useCallback, useEffect, useRef } from 'react';
import {
  ScrollView, View, StyleSheet, RefreshControl, TouchableOpacity, Animated as RNAnimated,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Plus, Building2,
  Phone, Mail, CalendarCheck, MapPin, User,
  ChevronRight, CheckCircle2,
} from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import { NotificationBell } from '@/components/common/NotificationBell';
import { DateRangeFilter, DateRangeValue } from '@/components/common/DateRangeFilter';
import { useAppSelector } from '@/app/store/hooks';
import { useMyPermissions } from '@/hooks/useMyPermissions';
import { dashboardApi } from '@/services/api/dashboard.api';
import {
  leadsApi,
  FollowUp,
  JourneyRecentLead,
  JourneyStageSummary,
  LeadStageFilter,
  TeamPerformanceRow,
} from '@/services/api/leads.api';
import { customersApi } from '@/services/api/customers.api';
import { identityApi } from '@/services/api/identity.api';
import { isDueToday, isOverdue } from '@/utils/date';
import { SalesStackParamList } from '@/features/sales/navigation/types';
import { DrawerMenuButton } from '@/features/attendance/components/DrawerMenuButton';

type Nav = NativeStackNavigationProp<SalesStackParamList>;

const CHANNEL_ICON: Record<string, React.ComponentType<any>> = {
  call: Phone, email: Mail, meeting: CalendarCheck, visit: Building2,
};

const MANAGER_ROLES = ['SALES_MANAGER', 'REGIONAL_ADMIN', 'SUPER_ADMIN'];

// Per-stage presentation for the 7-stage Lead Journey breakdown — mirrors
// the same labels/colors used on web (Dashboard's STAGE_META / Leads
// list's deriveLeadStage) so the app reads consistently everywhere.
type Tone = 'info' | 'primary' | 'teal' | 'purple' | 'warning' | 'success' | 'error';

const STAGE_META: Record<LeadStageFilter, { label: string; tone: Tone }> = {
  NEW_LEAD: { label: 'New visit', tone: 'info' },
  CONTACTED: { label: 'Contacted', tone: 'primary' },
  QUALIFIED: { label: 'Qualified', tone: 'teal' },
  QUOTATION: { label: 'Quotation', tone: 'purple' },
  MEETING: { label: 'Meeting', tone: 'warning' },
  PURCHASE_ORDER: { label: 'Purchase order', tone: 'success' },
  LOST: { label: 'Lost', tone: 'error' },
};

// Theme colours for a tone: text/icon, tinted background, and a solid dot.
function toneOf(theme: ReturnType<typeof useTheme>, tone: Tone) {
  const c = theme.colors;
  return {
    info: { fg: c.info, bg: c.infoBg, dot: c.infoSolid },
    primary: { fg: c.primary, bg: c.primarySubtle, dot: c.primary },
    teal: { fg: c.teal, bg: c.tealBg, dot: c.teal },
    purple: { fg: c.purple, bg: c.purpleBg, dot: c.purple },
    warning: { fg: c.warning, bg: c.warningBg, dot: c.warningSolid },
    success: { fg: c.success, bg: c.successBg, dot: c.successSolid },
    error: { fg: c.error, bg: c.errorBg, dot: c.errorSolid },
  }[tone];
}

/* ── Helpers ──────────────────────────────────────────────────────── */

function greeting(name: string) {
  const h = new Date().getHours();
  const g = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  return `${g}, ${name}`;
}

function fmtDate() {
  return new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
}

// ₹1.81 Cr / ₹4.2 L / ₹12.5 K — fits a phone; the exact amount is shown underneath.
function formatPipeline(val?: number) {
  if (!val) return '₹0';
  if (val >= 1e7) return `₹${(val / 1e7).toFixed(2)} Cr`;
  if (val >= 1e5) return `₹${(val / 1e5).toFixed(2)} L`;
  if (val >= 1e3) return `₹${(val / 1e3).toFixed(1)} K`;
  return `₹${val}`;
}

function isWithinNextWeek(dateStr?: string | null): boolean {
  if (!dateStr) return false;
  const d = new Date(dateStr).getTime();
  const now = Date.now();
  return d >= now && d <= now + 7 * 24 * 60 * 60 * 1000;
}

function formatShortDate(dateStr: string): string {
  const d = new Date(dateStr);
  const today = new Date();
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

function timeAgo(dateStr: string): string {
  const ms = Date.now() - new Date(dateStr).getTime();
  const h = Math.floor(ms / 3600000);
  if (h < 1) return 'Just now';
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

/* ── Skeleton ─────────────────────────────────────────────────────── */

function useShimmer() {
  const anim = useRef(new RNAnimated.Value(0.35)).current;
  useEffect(() => {
    const loop = RNAnimated.loop(
      RNAnimated.sequence([
        RNAnimated.timing(anim, { toValue: 1, duration: 800, useNativeDriver: true }),
        RNAnimated.timing(anim, { toValue: 0.35, duration: 800, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [anim]);
  return anim;
}

function Bone({ width, height, radius = 6, style }: { width: number | string; height: number; radius?: number; style?: any }) {
  const theme = useTheme();
  const opacity = useShimmer();
  return (
    <RNAnimated.View
      style={[{ width: width as any, height, borderRadius: radius, backgroundColor: theme.colors.border, opacity }, style]}
    />
  );
}

function SkeletonScreen() {
  const theme = useTheme();
  const card = { backgroundColor: theme.colors.surface };
  return (
    <>
      <View style={[st.kpiCard, card]}>
        <Bone width={90} height={10} />
        <Bone width={140} height={24} style={st.mt6} />
        <View style={[st.kpiStrip, { borderTopColor: theme.colors.divider }]}>
          {[1, 2, 3].map(i => (
            <View key={i} style={st.kpiCell}>
              <Bone width={50} height={9} />
              <Bone width={36} height={18} style={st.mt6} />
            </View>
          ))}
        </View>
      </View>
      {[1, 2].map(i => (
        <View key={i} style={st.section}>
          <Bone width={120} height={14} style={st.mb8} />
          <View style={[st.group, card]}>
            {[1, 2].map(j => (
              <View key={j} style={st.row}>
                <Bone width={32} height={32} radius={6} />
                <View style={st.rowText}>
                  <Bone width={'60%'} height={12} />
                  <Bone width={'40%'} height={10} style={st.mt6} />
                </View>
                <Bone width={28} height={10} />
              </View>
            ))}
          </View>
        </View>
      ))}
    </>
  );
}

/* ── Components ───────────────────────────────────────────────────── */

function ScreenHeader({ name, onBellPress, onCreate }: { name: string; onBellPress: () => void; onCreate?: () => void }) {
  const theme = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  return (
    <View style={[st.screenHeader, { paddingTop: insets.top + 6, backgroundColor: c.surface }]}>
      <DrawerMenuButton />
      <View style={st.headerText}>
        <AppText style={st.headerDate} color={c.textMuted} numberOfLines={1}>{fmtDate()}</AppText>
        <AppText style={st.headerName} color={c.text} numberOfLines={1}>{greeting(name)}</AppText>
      </View>
      {onCreate && (
        <TouchableOpacity
          onPress={onCreate}
          activeOpacity={0.8}
          style={[st.headerBtn, { backgroundColor: c.primary }]}
          accessibilityRole="button"
          accessibilityLabel="New lead"
        >
          <Plus size={20} color={c.onPrimary} strokeWidth={2.25} />
        </TouchableOpacity>
      )}
      <NotificationBell onPress={onBellPress} size={40} />
    </View>
  );
}

// One surface card holding rows split by inset hairlines (no per-row borders).
function Group({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={[st.group, { backgroundColor: theme.colors.surface }]}>
      {rows.map((row, i) => (
        <View key={i}>
          {i > 0 ? <View style={[st.divider, { backgroundColor: theme.colors.divider }]} /> : null}
          {row}
        </View>
      ))}
    </View>
  );
}

function Row({
  icon: Icon, tone, title, meta, right, rightTone, onPress, chevron = true, leading,
}: {
  icon?: React.ComponentType<any>;
  tone: Tone | 'neutral';
  title: string;
  meta?: string;
  right?: string;
  rightTone?: string;
  onPress?: () => void;
  chevron?: boolean;
  leading?: React.ReactNode;
}) {
  const theme = useTheme();
  const c = theme.colors;
  const t = tone === 'neutral' ? { fg: c.textSecondary, bg: c.surfaceMuted } : toneOf(theme, tone);
  return (
    <TouchableOpacity onPress={onPress} disabled={!onPress} activeOpacity={0.6} style={st.row}>
      {leading ?? (
        <View style={[st.rowIcon, { backgroundColor: t.bg }]}>
          {Icon ? <Icon size={16} color={t.fg} strokeWidth={2} /> : null}
        </View>
      )}
      <View style={st.rowText}>
        <AppText style={st.rowTitle} color={c.text} numberOfLines={1}>{title}</AppText>
        {meta ? <AppText style={st.rowMeta} color={c.textMuted} numberOfLines={1}>{meta}</AppText> : null}
      </View>
      {right ? <AppText style={st.rowRight} color={rightTone ?? c.textMuted} numberOfLines={1}>{right}</AppText> : null}
      {chevron && onPress ? <ChevronRight size={16} color={c.textPlaceholder} strokeWidth={2} /> : null}
    </TouchableOpacity>
  );
}

function LeadRow({ lead, tone, onPress }: { lead: JourneyRecentLead; tone: Tone; onPress: () => void }) {
  const step = lead.currentStep ?? 1;
  const isDraft = step < 3;
  return (
    <Row
      icon={step <= 1 ? MapPin : step === 2 ? User : CheckCircle2}
      tone={isDraft ? 'neutral' : tone}
      title={lead.companyName || lead.contactName || 'New lead'}
      meta={`${lead.refNo}${isDraft ? ` · Draft, step ${step} of 3` : ''}`}
      right={timeAgo(lead.updatedAt)}
      onPress={onPress}
    />
  );
}

function FollowUpRow({ item, onPress }: { item: FollowUp; onPress: () => void }) {
  const theme = useTheme();
  const overdue = isOverdue(item.nextActionAt) && !isDueToday(item.nextActionAt);
  const dueToday = isDueToday(item.nextActionAt);
  const dateLabel = item.nextActionAt ? formatShortDate(item.nextActionAt) : '';
  return (
    <Row
      icon={CHANNEL_ICON[item.channel] ?? CalendarCheck}
      tone={overdue ? 'error' : dueToday ? 'warning' : 'primary'}
      title={item.note || item.channel}
      meta={item.lead ? item.lead.companyName ?? item.lead.contactName ?? undefined : undefined}
      right={overdue ? 'Overdue' : dateLabel}
      rightTone={overdue ? theme.colors.error : dueToday ? theme.colors.warning : undefined}
      onPress={onPress}
    />
  );
}

function SectionHeader({ title, count, tone, onViewAll }: { title: string; count: number; tone: Tone; onViewAll?: () => void }) {
  const theme = useTheme();
  return (
    <View style={st.sectionHeader}>
      <View style={st.sectionLeft}>
        <View style={[st.sectionDot, { backgroundColor: toneOf(theme, tone).dot }]} />
        <AppText style={st.sectionTitle} color={theme.colors.text}>{title}</AppText>
        <AppText style={st.sectionCount} color={theme.colors.textMuted}>{count}</AppText>
      </View>
      {onViewAll && (
        <TouchableOpacity onPress={onViewAll} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <AppText style={st.viewAll} color={theme.colors.primary}>View all</AppText>
        </TouchableOpacity>
      )}
    </View>
  );
}

function initialsOf(name: string): string {
  return name.split(' ').slice(0, 2).map(w => w[0] ?? '').join('').toUpperCase() || '?';
}

// Condensed 3-number summary per rep (not all 7 stage columns like web's
// table — doesn't fit a phone width). Tapping a row deep-links to the
// Leads screen pre-filtered to that owner.
function TeamPerformanceRowCard({ row, name, onPress }: { row: TeamPerformanceRow; name: string; onPress: () => void }) {
  const theme = useTheme();
  const open = row.counts.QUOTATION + row.counts.MEETING;
  const won = row.counts.PURCHASE_ORDER;
  const lost = row.counts.LOST;
  return (
    <Row
      tone="primary"
      leading={
        <View style={[st.avatar, { backgroundColor: theme.colors.primarySubtle }]}>
          <AppText style={st.avatarText} color={theme.colors.primary}>{initialsOf(name)}</AppText>
        </View>
      }
      title={name}
      meta={`${open} open · ${won} won · ${lost} lost`}
      onPress={onPress}
    />
  );
}

/* ── Main ─────────────────────────────────────────────────────────── */

export function DashboardScreen() {
  const theme = useTheme();
  const navigation = useNavigation<Nav>();
  const user = useAppSelector(s => s.auth.user);
  // Lead writes all need sales.lead.create — read-only roles (Auditor) get no
  // create button and open drafts in the detail view, not the wizard.
  const canCreate = useMyPermissions().has('sales.lead.create');
  const [refreshKey, setRefreshKey] = React.useState(0);
  const [dateRange, setDateRange] = React.useState<DateRangeValue>({});
  const isManager = !!user?.role && MANAGER_ROLES.includes(user.role);

  const { data: oppData, isFetching: of_, isLoading: ofInit, refetch: r2 } = useQuery({
    queryKey: ['opportunity-stats', refreshKey, dateRange],
    queryFn: () => dashboardApi.opportunityStats({ dateFrom: dateRange.dateFrom, dateTo: dateRange.dateTo }).then(r => r.data),
    staleTime: 60_000,
  });

  const { data: followUpsData, isFetching: ff, isLoading: ffInit, refetch: r3 } = useQuery({
    queryKey: ['follow-ups-dashboard', refreshKey],
    queryFn: () => leadsApi.followUpsFeed({ page: 1, pageSize: 20 }).then(r => r.data),
    staleTime: 60_000,
  });

  const { data: customerSummary, isFetching: cs, isLoading: csInit, refetch: r4 } = useQuery({
    queryKey: ['customers-summary', refreshKey],
    queryFn: () => customersApi.summary().then(r => r.data),
    staleTime: 60_000,
  });

  // Real, server-computed per-stage counts + recent leads (date-range aware)
  // — replaces the old client-filtered flat 20-item fetch, which only ever
  // reflected whichever 20 leads happened to be most recent, not true
  // per-stage totals.
  const { data: journeySummary, isFetching: js, isLoading: jsInit, refetch: r5 } = useQuery({
    queryKey: ['lead-journey-summary', refreshKey, dateRange],
    queryFn: () => leadsApi.journeySummary({ dateFrom: dateRange.dateFrom, dateTo: dateRange.dateTo }).then(r => r.data),
    staleTime: 60_000,
  });

  const { data: teamPerformanceData, isFetching: tp, refetch: r6 } = useQuery({
    queryKey: ['team-performance', refreshKey, dateRange],
    queryFn: () => leadsApi.teamPerformance({ dateFrom: dateRange.dateFrom, dateTo: dateRange.dateTo }).then(r => r.data),
    staleTime: 60_000,
    enabled: isManager,
  });

  const { data: userDirectory } = useQuery({
    queryKey: ['user-directory'],
    queryFn: () => identityApi.userDirectory().then(r => r.data),
    staleTime: 5 * 60_000,
    enabled: isManager,
  });
  const nameFor = useCallback(
    (ownerId: string) => userDirectory?.find(u => u.id === ownerId)?.name ?? ownerId,
    [userDirectory],
  );

  const isInitialLoad = ofInit || ffInit || csInit || jsInit;
  const refreshing = !isInitialLoad && (of_ || ff || cs || js || (isManager && tp));
  const onRefresh = () => { setRefreshKey(k => k + 1); r2(); r3(); r4(); r5(); if (isManager) r6(); };

  useFocusEffect(
    useCallback(() => { r2(); r3(); r4(); r5(); if (isManager) r6(); }, [r2, r3, r4, r5, r6, isManager]),
  );

  const name = user?.name?.split(' ')[0] ?? 'there';

  const totalFollowUps = followUpsData?.total ?? 0;
  const totalCustomers = customerSummary?.total ?? 0;
  const pipelineValue = oppData?.pipelineValue;
  const stages: JourneyStageSummary[] = journeySummary?.stages ?? [];
  const totalLeads = journeySummary?.total ?? 0;

  const allFollowUps = followUpsData?.items ?? [];
  const overdueFollowUps = allFollowUps.filter(item => isOverdue(item.nextActionAt) && !isDueToday(item.nextActionAt));
  const todayFollowUps = allFollowUps.filter(item => isDueToday(item.nextActionAt));
  const upcomingFollowUps = allFollowUps.filter(item => isWithinNextWeek(item.nextActionAt) && !isDueToday(item.nextActionAt) && !isOverdue(item.nextActionAt));

  const goLeads = (filter?: string, ownerId?: string) =>
    navigation.navigate('SalesTabs', {
      screen: 'Leads',
      params: filter || ownerId ? { filter, ownerId } : undefined,
    });

  return (
    <Screen edges={['left', 'right']}>
      <ScreenHeader name={name} onBellPress={() => navigation.navigate('Notifications')} onCreate={canCreate ? () => navigation.navigate('LeadCreate') : undefined} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={st.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} colors={[theme.colors.primary]} />}
      >
        {isInitialLoad ? <SkeletonScreen /> : (
          <>
            {/* Time-range filter */}
            <View style={st.filterWrap}>
              <DateRangeFilter value={dateRange} onChange={setDateRange} />
            </View>

            {/* KPIs: pipeline on top, three counts below — all left-aligned */}
            <View style={[st.kpiCard, { backgroundColor: theme.colors.surface }]}>
              <AppText style={st.kpiLabel} color={theme.colors.textMuted}>Pipeline value</AppText>
              <View style={st.kpiValueRow}>
                <AppText style={st.kpiBig} color={theme.colors.text}>{formatPipeline(pipelineValue)}</AppText>
                {pipelineValue && pipelineValue >= 1e3 ? (
                  <AppText style={st.kpiExact} color={theme.colors.textMuted} numberOfLines={1}>
                    ₹{pipelineValue.toLocaleString('en-IN')}
                  </AppText>
                ) : null}
              </View>
              <View style={[st.kpiStrip, { borderTopColor: theme.colors.divider }]}>
                {[
                  { label: 'Leads', value: totalLeads, onPress: () => goLeads() },
                  { label: 'Follow-ups', value: totalFollowUps, onPress: () => navigation.navigate('SalesTabs', { screen: 'Activities' }) },
                  { label: 'Customers', value: totalCustomers, onPress: undefined },
                ].map((k, i) => (
                  <TouchableOpacity
                    key={k.label}
                    onPress={k.onPress}
                    disabled={!k.onPress}
                    activeOpacity={0.6}
                    style={[st.kpiCell, i > 0 && { borderLeftColor: theme.colors.divider, borderLeftWidth: StyleSheet.hairlineWidth }]}
                  >
                    <AppText style={st.kpiLabel} color={theme.colors.textMuted}>{k.label}</AppText>
                    <AppText style={st.kpiValue} color={theme.colors.text}>{k.value.toLocaleString('en-IN')}</AppText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* 7-stage Lead Journey breakdown */}
            {stages.map(stage => {
              if (stage.recentLeads.length === 0) return null;
              const meta = STAGE_META[stage.stage];
              return (
                <View key={stage.stage} style={st.section}>
                  <SectionHeader
                    title={meta.label}
                    count={stage.count}
                    tone={meta.tone}
                    onViewAll={() => goLeads(stage.stage)}
                  />
                  <Group>
                    {stage.recentLeads.slice(0, 3).map(lead => (
                      <LeadRow
                        key={lead.id}
                        lead={lead}
                        tone={meta.tone}
                        onPress={() => canCreate && (lead.currentStep ?? 3) < 3
                          ? navigation.navigate('LeadCreate', { resumeLeadId: lead.id })
                          : navigation.navigate('LeadDetail', { id: lead.id })}
                      />
                    ))}
                  </Group>
                </View>
              );
            })}

            {/* Team performance (managers/admins only) */}
            {isManager && teamPerformanceData && teamPerformanceData.length > 0 && (
              <View style={st.section}>
                <SectionHeader title="Team performance" count={teamPerformanceData.length} tone="primary" />
                <Group>
                  {teamPerformanceData.map(row => (
                    <TeamPerformanceRowCard
                      key={row.ownerId}
                      row={row}
                      name={nameFor(row.ownerId)}
                      onPress={() => goLeads(undefined, row.ownerId)}
                    />
                  ))}
                </Group>
              </View>
            )}

            {/* Overdue */}
            {overdueFollowUps.length > 0 && (
              <View style={st.section}>
                <SectionHeader title="Overdue" count={overdueFollowUps.length} tone="error" />
                <Group>
                  {overdueFollowUps.slice(0, 3).map((item: FollowUp) => (
                    <FollowUpRow key={item.id} item={item} onPress={() => item.lead && navigation.navigate('LeadDetail', { id: item.lead.id })} />
                  ))}
                </Group>
              </View>
            )}

            {/* Today's follow-ups */}
            {todayFollowUps.length > 0 && (
              <View style={st.section}>
                <SectionHeader title="Due today" count={todayFollowUps.length} tone="warning" />
                <Group>
                  {todayFollowUps.slice(0, 4).map((item: FollowUp) => (
                    <FollowUpRow key={item.id} item={item} onPress={() => item.lead && navigation.navigate('LeadDetail', { id: item.lead.id })} />
                  ))}
                </Group>
              </View>
            )}

            {/* Upcoming */}
            {upcomingFollowUps.length > 0 && (
              <View style={st.section}>
                <SectionHeader title="This week" count={upcomingFollowUps.length} tone="info" />
                <Group>
                  {upcomingFollowUps.slice(0, 4).map((item: FollowUp) => (
                    <FollowUpRow key={item.id} item={item} onPress={() => item.lead && navigation.navigate('LeadDetail', { id: item.lead.id })} />
                  ))}
                </Group>
              </View>
            )}

            {/* Empty */}
            {totalLeads === 0 && allFollowUps.length === 0 && (
              <View style={[st.emptyCard, { backgroundColor: theme.colors.surface }]}>
                <View style={[st.emptyIcon, { backgroundColor: theme.colors.surfaceMuted }]}>
                  <CalendarCheck size={20} color={theme.colors.textMuted} strokeWidth={2} />
                </View>
                <AppText style={st.emptyTitle} color={theme.colors.text}>No leads or follow-ups yet</AppText>
                <AppText style={st.emptyText} color={theme.colors.textMuted}>Leads you create show up here by stage.</AppText>
                {canCreate && (
                  <TouchableOpacity onPress={() => navigation.navigate('LeadCreate')} style={[st.emptyBtn, { backgroundColor: theme.colors.primary }]} activeOpacity={0.8}>
                    <Plus size={16} color={theme.colors.onPrimary} strokeWidth={2.25} />
                    <AppText style={st.emptyBtnText} color={theme.colors.onPrimary}>New lead</AppText>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const st = StyleSheet.create({
  screenHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 10 },
  headerText: { flex: 1, minWidth: 0 },
  headerDate: { fontSize: 12, lineHeight: 16, fontFamily: 'Inter-Medium' },
  headerName: { fontSize: 18, lineHeight: 24, fontFamily: 'Inter-SemiBold' },
  headerBtn: { width: 40, height: 40, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingBottom: 32 },

  filterWrap: { paddingHorizontal: 16, marginTop: 16 },

  kpiCard: { marginHorizontal: 16, marginTop: 12, borderRadius: 8, paddingTop: 14 },
  kpiValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, paddingHorizontal: 16, marginTop: 2 },
  kpiLabel: { fontSize: 12, lineHeight: 16, fontFamily: 'Inter-Medium', paddingHorizontal: 16 },
  kpiBig: { fontSize: 26, lineHeight: 32, fontFamily: 'Inter-Bold', fontVariant: ['tabular-nums'] },
  kpiExact: { flexShrink: 1, fontSize: 12, lineHeight: 16, fontFamily: 'Inter-Regular', fontVariant: ['tabular-nums'] },
  kpiStrip: { flexDirection: 'row', marginTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  kpiCell: { flex: 1, paddingVertical: 12 },
  kpiValue: { fontSize: 18, lineHeight: 24, fontFamily: 'Inter-SemiBold', paddingHorizontal: 16, marginTop: 2, fontVariant: ['tabular-nums'] },

  section: { marginTop: 24, paddingHorizontal: 16 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, paddingHorizontal: 2 },
  sectionLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionDot: { width: 8, height: 8, borderRadius: 4 },
  sectionTitle: { fontSize: 15, lineHeight: 20, fontFamily: 'Inter-SemiBold' },
  sectionCount: { fontSize: 13, lineHeight: 20, fontFamily: 'Inter-Medium', fontVariant: ['tabular-nums'] },
  viewAll: { fontSize: 13, lineHeight: 20, fontFamily: 'Inter-SemiBold' },

  group: { borderRadius: 8, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 60 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 60, paddingVertical: 10 },
  rowIcon: { width: 32, height: 32, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 15, lineHeight: 20, fontFamily: 'Inter-Medium' },
  rowMeta: { fontSize: 13, lineHeight: 18, fontFamily: 'Inter-Regular', marginTop: 1 },
  rowRight: { fontSize: 12, lineHeight: 16, fontFamily: 'Inter-Medium', fontVariant: ['tabular-nums'] },
  avatar: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 12, lineHeight: 16, fontFamily: 'Inter-SemiBold' },

  mt6: { marginTop: 6 },
  mb8: { marginBottom: 8 },

  emptyCard: { margin: 16, marginTop: 24, borderRadius: 8, paddingVertical: 24, paddingHorizontal: 16, alignItems: 'center' },
  emptyIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyTitle: { fontSize: 15, lineHeight: 20, fontFamily: 'Inter-SemiBold' },
  emptyText: { fontSize: 13, lineHeight: 18, fontFamily: 'Inter-Regular', marginTop: 4, textAlign: 'center' },
  emptyBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 6, marginTop: 16 },
  emptyBtnText: { fontSize: 13, lineHeight: 18, fontFamily: 'Inter-SemiBold' },
});
