import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Paperclip } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import { apiErrorMessage } from '@/services/api/hrms.api';
import { ATTENDANCE_KEYS } from '@/services/api/attendance.api';
import { LEAVE_KEYS, canSelfCancel, dateOf, daysWord, leaveApi } from '@/services/api/leave.api';
import { StackHeader } from '@/features/attendance/components/StackHeader';
import { LeaveTimeline, StatusPill, TypeDot } from '@/features/leave/components/LeaveBits';
import { LeaveStackParamList } from '@/features/leave/navigation/types';
import { toast } from '@/components/feedback/Toast';
import { SkeletonDetail } from '@/components/feedback';

export function LeaveRequestDetailScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const { params } = useRoute<RouteProp<LeaveStackParamList, 'LeaveRequestDetail'>>();
  const request = useQuery({ queryKey: LEAVE_KEYS.request(params.id), queryFn: () => leaveApi.request(params.id).then(r => r.data) });
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState('');
  const cancel = useMutation({
    mutationFn: () => leaveApi.cancel(params.id, reason.trim() || undefined),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: LEAVE_KEYS.root });
      await queryClient.invalidateQueries({ queryKey: ATTENDANCE_KEYS.root });
      toast.success('Leave cancelled', 'Any days taken from your balance have been returned.');
      navigation.goBack();
    },
    onError: error => toast.error("Couldn't cancel", apiErrorMessage(error, 'Try again.')),
  });
  const r = request.data;

  return (
    <Screen edges={['left', 'right']}>
      <StackHeader title="Leave request" />
      {!r ? (
        <SkeletonDetail avatar={false} sections={1} />
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 100 }]}>
          <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <View style={styles.rowBetween}>
              <TypeDot color={r.leaveType.color} label={r.leaveType.name} />
              <StatusPill status={r.status} />
            </View>
            <AppText style={styles.title} color={theme.colors.text}>{r.dateLabel}</AppText>
            <AppText style={styles.small} color={theme.colors.textMuted}>{daysWord(r.days)}</AppText>
            <View style={styles.days}>
              {r.dayBreakdown.map(d => (
                <View key={d.date} style={[styles.dayChip, { borderColor: theme.colors.border, opacity: d.weight === 0 ? 0.45 : 1 }]}>
                  <AppText style={styles.small} color={theme.colors.text}>
                    {dateOf(d.date).getDate()} {dateOf(d.date).toLocaleDateString('en-IN', { month: 'short' })}
                    {d.weight === 0.5 ? ' ½' : ''}
                    {d.weight === 0 ? (d.nonWorking === 'HOLIDAY' ? ' · holiday' : ' · off') : ''}
                  </AppText>
                </View>
              ))}
            </View>
            <AppText style={styles.label} color={theme.colors.textSecondary}>Reason</AppText>
            <AppText style={styles.body} color={theme.colors.text}>{r.reason}</AppText>
            {r.hasAttachment ? (
              <View style={styles.attach}>
                <Paperclip size={14} color={theme.colors.textSecondary} />
                <AppText style={styles.small} color={theme.colors.textSecondary}>{r.attachmentName ?? 'Document attached'}</AppText>
              </View>
            ) : null}
          </View>

          <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <AppText style={styles.label} color={theme.colors.textSecondary}>Approvals</AppText>
            <LeaveTimeline request={r} />
          </View>

          {confirming ? (
            <TextInput
              defaultValue={reason}
              onChangeText={setReason}
              placeholder="Reason for cancelling (optional)"
              placeholderTextColor={theme.colors.textMuted}
              maxLength={500}
              style={[styles.input, { borderColor: theme.colors.border, color: theme.colors.text, backgroundColor: theme.colors.surface }]}
            />
          ) : null}
        </ScrollView>
      )}
      {r && canSelfCancel(r) ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 12, backgroundColor: theme.colors.surface, borderTopColor: theme.colors.border }]}>
          <TouchableOpacity
            onPress={() => (confirming ? cancel.mutate() : setConfirming(true))}
            disabled={cancel.isPending}
            style={[styles.cancelBtn, { borderColor: theme.colors.error, backgroundColor: confirming ? theme.colors.error : 'transparent' }]}
          >
            {cancel.isPending ? <ActivityIndicator color="#FFF" /> : <AppText style={styles.cancelText} color={confirming ? '#FFF' : theme.colors.error}>{confirming ? 'Confirm cancel' : 'Cancel leave'}</AppText>}
          </TouchableOpacity>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 14, gap: 10 },
  card: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, gap: 4 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 17, fontFamily: 'Inter-Bold', marginTop: 4 },
  small: { fontSize: 12, fontFamily: 'Inter-Regular' },
  label: { fontSize: 12, fontFamily: 'Inter-SemiBold', marginTop: 8, marginBottom: 2 },
  body: { fontSize: 14, fontFamily: 'Inter-Regular' },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  dayChip: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  attach: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontFamily: 'Inter-Regular' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  cancelBtn: { height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  cancelText: { fontSize: 16, fontFamily: 'Inter-SemiBold' },
});
