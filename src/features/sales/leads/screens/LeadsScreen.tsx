import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  FlatList,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  TextStyle,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useInfiniteQuery, keepPreviousData } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Search, Plus } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import { DrawerMenuButton } from '@/features/attendance/components/DrawerMenuButton';
import { NotificationBell } from '@/components/common/NotificationBell';
import { SkeletonLeadCard, EmptyState } from '@/components/feedback';
import { useDebounceSearch } from '@/hooks/useDebounceSearch';
import { useMyPermissions } from '@/hooks/useMyPermissions';
import { SalesStackParamList, SalesTabParamList } from '@/features/sales/navigation/types';
import { leadsApi, Lead } from '@/services/api/leads.api';

type Nav = NativeStackNavigationProp<SalesStackParamList>;

const PAGE_SIZE = 20;

type Tone = 'info' | 'success' | 'warning' | 'error' | 'purple' | 'neutral';

const STATUS_BADGE: Record<string, { label: string; tone: Tone }> = {
  NEW:       { label: 'New',       tone: 'info' },
  QUALIFIED: { label: 'Qualified', tone: 'success' },
  LOST:      { label: 'Lost',      tone: 'error' },
};

const OPPORTUNITY_STAGE_BADGE: Record<string, { label: string; tone: Tone }> = {
  QUOTATION:      { label: 'Quotation', tone: 'warning' },
  FOLLOWUP:       { label: 'Quotation', tone: 'warning' },
  MEETING:        { label: 'Meeting',   tone: 'purple' },
  PURCHASE_ORDER: { label: 'PO',        tone: 'success' },
  LOST:           { label: 'Lost',      tone: 'error' },
};

const STEP_LABELS = ['Site Visit', 'Contact', 'Qualify'];

type FilterTab = {
  key: string;
  label: string;
  // Composite "Lead Journey" stage filter — one of the 7 canonical values
  // (see leads.api.ts's LeadStageFilter). Folds status/currentStep and
  // Opportunity.stage the same way the backend's buildStageWhere() does.
  stage?: string;
  isDraft?: boolean;
};

const FILTER_TABS: FilterTab[] = [
  { key: 'all',       label: 'All' },
  { key: 'draft',     label: 'Drafts',    isDraft: true },
  { key: 'new_lead',  label: 'New Visit', stage: 'NEW_LEAD' },
  { key: 'contacted', label: 'Contacted', stage: 'CONTACTED' },
  { key: 'qualified', label: 'Qualified', stage: 'QUALIFIED' },
  { key: 'quotation', label: 'Quotation', stage: 'QUOTATION' },
  { key: 'meeting',   label: 'Meeting',   stage: 'MEETING' },
  { key: 'po',        label: 'PO',        stage: 'PURCHASE_ORDER' },
  { key: 'lost',      label: 'Lost',      stage: 'LOST' },
];

function useToneColors() {
  const c = useTheme().colors;
  return (tone: Tone) => ({
    info:    { fg: c.info,        bg: c.infoBg },
    success: { fg: c.success,     bg: c.successBg },
    warning: { fg: c.warningText, bg: c.warningBg },
    error:   { fg: c.error,       bg: c.errorBg },
    purple:  { fg: c.purple,      bg: c.purpleBg },
    neutral: { fg: c.textSecondary, bg: c.surfaceMuted },
  }[tone]);
}

/**
 * Unfinished wizard lead. A lead that already has an opportunity or was marked
 * lost is treated by its stage instead, even if its steps were never finished
 * (older/imported records).
 */
function isDraftLead(item: Lead): boolean {
  return (item.currentStep ?? 3) < 3 && !item.opportunity && item.status !== 'LOST';
}

function initials(name: string): string {
  return name.split(' ').filter(Boolean).slice(0, 2).map(w => w[0] ?? '').join('').toUpperCase() || '?';
}

function formatDealValue(val?: number): string | null {
  if (!val) return null;
  return `₹${val.toLocaleString('en-IN')}`;
}

