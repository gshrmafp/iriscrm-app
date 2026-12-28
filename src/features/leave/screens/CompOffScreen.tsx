import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import { apiErrorMessage } from '@/services/api/hrms.api';
import { formatDuration } from '@/services/api/attendance.api';
import { CompOffEligibleDay, LEAVE_KEYS, daysWord, leaveApi, prettyDate } from '@/services/api/leave.api';
import { StackHeader } from '@/features/attendance/components/StackHeader';
import { StatusPill } from '@/features/leave/components/LeaveBits';
import { toast } from '@/components/feedback/Toast';
import { SkeletonList } from '@/components/feedback';

export function CompOffScreen() {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const data = useQuery({ queryKey: LEAVE_KEYS.compOff, queryFn: () => leaveApi.compOff().then(r => r.data) });
  const [claiming, setClaiming] = useState<CompOffEligibleDay | null>(null);
  const [reason, setReason] = useState('');
  const claim = useMutation({
    mutationFn: () => leaveApi.claimCompOff({ workDate: claiming!.date, reason: reason.trim() }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: LEAVE_KEYS.root });
      setClaiming(null);
      setReason('');
      toast.success('Claim sent', 'Your manager will review it.');
    },
    onError: error => toast.error("Couldn't claim", apiErrorMessage(error, 'Try again.')),
  });

  return (
    <Screen edges={['left', 'right']}>
      <StackHeader title="Comp-off" />
      {data.isLoading || !data.data ? (
        <SkeletonList count={4} avatar="square" style={styles.scroll} />
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <AppText style={styles.section} color={theme.colors.text}>Off days you worked</AppText>
          {data.data.eligible.length === 0 ? (
            <View style={[styles.empty, { borderColor: theme.colors.border }]}>
              <AppText style={styles.small} color={theme.colors.textMuted}>Nothing to claim. Days you work on a weekly off or holiday show up here for 30 days.</AppText>
            </View>
          ) : (
            data.data.eligible.map(d => (
              <View key={d.date} style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: claiming?.date === d.date ? theme.colors.primary : theme.colors.border }]}>
                <View style={styles.row}>
                  <Briefcase size={16} color={theme.colors.textSecondary} />
                  <View style={styles.flex1}>
                    <AppText style={styles.title} color={theme.colors.text}>{prettyDate(d.date)}</AppText>
                    <AppText style={styles.small} color={theme.colors.textMuted}>
                      {d.reason === 'HOLIDAY' ? d.holidayName ?? 'Holiday' : 'Weekly off'} · worked {formatDuration(d.workedMinutes)}
                    </AppText>
                  </View>
                  {claiming?.date !== d.date ? (
                    <TouchableOpacity onPress={() => setClaiming(d)} style={[styles.claimBtn, { borderColor: theme.colors.primary }]}>
                      <AppText style={styles.claimText} color={theme.colors.primary}>Claim {daysWord(d.days)}</AppText>
                    </TouchableOpacity>
                  ) : null}
                </View>
                {claiming?.date === d.date ? (
                  <View style={styles.form}>
                    <TextInput
                      defaultValue={reason}
                      onChangeText={setReason}
                      placeholder="What did you work on?"
                      placeholderTextColor={theme.colors.textMuted}
                      maxLength={500}
                      style={[styles.input, { borderColor: theme.colors.border, color: theme.colors.text }]}
                    />
                    <TouchableOpacity disabled={reason.trim().length < 3 || claim.isPending} onPress={() => claim.mutate()} style={[styles.send, { backgroundColor: theme.colors.primary, opacity: reason.trim().length < 3 ? 0.5 : 1 }]}>
                      {claim.isPending ? <ActivityIndicator color="#FFF" /> : <AppText style={styles.claimText} color="#FFF">Send claim</AppText>}
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>
            ))
          )}

          <AppText style={styles.section} color={theme.colors.text}>Your claims</AppText>
          {data.data.claims.length === 0 ? (
            <AppText style={styles.small} color={theme.colors.textMuted}>No claims yet.</AppText>
          ) : (
            data.data.claims.map(c => (
              <View key={c.id} style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
                <View style={styles.row}>
                  <View style={styles.flex1}>
                    <AppText style={styles.title} color={theme.colors.text}>{prettyDate(c.workDate)} · {daysWord(c.days)}</AppText>
                    <AppText style={styles.small} color={theme.colors.textMuted} numberOfLines={1}>{c.reason}</AppText>
                  </View>
                  <StatusPill status={c.status} />
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 14, gap: 8, paddingBottom: 40 },
  section: { fontSize: 15, fontFamily: 'Inter-Bold', marginTop: 4 },
  empty: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 12, padding: 16 },
  card: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: 14, fontFamily: 'Inter-SemiBold' },
  small: { fontSize: 12, fontFamily: 'Inter-Regular' },
  claimBtn: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  claimText: { fontSize: 13, fontFamily: 'Inter-SemiBold' },
  form: { gap: 8 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, fontFamily: 'Inter-Regular' },
  send: { height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
