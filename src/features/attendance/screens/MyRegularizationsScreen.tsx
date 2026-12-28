import React from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import { ATTENDANCE_KEYS, RegularizationRequest, attendanceApi, formatTime } from '@/services/api/attendance.api';
import { apiErrorMessage } from '@/services/api/hrms.api';
import { StackHeader } from '@/features/attendance/components/StackHeader';
import { toast } from '@/components/feedback/Toast';
import { SkeletonList } from '@/components/feedback';

export function statusPill(status: RegularizationRequest['status'], theme: ReturnType<typeof useTheme>) {
  if (status === 'APPROVED') return { bg: theme.colors.successLight, fg: theme.colors.success };
  if (status === 'REJECTED') return { bg: theme.colors.errorLight, fg: theme.colors.error };
  if (status === 'PENDING') return { bg: theme.colors.warningLight, fg: theme.colors.warning };
  return { bg: theme.colors.surfaceAlt, fg: theme.colors.textMuted };
}

export const dayLabel = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'UTC' });

export function MyRegularizationsScreen() {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: ATTENDANCE_KEYS.mine, queryFn: () => attendanceApi.myRegularizations().then(r => r.data) });
  const cancel = useMutation({
    mutationFn: (id: string) => attendanceApi.decide(id, 'cancel'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ATTENDANCE_KEYS.root }),
    onError: err => toast.error("Couldn't cancel", apiErrorMessage(err, 'Please try again.')),
  });

  return (
    <Screen edges={['left', 'right']}>
      <StackHeader title="My corrections" />
      {list.isLoading ? (
        <SkeletonList count={5} avatar={false} lines={3} style={styles.list} />
      ) : (
        <FlatList showsVerticalScrollIndicator={false}
          data={list.data ?? []}
          keyExtractor={r => r.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={list.isRefetching} onRefresh={() => { list.refetch(); }} tintColor={theme.colors.primary} />}
          ListEmptyComponent={<AppText style={styles.empty} color={theme.colors.textMuted}>No correction requests yet.</AppText>}
          renderItem={({ item: r }) => {
            const pill = statusPill(r.status, theme);
            return (
              <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
                <View style={styles.rowBetween}>
                  <AppText style={styles.title} color={theme.colors.text}>
                    {dayLabel(r.workDate)} · {formatTime(r.requestedInAt)}–{formatTime(r.requestedOutAt)}
                  </AppText>
                  <View style={[styles.pill, { backgroundColor: pill.bg }]}>
                    <AppText style={styles.pillText} color={pill.fg}>{r.status.charAt(0) + r.status.slice(1).toLowerCase()}</AppText>
                  </View>
                </View>
                <AppText style={styles.reason} color={theme.colors.textSecondary}>{r.reason}</AppText>
                <AppText style={styles.meta} color={theme.colors.textMuted}>
                  {r.status === 'PENDING' ? `Waiting for ${r.approverName ?? 'HR'}` : r.decidedByName ? `By ${r.decidedByName}${r.decisionRemark ? ` — “${r.decisionRemark}”` : ''}` : ''}
                </AppText>
                {r.status === 'PENDING' ? (
                  <TouchableOpacity
                    onPress={() => Alert.alert('Cancel request?', undefined, [{ text: 'Keep', style: 'cancel' }, { text: 'Cancel request', style: 'destructive', onPress: () => cancel.mutate(r.id) }])}
                    style={[styles.btn, { borderColor: theme.colors.border }]}
                  >
                    <AppText style={styles.btnText} color={theme.colors.text}>Cancel</AppText>
                  </TouchableOpacity>
                ) : null}
              </View>
            );
          }}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 16, gap: 12, paddingBottom: 40 },
  empty: { textAlign: 'center', marginTop: 40, fontSize: 14 },
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1, fontSize: 14, fontFamily: 'Inter-SemiBold' },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  pillText: { fontSize: 11, fontFamily: 'Inter-SemiBold' },
  reason: { fontSize: 13, fontFamily: 'Inter-Regular' },
  meta: { fontSize: 12, fontFamily: 'Inter-Regular' },
  btn: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6, marginTop: 4 },
  btnText: { fontSize: 12, fontFamily: 'Inter-Medium' },
});