function timeAgoLabel(dateStr?: string): string {
  if (!dateStr) return '';
  const ms = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/** Thin 3-segment bar for unfinished leads: completed steps filled, the rest muted. */
function DraftProgress({ step }: { step: number }) {
  const theme = useTheme();
  const done = Math.max(0, Math.min(3, step));
  const next = STEP_LABELS[done] ?? STEP_LABELS[2];
  return (
    <View style={styles.progressWrap}>
      <View style={styles.progressBar}>
        {STEP_LABELS.map((_, i) => (
          <View
            key={i}
            style={[styles.progressSeg, { backgroundColor: i < done ? theme.colors.primary : theme.colors.surfaceMuted }]}
          />
        ))}
      </View>
      <AppText style={styles.progressText} color={theme.colors.textMuted}>
        {done} of 3 done · {next} pending
      </AppText>
    </View>
  );
}

function LeadCard({ item, onPress }: { item: Lead; onPress: () => void }) {
  const theme = useTheme();
  const tones = useToneColors();
  const isDraft = isDraftLead(item);
  const displayName = item.contactName || item.companyName || 'Unknown';
  const company = item.contactName ? item.companyName : undefined;
  const badge = isDraft
    ? { label: 'Draft', tone: 'warning' as Tone }
    : item.opportunity
      ? OPPORTUNITY_STAGE_BADGE[item.opportunity.stage] ?? { label: item.opportunity.stage, tone: 'neutral' as Tone }
      : STATUS_BADGE[item.status] ?? { label: item.status, tone: 'neutral' as Tone };
  const badgeColors = tones(badge.tone);
  const age = timeAgoLabel(item.updatedAt || item.createdAt);
  const value = item.opportunity ? formatDealValue(Number(item.opportunity.value)) : null;

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`${displayName}${company ? `, ${company}` : ''}, ${badge.label}, ${item.refNo}`}
      style={[styles.leadCard, { backgroundColor: theme.colors.surface }]}
    >
      <View style={styles.leadTopRow}>
        <View style={[styles.leadAvatar, { backgroundColor: theme.colors.primarySubtle }]}>
          <AppText style={styles.leadAvatarText} color={theme.colors.primary}>{initials(displayName)}</AppText>
        </View>
        <View style={styles.leadTitleCol}>
          <AppText style={styles.leadName} color={theme.colors.text} numberOfLines={1}>
            {displayName}
          </AppText>
          {company ? (
            <AppText style={styles.leadCompany} color={theme.colors.textSecondary} numberOfLines={1}>
              {company}
            </AppText>
          ) : null}
        </View>
        <View style={[styles.statusBadge, { backgroundColor: badgeColors.bg }]}>
          <AppText style={styles.statusBadgeText} color={badgeColors.fg}>{badge.label}</AppText>
        </View>
      </View>

      {isDraft ? (
        <DraftProgress step={(item.currentStep ?? 1)} />
      ) : item.discussionNote ? (
        <AppText style={styles.leadNote} color={theme.colors.textMuted} numberOfLines={1}>
          {item.discussionNote}
        </AppText>
      ) : null}

      <View style={[styles.leadMetaRow, { borderTopColor: theme.colors.divider }]}>
        <AppText style={styles.leadMeta} color={theme.colors.textMuted} numberOfLines={1}>
          <AppText style={styles.leadRef} color={theme.colors.textSecondary}>{item.refNo}</AppText>
          {age ? `  ·  Updated ${age}` : ''}
        </AppText>
        {value ? (
          <AppText style={styles.dealValue} color={theme.colors.text}>{value}</AppText>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

export function LeadsScreen() {
  const theme = useTheme();
  // Every lead write (create, wizard steps, follow-ups) needs sales.lead.create;
  // without it (e.g. Auditor) the list is read-only.
  const canCreate = useMyPermissions().has('sales.lead.create');
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<SalesTabParamList, 'Leads'>>();
  const insets = useSafeAreaInsets();
  const { value: search, debouncedValue: debouncedSearch, onChange: handleSearch } = useDebounceSearch();

  // Accepts either a tab's own key (old callers, e.g. 'draft'/'qualified')
  // or one of the 7 canonical stage values directly (e.g. 'QUOTATION',
  // matching leadsApi's LeadStageFilter) so the Dashboard's per-stage
  // "View all" links can pass journeySummary's own stage strings unchanged.
  function findFilterTab(value: string): FilterTab | undefined {
    return FILTER_TABS.find(f => f.key === value || f.stage === value);
  }

  const initialFilter = route.params?.filter
    ? findFilterTab(route.params.filter) ?? FILTER_TABS[0]
    : FILTER_TABS[0];
  const [activeFilter, setActiveFilter] = useState<FilterTab>(initialFilter);
  const ownerId = route.params?.ownerId;

  // Keep the selected filter chip fully in view (it may start off-screen when
  // the Dashboard deep-links to a later stage such as PO or Lost).
  const chipScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const chipX = useRef<Record<string, number>>({});
  useEffect(() => {
    const x = chipX.current[activeFilter.key];
    if (x !== undefined) chipScrollRef.current?.scrollTo({ x: Math.max(0, x - 48), animated: true });
  }, [activeFilter.key]);

  useEffect(() => {
    if (route.params?.filter) {
      const matched = findFilterTab(route.params.filter);
      if (matched) setActiveFilter(matched);
    }
  }, [route.params?.filter]);

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, isError, refetch, isPlaceholderData } =
    useInfiniteQuery({
      queryKey: ['leads', debouncedSearch, activeFilter.key, ownerId],
      queryFn: ({ pageParam }) =>
        leadsApi.list({
          page: pageParam as number,
          pageSize: PAGE_SIZE,
          search: debouncedSearch || undefined,
          // Drafts (currentStep < 3) aren't one of the 7 canonical stages —
          // narrow server-side via status=NEW (every draft is status NEW)
          // and finish the currentStep<3 cut client-side, same as before.
          status: activeFilter.isDraft ? 'NEW' : undefined,
          stage: activeFilter.isDraft ? undefined : activeFilter.stage,
          ownerId,
        }).then(r => r.data),
      initialPageParam: 1,
      getNextPageParam: (lastPage) => {
        const fetched = lastPage.page * lastPage.pageSize;
        return fetched < lastPage.total ? lastPage.page + 1 : undefined;
      },
      refetchOnMount: 'always',
      // Typing a search or switching a filter keeps the current list on screen
      // (dimmed) until the new results arrive, instead of flashing skeletons.
      placeholderData: keepPreviousData,
    });

  const allLeads = data?.pages.flatMap(p => p.items) ?? [];
  // Client-side filter for drafts since backend doesn't have a draft status
  const leads = activeFilter.isDraft
    ? allLeads.filter(isDraftLead)
    : allLeads;
  const totalCount = activeFilter.isDraft ? leads.length : (data?.pages[0]?.total ?? 0);

  return (
    <Screen edges={['left', 'right']}>
      {/* Screen header */}
      <View style={[styles.header, { paddingTop: insets.top + 8, backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border }]}>
        <View style={styles.headerTop}>
          <DrawerMenuButton />
          <View style={{ flex: 1 }}>
            <AppText style={[styles.brandLabel, { color: theme.colors.primary }]}>IRIS CRM</AppText>
            <AppText style={styles.pageTitle} color={theme.colors.text}>Leads</AppText>
            <AppText style={styles.pageSubtitle} color={theme.colors.textMuted}>
              {totalCount > 0 ? `${totalCount} leads` : 'Your pipeline starts here'}
            </AppText>
          </View>
          <View style={styles.headerActions}>
            {canCreate && (
              <TouchableOpacity
                onPress={() => navigation.navigate('LeadCreate')}
                style={[styles.addBtn, { backgroundColor: theme.colors.primary }]}
                accessibilityRole="button"
                accessibilityLabel="New lead"
              >
                <Plus size={20} color="#FFF" strokeWidth={2.5} />
              </TouchableOpacity>
            )}
            <NotificationBell size={40} onPress={() => navigation.navigate('Notifications')} />
          </View>
        </View>

        {/* Search */}
        <View style={[styles.searchWrap, { backgroundColor: theme.colors.surfaceAlt, borderRadius: 12 }]}>
          <Search size={16} color={theme.colors.textMuted} style={{ marginRight: 8 }} />
          <TextInput
            value={search}
            onChangeText={handleSearch}
            placeholder="Search leads or companies"
            placeholderTextColor={theme.colors.textMuted}
            style={{ ...styles.searchInput, color: theme.colors.text } as TextStyle}
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
        </View>

        {/* Stage filter */}
        <ScrollView ref={chipScrollRef} horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterRow}>
          {FILTER_TABS.map(f => {
            const active = f.key === activeFilter.key;
            return (
              <TouchableOpacity
                key={f.key}
                onPress={() => setActiveFilter(f)}
                onLayout={e => {
                  chipX.current[f.key] = e.nativeEvent.layout.x;
                  if (active) chipScrollRef.current?.scrollTo({ x: Math.max(0, e.nativeEvent.layout.x - 48), animated: false });
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.chip, { backgroundColor: active ? theme.colors.primary : theme.colors.surfaceMuted }]}
              >
                <AppText
                  style={active ? styles.chipTextActive : styles.chipText}
                  color={active ? theme.colors.onPrimary : theme.colors.textSecondary}
                >
                  {f.label}
                </AppText>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* List */}
      {isLoading ? (
        <FlatList
          data={[1, 2, 3, 4, 5]}
          keyExtractor={i => String(i)}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          renderItem={() => <SkeletonLeadCard />}
        />
      ) : isError ? (
        <EmptyState title="Could not load leads" message="Check your connection" action={{ label: 'Retry', onPress: refetch }} />
      ) : (
        <FlatList
          data={leads}
          keyExtractor={item => item.id}
          style={isPlaceholderData ? styles.stale : undefined}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          onEndReached={() => hasNextPage && !isPlaceholderData && fetchNextPage()}
          onEndReachedThreshold={0.4}
          ListHeaderComponent={leads.length > 0 ? (
            <View style={styles.listHeader}>
              <AppText style={styles.listCount} color={theme.colors.textSecondary}>
                {activeFilter.key === 'all' ? 'All leads' : activeFilter.label}
              </AppText>
              <AppText style={styles.listSort} color={theme.colors.textMuted}>Sorted by last update</AppText>
            </View>
          ) : undefined}
          ListFooterComponent={isFetchingNextPage
            ? () => <View style={styles.footerLoader}><ActivityIndicator color={theme.colors.primary} size="small" /></View>
            : undefined}
          ListEmptyComponent={
            <EmptyState
              title={activeFilter.isDraft ? 'No draft leads' : 'No leads found'}
              message={debouncedSearch ? 'Try different search terms' : activeFilter.isDraft ? 'All your leads are complete' : canCreate ? 'Tap + to add your first lead' : 'Leads in your region show up here'}
            />
          }
          renderItem={({ item }) => (
            <LeadCard item={item} onPress={() => {
              if (canCreate && isDraftLead(item)) {
                navigation.navigate('LeadCreate', { resumeLeadId: item.id });
              } else {
                navigation.navigate('LeadDetail', { id: item.id });
              }
            }} />
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandLabel: {
    fontSize: 11,
    fontFamily: 'Inter-SemiBold',
    letterSpacing: 1.2,
    marginBottom: 2,
  },
  pageTitle: { fontSize: 28, fontFamily: 'Inter-Bold', lineHeight: 34 },
  pageSubtitle: { fontSize: 12, fontFamily: 'Inter-Regular', marginTop: 2 },
  headerActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  addBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  searchWrap: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, height: 44 },
  searchInput: { flex: 1, fontSize: 14, fontFamily: 'Inter-Regular', paddingVertical: 0 },
  filterScroll: { marginHorizontal: -16 },
  filterRow: { paddingHorizontal: 16, gap: 6 },
  chip: { height: 32, paddingHorizontal: 14, borderRadius: 8, justifyContent: 'center' },
  chipText: { fontSize: 13, fontFamily: 'Inter-Medium' },
  chipTextActive: { fontSize: 13, fontFamily: 'Inter-SemiBold' },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, paddingHorizontal: 2 },
  listCount: { fontSize: 12, fontFamily: 'Inter-SemiBold', letterSpacing: 0.3 },
  listSort: { fontSize: 12, fontFamily: 'Inter-Regular' },
  list: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24 },
  leadCard: { borderRadius: 12, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10, marginBottom: 8 },
  leadTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  leadAvatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  leadAvatarText: { fontSize: 13, fontFamily: 'Inter-SemiBold' },
  leadTitleCol: { flex: 1, minWidth: 0 },
  leadName: { fontSize: 15, lineHeight: 20, fontFamily: 'Inter-SemiBold' },
  leadCompany: { fontSize: 13, lineHeight: 18, fontFamily: 'Inter-Regular' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusBadgeText: { fontSize: 11, fontFamily: 'Inter-SemiBold', letterSpacing: 0.2 },
  leadNote: { fontSize: 13, lineHeight: 18, fontFamily: 'Inter-Regular', marginTop: 8, marginLeft: 46 },
  progressWrap: { marginTop: 8, marginLeft: 46, flexDirection: 'row', alignItems: 'center', gap: 10 },
  progressBar: { flexDirection: 'row', gap: 3, width: 66 },
  progressSeg: { flex: 1, height: 4, borderRadius: 2 },
  progressText: { flex: 1, fontSize: 12, fontFamily: 'Inter-Regular' },
  leadMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  leadMeta: { flex: 1, fontSize: 12, fontFamily: 'Inter-Regular' },
  leadRef: { fontSize: 12, fontFamily: 'Inter-Medium' },
  dealValue: { fontSize: 14, fontFamily: 'Inter-SemiBold' },
  footerLoader: { paddingVertical: 16, alignItems: 'center' },
  stale: { opacity: 0.5 },
});
