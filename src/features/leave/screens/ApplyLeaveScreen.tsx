import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { AlertTriangle, Calendar, Camera, CheckCircle2, X } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import { apiErrorMessage } from '@/services/api/hrms.api';
import { ATTENDANCE_KEYS } from '@/services/api/attendance.api';
import { LEAVE_KEYS, LeaveSession, dateOf, daysWord, formatDays, isoOf, leaveApi, prettyDate } from '@/services/api/leave.api';
import { StackHeader } from '@/features/attendance/components/StackHeader';
import { LeaveStackParamList } from '@/features/leave/navigation/types';

type Nav = NativeStackNavigationProp<LeaveStackParamList>;

function Seg({ value, options, onChange }: { value: LeaveSession; options: { v: LeaveSession; l: string }[]; onChange: (v: LeaveSession) => void }) {
  const theme = useTheme();
  return (
    <View style={[styles.seg, { borderColor: theme.colors.border }]}>
      {options.map(o => (
        <TouchableOpacity key={o.v} onPress={() => onChange(o.v)} style={[styles.segItem, value === o.v && { backgroundColor: theme.colors.primary }]}>
          <AppText style={styles.segText} color={value === o.v ? '#FFF' : theme.colors.textSecondary}>{o.l}</AppText>
        </TouchableOpacity>
      ))}
    </View>
  );
}
type Route = RouteProp<LeaveStackParamList, 'ApplyLeave'>;

