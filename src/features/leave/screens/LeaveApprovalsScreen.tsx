import React, { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, RefreshControl, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Users } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import { apiErrorMessage } from '@/services/api/hrms.api';
import { CompOffClaim, LEAVE_KEYS, LeaveInboxItem, daysWord, formatDays, leaveApi, prettyDate } from '@/services/api/leave.api';
import { StackHeader } from '@/features/attendance/components/StackHeader';
import { TypeDot, statusLine } from '@/features/leave/components/LeaveBits';
import { toast } from '@/components/feedback/Toast';
import { ExpandableText } from '@/components/common/ExpandableText';
import { SkeletonList } from '@/components/feedback';

type Row = { kind: 'leave'; item: LeaveInboxItem } | { kind: 'compoff'; item: CompOffClaim };

// Manager / HR inbox: approve or reject leave and comp-off claims.
export function LeaveApprovalsScreen() {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const inbox = useQuery({ queryKey: LEAVE_KEYS.inbox, queryFn: () => leaveApi.inbox('PENDING').then(r => r.data) });
  const [busyId, setBusyId] = useState<string | null>(null);
  const decide = useMutation({
    mutationFn: async ({ row, action, remark }: { row: Row; action: 'approve' | 'reject'; remark?: string }): Promise<string> =>
      row.kind === 'leave'
        ? (await leaveApi.decide(row.item.id, action, remark)).data.status
        : (await leaveApi.decideCompOff(row.item.id, action, remark)).data.status,
    onMutate: ({ row }) => setBusyId(row.item.id),
    onSettled: () => setBusyId(null),
    onSuccess: async (status, { action }) => {
      await queryClient.invalidateQueries({ queryKey: LEAVE_KEYS.root });
      toast.success(action === 'approve' ? (status === 'PENDING_HR' ? 'Approved — sent to HR' : 'Approved') : 'Rejected');
    },
    onError: error => toast.error("Couldn't save", apiErrorMessage(error, 'Try again.')),
  });

  const rows: Row[] = [
    ...(inbox.data?.leaves ?? []).filter(l => l.canAct).map(item => ({ kind: 'leave' as const, item })),
    ...(inbox.data?.compOffs ?? []).filter(c => c.canAct).map(item => ({ kind: 'compoff' as const, item })),
  ];

  function reject(row: Row) {
    Alert.prompt
      ? Alert.prompt('Reject', 'Reason (shared with the employee)', remark => decide.mutate({ row, action: 'reject', remark }))
      : Alert.alert('Reject this request?', undefined, [
          { text: 'Back', style: 'cancel' },
          { text: 'Reject', style: 'destructive', onPress: () => decide.mutate({ row, action: 'reject', remark: 'Rejected from the mobile app' }) },
        ]);
  }

  return (
    <Screen edges={['left', 'right']}>
      <StackHeader title="Leave approvals" />
      {inbox.isLoading ? (
        <SkeletonList count={5} lines={3} style={styles.list} />
      ) : (
        <FlatList showsVerticalScrollIndicator={false}
          data={rows}
          keyExtractor={r => r.item.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={inbox.isRefetching} onRefresh={() => { inbox.refetch(); }} tintColor={theme.colors.primary} />}
          ListEmptyComponent={<AppText style={styles.empty} color={theme.colors.textMuted}>Nothing waiting for you.</AppText>}
          renderItem={({ item: row }) => (
            <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              {row.kind === 'leave' ? (
                <>
                  <View style={styles.rowBetween}>
                    <AppText style={styles.name} color={theme.colors.text}>{row.item.employee.name}</AppText>
                    <TypeDot color={row.item.leaveType.color} label={row.item.leaveType.code} />
                  </View>
                  <AppText style={styles.title} color={theme.colors.text}>{row.item.dateLabel}</AppText>
                  <AppText style={styles.small} color={theme.colors.textMuted}>
                    {daysWord(row.item.days)}
                    {row.item.balance ? ` · balance ${formatDays(row.item.balance.available + row.item.days)} → ${formatDays(row.item.balance.available)}` : ''}
                  </AppText>
                  <ExpandableText text={`“${row.item.reason}”`} style={styles.reason} color={theme.colors.textSecondary} />
                  {row.item.teamOverlap.length ? (
                    <View style={styles.overlap}>
                      <Users size={13} color={theme.colors.warning} />
                      <AppText style={styles.small} color={theme.colors.warning}>Also away: {row.item.teamOverlap.map(o => o.name).join(', ')}</AppText>
                    </View>
                  ) : null}
                  <AppText style={styles.small} color={theme.colors.textMuted} numberOfLines={1}>{statusLine(row.item)}</AppText>
                </>
              ) : (
                <>
                  <View style={styles.rowBetween}>
                    <AppText style={styles.name} color={theme.colors.text}>{row.item.employee.name}</AppText>
                    <TypeDot color="#F59E0B" label="COMP-OFF" />
                  </View>
                  <AppText style={styles.title} color={theme.colors.text}>Worked on {prettyDate(row.item.workDate)}</AppText>
                  <AppText style={styles.small} color={theme.colors.textMuted}>Earns {daysWord(row.item.days)}</AppText>
                  <AppText style={styles.reason} color={theme.colors.textSecondary}>“{row.item.reason}”</AppText>
                </>
              )}
              <View style={styles.actions}>
                <TouchableOpacity disabled={busyId === row.item.id} onPress={() => reject(row)} style={[styles.btn, { borderColor: theme.colors.border }]}>
                  <AppText style={styles.btnText} color={theme.colors.error}>Reject</AppText>
                </TouchableOpacity>
                <TouchableOpacity disabled={busyId === row.item.id} onPress={() => decide.mutate({ row, action: 'approve' })} style={[styles.btn, { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }]}>
                  {busyId === row.item.id ? <ActivityIndicator color="#FFF" /> : <AppText style={styles.btnText} color="#FFF">Approve</AppText>}
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 14, gap: 8, paddingBottom: 40 },
  empty: { textAlign: 'center', marginTop: 40, fontSize: 14, fontFamily: 'Inter-Regular' },
  card: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, gap: 2 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { fontSize: 14, fontFamily: 'Inter-Bold' },
  title: { fontSize: 14, fontFamily: 'Inter-SemiBold', marginTop: 2 },
  small: { fontSize: 12, fontFamily: 'Inter-Regular' },
  reason: { fontSize: 13, fontFamily: 'Inter-Regular', marginVertical: 2 },
  overlap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 6 },
  btn: { flex: 1, height: 34, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 13, fontFamily: 'Inter-SemiBold' },
});
