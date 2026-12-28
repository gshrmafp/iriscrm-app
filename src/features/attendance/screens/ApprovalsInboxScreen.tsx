import React from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import { ATTENDANCE_KEYS, attendanceApi, formatDuration, formatTime } from '@/services/api/attendance.api';
import { apiErrorMessage } from '@/services/api/hrms.api';
import { StackHeader } from '@/features/attendance/components/StackHeader';
import { dayLabel } from './MyRegularizationsScreen';
import { toast } from '@/components/feedback/Toast';
import { SkeletonList } from '@/components/feedback';

export function ApprovalsInboxScreen() {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const inbox = useQuery({ queryKey: ATTENDANCE_KEYS.inbox, queryFn: () => attendanceApi.inbox().then(r => r.data) });
  const decide = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'approve' | 'reject' }) => attendanceApi.decide(id, action),
    onSuccess: (_d, v) => {
      queryClient.invalidateQueries({ queryKey: ATTENDANCE_KEYS.root });
      toast.success(v.action === 'approve' ? 'Approved' : 'Rejected', v.action === 'approve' ? 'The day has been recalculated.' : 'The employee has been told.');
    },
    onError: err => toast.error("Couldn't save", apiErrorMessage(err, 'Please try again.')),
  });

  return (
    <Screen edges={['left', 'right']}>
      <StackHeader title="Approvals" />
      {inbox.isLoading ? (
        <SkeletonList count={5} avatar lines={3} style={styles.list} />
      ) : (
        <FlatList showsVerticalScrollIndicator={false}
          data={inbox.data ?? []}
          keyExtractor={r => r.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={inbox.isRefetching} onRefresh={() => { inbox.refetch(); }} tintColor={theme.colors.primary} />}
          ListEmptyComponent={<AppText style={styles.empty} color={theme.colors.textMuted}>Nothing waiting for you.</AppText>}
          renderItem={({ item: r }) => (
            <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              <AppText style={styles.title} color={theme.colors.text}>{r.employee?.user.name ?? 'Employee'}</AppText>
              <AppText style={styles.meta} color={theme.colors.textMuted}>
                {dayLabel(r.workDate)} · {formatTime(r.requestedInAt)}–{formatTime(r.requestedOutAt)} (
                {formatDuration((new Date(r.requestedOutAt).getTime() - new Date(r.requestedInAt).getTime()) / 60000)})
              </AppText>
              <AppText style={styles.reason} color={theme.colors.textSecondary}>“{r.reason}”</AppText>
              <View style={styles.actions}>
                <TouchableOpacity
                  disabled={decide.isPending}
                  onPress={() => Alert.alert('Reject this correction?', undefined, [{ text: 'Back', style: 'cancel' }, { text: 'Reject', style: 'destructive', onPress: () => decide.mutate({ id: r.id, action: 'reject' }) }])}
                  style={[styles.btn, { borderColor: theme.colors.border }]}
                >
                  <AppText style={styles.btnText} color={theme.colors.error}>Reject</AppText>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={decide.isPending}
                  onPress={() => decide.mutate({ id: r.id, action: 'approve' })}
                  style={[styles.btn, { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }]}
                >
                  <AppText style={styles.btnText} color="#FFF">Approve</AppText>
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
  list: { padding: 16, gap: 12, paddingBottom: 40 },
  empty: { textAlign: 'center', marginTop: 40, fontSize: 14 },
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 6 },
  title: { fontSize: 15, fontFamily: 'Inter-SemiBold' },
  meta: { fontSize: 12, fontFamily: 'Inter-Regular' },
  reason: { fontSize: 13, fontFamily: 'Inter-Regular' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 6 },
  btn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 8 },
  btnText: { fontSize: 13, fontFamily: 'Inter-SemiBold' },
});