export function ApplyLeaveScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<Route>();
  const queryClient = useQueryClient();
  const year = new Date().getFullYear();
  const types = useQuery({ queryKey: LEAVE_KEYS.types, queryFn: () => leaveApi.types().then(r => r.data), staleTime: 300000 });
  const balances = useQuery({ queryKey: LEAVE_KEYS.balances(year), queryFn: () => leaveApi.balances(year).then(r => r.data) });
  const [typeId, setTypeId] = useState(params?.typeId ?? '');
  const [from, setFrom] = useState(params?.date ?? isoOf(new Date()));
  const [to, setTo] = useState(params?.date ?? isoOf(new Date()));
  const [fromSession, setFromSession] = useState<LeaveSession>('FULL');
  const [toSession, setToSession] = useState<LeaveSession>('FULL');
  const [reason, setReason] = useState('');
  const [attachment, setAttachment] = useState<string | null>(null);
  const [picker, setPicker] = useState<'from' | 'to' | null>(null);

  // The document camera hands the photo back through route params.
  useEffect(() => {
    if (params?.attachmentUri) setAttachment(params.attachmentUri);
  }, [params?.attachmentUri]);

  const type = types.data?.find(t => t.id === typeId);
  const single = from === to;
  const sessions = { fromSession, toSession: single ? fromSession : toSession };
  const preview = useQuery({
    queryKey: [...LEAVE_KEYS.root, 'preview', typeId, from, to, sessions.fromSession, sessions.toSession, !!attachment],
    queryFn: () => leaveApi.preview({ leaveTypeId: typeId, fromDate: from, toDate: to, ...sessions, hasAttachment: !!attachment }).then(r => r.data),
    enabled: !!typeId && to >= from,
  });
  const p = preview.data;
  const issue = p?.issue ?? null;
  const lop = types.data?.find(t => t.kind === 'UNPAID');

  const apply = useMutation({
    mutationFn: () => leaveApi.apply({ leaveTypeId: typeId, fromDate: from, toDate: to, ...sessions, reason: reason.trim(), attachmentUri: attachment }).then(r => r.data),
    onSuccess: async created => {
      await queryClient.invalidateQueries({ queryKey: LEAVE_KEYS.root });
      await queryClient.invalidateQueries({ queryKey: ATTENDANCE_KEYS.root });
      Alert.alert('Leave applied', created.status === 'PENDING_MANAGER' ? `Sent to ${created.managerApproverName ?? 'your manager'} for approval.` : 'Sent to HR for approval.');
      navigation.goBack();
    },
    onError: error => Alert.alert("Couldn't apply", apiErrorMessage(error, 'Something went wrong. Try again.')),
  });

  function onPick(e: DateTimePickerEvent, d?: Date) {
    const which = picker;
    setPicker(null);
    if (e.type !== 'set' || !d || !which) return;
    const iso = isoOf(d);
    if (which === 'from') {
      setFrom(iso);
      if (iso > to) setTo(iso);
    } else setTo(iso < from ? from : iso);
  }

  const canSubmit = !!type && !!p && !issue && reason.trim().length >= 3 && !apply.isPending && !preview.isFetching;

  return (
    <Screen edges={['left', 'right']}>
      <StackHeader title="Apply leave" />
      <KeyboardAvoidingView style={styles.flex1} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 100 }]} keyboardShouldPersistTaps="handled">
          <AppText style={styles.label} color={theme.colors.textSecondary}>Leave type</AppText>
          {types.isLoading ? (
            <ActivityIndicator color={theme.colors.primary} />
          ) : (
            <View style={styles.typeGrid}>
              {(types.data ?? []).map(t => {
                const b = balances.data?.find(x => x.leaveType.id === t.id);
                const active = t.id === typeId;
                const note = b?.tracksBalance ? formatDays(b.available) : t.perRequestDays ? `≤${formatDays(t.perRequestDays)}` : null;
                return (
                  <TouchableOpacity
                    key={t.id}
                    onPress={() => setTypeId(t.id)}
                    style={[styles.typeChip, { borderColor: active ? t.color : theme.colors.border, backgroundColor: active ? `${t.color}18` : theme.colors.surface }]}
                  >
                    <View style={[styles.dot, { backgroundColor: t.color }]} />
                    <AppText style={styles.typeName} color={active ? theme.colors.text : theme.colors.textSecondary}>{t.name}</AppText>
                    {note ? (
                      <View style={[styles.typeBadge, { backgroundColor: active ? `${t.color}30` : theme.colors.surfaceAlt }]}>
                        <AppText style={styles.typeBadgeText} color={theme.colors.text}>{note}</AppText>
                      </View>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <View style={styles.dateRow}>
            {(['from', 'to'] as const).map(which => (
              <TouchableOpacity key={which} onPress={() => setPicker(which)} style={[styles.dateField, { borderColor: theme.colors.border, backgroundColor: theme.colors.surface }]}>
                <Calendar size={16} color={theme.colors.textSecondary} />
                <View>
                  <AppText style={styles.small} color={theme.colors.textMuted}>{which === 'from' ? 'From' : 'To'}</AppText>
                  <AppText style={styles.dateText} color={theme.colors.text}>{prettyDate(which === 'from' ? from : to)}</AppText>
                </View>
              </TouchableOpacity>
            ))}
          </View>
          {picker ? (
            <DateTimePicker value={dateOf(picker === 'from' ? from : to)} mode="date" display={Platform.OS === 'ios' ? 'inline' : 'default'} onChange={onPick} />
          ) : null}

          {type?.allowHalfDay ? (
            single ? (
              <Seg value={fromSession} onChange={setFromSession} options={[{ v: 'FULL', l: 'Full day' }, { v: 'FIRST_HALF', l: 'First half' }, { v: 'SECOND_HALF', l: 'Second half' }]} />
            ) : (
              <View style={styles.gap8}>
                <AppText style={styles.small} color={theme.colors.textMuted}>First day</AppText>
                <Seg value={fromSession === 'FIRST_HALF' ? 'FULL' : fromSession} onChange={setFromSession} options={[{ v: 'FULL', l: 'Full day' }, { v: 'SECOND_HALF', l: 'From 2nd half' }]} />
                <AppText style={styles.small} color={theme.colors.textMuted}>Last day</AppText>
                <Seg value={toSession === 'SECOND_HALF' ? 'FULL' : toSession} onChange={setToSession} options={[{ v: 'FULL', l: 'Full day' }, { v: 'FIRST_HALF', l: 'Till 1st half' }]} />
              </View>
            )
          ) : null}

          {type ? (
            <View style={[styles.preview, { borderColor: issue ? `${theme.colors.error}55` : `${theme.colors.success}55`, backgroundColor: issue ? theme.colors.errorLight : theme.colors.successLight }]}>
              {preview.isLoading ? (
                <ActivityIndicator color={theme.colors.primary} />
              ) : p ? (
                <>
                  <View style={styles.previewHead}>
                    {issue ? <AlertTriangle size={16} color={theme.colors.error} /> : <CheckCircle2 size={16} color={theme.colors.success} />}
                    <AppText style={styles.previewDays} color={theme.colors.text}>{daysWord(p.days)}</AppText>
                    {p.available != null ? (
                      <AppText style={styles.small} color={theme.colors.textSecondary}>
                        Balance {formatDays(p.available)} → {formatDays(p.balanceAfter)}
                      </AppText>
                    ) : null}
                  </View>
                  {p.breakdown.some(d => d.nonWorking && d.weight === 0) ? (
                    <AppText style={styles.small} color={theme.colors.textSecondary}>
                      Not counted: {p.breakdown.filter(d => d.nonWorking && d.weight === 0).map(d => `${dateOf(d.date).getDate()} ${dateOf(d.date).toLocaleDateString('en-IN', { month: 'short' })}`).join(', ')}
                    </AppText>
                  ) : null}
                  {issue ? <AppText style={styles.issue} color={theme.colors.error}>{issue.message}</AppText> : null}
                  {issue?.code === 'INSUFFICIENT_BALANCE' && lop && lop.id !== typeId ? (
                    <TouchableOpacity onPress={() => setTypeId(lop.id)} style={[styles.lopBtn, { borderColor: theme.colors.border, backgroundColor: theme.colors.surface }]}>
                      <AppText style={styles.small} color={theme.colors.text}>Apply as {lop.name} instead</AppText>
                    </TouchableOpacity>
                  ) : null}
                </>
              ) : null}
            </View>
          ) : null}

          <AppText style={styles.label} color={theme.colors.textSecondary}>Reason</AppText>
          {/* Uncontrolled: the box keeps its own text, so a slow re-render of this
              screen can never push an older value back while typing (iOS). */}
          <TextInput
            defaultValue={reason}
            onChangeText={setReason}
            placeholder="e.g. Family function in Jaipur"
            placeholderTextColor={theme.colors.textMuted}
            multiline
            maxLength={1000}
            style={[styles.input, { borderColor: theme.colors.border, color: theme.colors.text, backgroundColor: theme.colors.surface }]}
          />

          <AppText style={styles.label} color={theme.colors.textSecondary}>
            Supporting document {type?.attachmentAfterDays != null ? `(needed above ${daysWord(type.attachmentAfterDays)})` : '(optional)'}
          </AppText>
          {attachment ? (
            <View style={[styles.attachRow, { borderColor: theme.colors.border }]}>
              <Image source={{ uri: attachment }} style={styles.thumb} />
              <AppText style={styles.flex1Text} color={theme.colors.text}>Document photo attached</AppText>
              <TouchableOpacity onPress={() => setAttachment(null)} accessibilityLabel="Remove document">
                <X size={18} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity onPress={() => navigation.navigate('DocumentCamera')} style={[styles.attachBtn, { borderColor: theme.colors.border }]}>
              <Camera size={16} color={theme.colors.textSecondary} />
              <AppText style={styles.small} color={theme.colors.textSecondary}>Take a photo of the document</AppText>
            </TouchableOpacity>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12, backgroundColor: theme.colors.surface, borderTopColor: theme.colors.border }]}>
        <TouchableOpacity onPress={() => apply.mutate()} disabled={!canSubmit} style={[styles.submit, { backgroundColor: theme.colors.primary, opacity: canSubmit ? 1 : 0.5 }]}>
          {apply.isPending ? <ActivityIndicator color="#FFF" /> : <AppText style={styles.submitText} color="#FFF">{p && !issue ? `Apply for ${daysWord(p.days)}` : 'Apply'}</AppText>}
        </TouchableOpacity>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  flex1Text: { flex: 1, fontSize: 13, fontFamily: 'Inter-Medium' },
  gap8: { gap: 6 },
  scroll: { padding: 14, gap: 8 },
  label: { fontSize: 13, fontFamily: 'Inter-SemiBold', marginTop: 4 },
  small: { fontSize: 12, fontFamily: 'Inter-Regular' },
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  typeChip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 16, paddingLeft: 10, paddingRight: 6, paddingVertical: 5 },
  typeName: { fontSize: 12, fontFamily: 'Inter-SemiBold' },
  typeBadge: { borderRadius: 8, paddingHorizontal: 5, paddingVertical: 1 },
  typeBadgeText: { fontSize: 10, fontFamily: 'Inter-Bold' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dateRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  dateField: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  dateText: { fontSize: 13, fontFamily: 'Inter-SemiBold' },
  seg: { flexDirection: 'row', borderWidth: 1, borderRadius: 10, padding: 3, gap: 3 },
  segItem: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 7 },
  segText: { fontSize: 12, fontFamily: 'Inter-SemiBold' },
  preview: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 4 },
  previewHead: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  previewDays: { fontSize: 15, fontFamily: 'Inter-Bold' },
  issue: { fontSize: 13, fontFamily: 'Inter-Medium' },
  lopBtn: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, marginTop: 4 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, minHeight: 64, textAlignVertical: 'top', fontSize: 14, fontFamily: 'Inter-Regular' },
  attachBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderStyle: 'dashed', borderRadius: 10, padding: 12 },
  attachRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 10, padding: 8 },
  thumb: { width: 44, height: 44, borderRadius: 6 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  submit: { height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  submitText: { fontSize: 16, fontFamily: 'Inter-SemiBold' },
});
