import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput,
  TouchableOpacity, View,
} from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { AlertTriangle, ArrowRight, Camera, Check, ChevronDown, FileText, X } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import { apiErrorMessage } from '@/services/api/hrms.api';
import { ATTENDANCE_KEYS } from '@/services/api/attendance.api';
import {
  LEAVE_KEYS, LeaveBalance, LeaveSession, LeaveType, dateOf, daysWord, formatDays, isoOf, leaveApi,
} from '@/services/api/leave.api';
import { StackHeader } from '@/features/attendance/components/StackHeader';
import { LeaveStackParamList } from '@/features/leave/navigation/types';
import { toast } from '@/components/feedback/Toast';
import { MESSAGES } from '@/utils/validation/patterns';
import { SkeletonBox } from '@/components/feedback';

type Nav = NativeStackNavigationProp<LeaveStackParamList>;
type Route = RouteProp<LeaveStackParamList, 'ApplyLeave'>;

const REASON_MIN = 3;
const REASON_MAX = 1000;

/** "3 days available", "Up to 5 days", "Unpaid"… for a leave type. */
function typeNote(t: LeaveType, b?: LeaveBalance): string {
  if (b?.tracksBalance) return `${daysWord(b.available)} available`;
  if (t.perRequestDays) return `Up to ${daysWord(t.perRequestDays)}`;
  if (t.kind === 'UNPAID') return 'Unpaid';
  return 'No balance needed';
}

const dayNum = (iso: string) => dateOf(iso).getDate();
const monthYear = (iso: string) => dateOf(iso).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
const weekday = (iso: string) => dateOf(iso).toLocaleDateString('en-IN', { weekday: 'long' });

function Seg({ value, options, onChange }: { value: LeaveSession; options: { v: LeaveSession; l: string }[]; onChange: (v: LeaveSession) => void }) {
  const theme = useTheme();
  return (
    <View style={[styles.seg, { backgroundColor: theme.colors.surfaceAlt }]}>
      {options.map(o => {
        const on = value === o.v;
        return (
          <TouchableOpacity
            key={o.v}
            onPress={() => onChange(o.v)}
            style={[styles.segItem, on && styles.segOn, on && { backgroundColor: theme.colors.surface }]}
            accessibilityState={{ selected: on }}
          >
            <AppText style={styles.segText} color={on ? theme.colors.text : theme.colors.textMuted}>{o.l}</AppText>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function TypeSheet({
  visible, types, balances, selectedId, onSelect, onClose,
}: {
  visible: boolean;
  types: LeaveType[];
  balances: LeaveBalance[];
  selectedId: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const balanced = types.filter(t => balances.find(b => b.leaveType.id === t.id)?.tracksBalance);
  const others = types.filter(t => !balanced.includes(t));
  const row = (t: LeaveType) => {
    const b = balances.find(x => x.leaveType.id === t.id);
    const on = t.id === selectedId;
    const empty = !!b?.tracksBalance && b.available <= 0;
    return (
      <TouchableOpacity
        key={t.id}
        onPress={() => { onSelect(t.id); onClose(); }}
        style={[styles.sheetRow, on && { backgroundColor: theme.colors.primaryLight }]}
        accessibilityState={{ selected: on }}
      >
        <View style={[styles.dot, { backgroundColor: t.color }]} />
        <View style={styles.flex1}>
          <AppText style={styles.sheetName} color={theme.colors.text}>{t.name}</AppText>
          <AppText style={styles.small} color={empty ? theme.colors.error : theme.colors.textMuted}>{typeNote(t, b)}</AppText>
        </View>
        {on ? <Check size={18} color={theme.colors.primary} /> : null}
      </TouchableOpacity>
    );
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.overlay} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { backgroundColor: theme.colors.surface, paddingBottom: insets.bottom + 12 }]}>
        <View style={[styles.handle, { backgroundColor: theme.colors.border }]} />
        <AppText style={styles.sheetTitle} color={theme.colors.text}>Choose leave type</AppText>
        <ScrollView style={styles.sheetList} showsVerticalScrollIndicator={false}>
          {balanced.length ? <AppText style={styles.groupLabel} color={theme.colors.textMuted}>LEAVE BALANCE</AppText> : null}
          {balanced.map(row)}
          {others.length ? <AppText style={styles.groupLabel} color={theme.colors.textMuted}>OTHER</AppText> : null}
          {others.map(row)}
        </ScrollView>
      </View>
    </Modal>
  );
}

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
  const [typeSheet, setTypeSheet] = useState(false);
  const [triedSubmit, setTriedSubmit] = useState(false);

  // The document camera hands the photo back through route params.
  useEffect(() => {
    if (params?.attachmentUri) setAttachment(params.attachmentUri);
  }, [params?.attachmentUri]);

  const type = types.data?.find(t => t.id === typeId);
  const typeBalance = balances.data?.find(b => b.leaveType.id === typeId);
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
  const skipped = p?.breakdown.filter(d => d.nonWorking && d.weight === 0) ?? [];

  const apply = useMutation({
    mutationFn: () => leaveApi.apply({ leaveTypeId: typeId, fromDate: from, toDate: to, ...sessions, reason: reason.trim(), attachmentUri: attachment }).then(r => r.data),
    onSuccess: async created => {
      await queryClient.invalidateQueries({ queryKey: LEAVE_KEYS.root });
      await queryClient.invalidateQueries({ queryKey: ATTENDANCE_KEYS.root });
      toast.success('Leave applied', created.status === 'PENDING_MANAGER' ? `Sent to ${created.managerApproverName ?? 'your manager'} for approval.` : 'Sent to HR for approval.');
      navigation.goBack();
    },
    onError: error => toast.error("Couldn't apply", apiErrorMessage(error, 'Something went wrong. Try again.')),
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

  const reasonShort = reason.trim().length < REASON_MIN;
  const reasonError = !reasonShort
    ? null
    : reason.trim()
      ? MESSAGES.minChars(REASON_MIN)
      : triedSubmit
        ? 'Add a short reason for your manager'
        : null;
  const typeError = triedSubmit && !type ? 'Choose a leave type' : null;
  const ready = !!type && !!p && !issue && !preview.isFetching && !reasonShort;

  const submit = () => {
    setTriedSubmit(true);
    if (!ready || apply.isPending) return;
    apply.mutate();
  };

  return (
    <Screen edges={['left', 'right']}>
      <StackHeader title="Apply leave" />
      <KeyboardAvoidingView style={styles.flex1} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 96 }]} keyboardShouldPersistTaps="handled">
          {/* Leave type */}
          <AppText style={styles.label} color={theme.colors.textMuted}>LEAVE TYPE</AppText>
          <TouchableOpacity
            onPress={() => setTypeSheet(true)}
            disabled={types.isLoading}
            style={[styles.card, styles.typeRow, { backgroundColor: theme.colors.surface }, typeError ? [styles.errBorder, { borderColor: theme.colors.error }] : null]}
            accessibilityLabel="Choose leave type"
          >
            {types.isLoading ? (
              <>
                <SkeletonBox width={34} height={34} borderRadius={10} />
                <SkeletonBox width="45%" height={13} borderRadius={6} />
              </>
            ) : type ? (
              <>
                <View style={[styles.typeIcon, { backgroundColor: `${type.color}1F` }]}>
                  <View style={[styles.dot, { backgroundColor: type.color }]} />
                </View>
                <View style={styles.flex1}>
                  <AppText style={styles.typeName} color={theme.colors.text}>{type.name}</AppText>
                  <AppText style={styles.small} color={typeBalance?.tracksBalance && typeBalance.available <= 0 ? theme.colors.error : theme.colors.textMuted}>{typeNote(type, typeBalance)}</AppText>
                </View>
              </>
            ) : (
              <AppText style={styles.placeholder} color={theme.colors.textMuted}>Select a leave type</AppText>
            )}
            <ChevronDown size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>
          {typeError ? <AppText style={styles.err} color={theme.colors.error}>{typeError}</AppText> : null}

          {/* Dates */}
          <AppText style={styles.label} color={theme.colors.textMuted}>DATES</AppText>
          <View style={[styles.card, { backgroundColor: theme.colors.surface }]}>
            <View style={styles.dateRow}>
              {(['from', 'to'] as const).map((which, i) => {
                const iso = which === 'from' ? from : to;
                return (
                  <React.Fragment key={which}>
                    {i === 1 ? (
                      <View style={styles.dateMid}>
                        <ArrowRight size={16} color={theme.colors.textMuted} />
                      </View>
                    ) : null}
                    <TouchableOpacity onPress={() => setPicker(which)} style={styles.dateCell} accessibilityLabel={`${which === 'from' ? 'From' : 'To'} date`}>
                      <AppText style={styles.tiny} color={theme.colors.textMuted}>{which === 'from' ? 'FROM' : 'TO'}</AppText>
                      <View style={styles.dateMain}>
                        <AppText style={styles.dateNum} color={theme.colors.text}>{dayNum(iso)}</AppText>
                        <AppText style={styles.dateMonth} color={theme.colors.text}>{monthYear(iso)}</AppText>
                      </View>
                      <AppText style={styles.small} color={theme.colors.textMuted}>{weekday(iso)}</AppText>
                    </TouchableOpacity>
                  </React.Fragment>
                );
              })}
            </View>

            {type?.allowHalfDay ? (
              <View style={[styles.halfBox, { borderTopColor: theme.colors.border }]}>
                {single ? (
                  <Seg value={fromSession} onChange={setFromSession} options={[{ v: 'FULL', l: 'Full day' }, { v: 'FIRST_HALF', l: 'First half' }, { v: 'SECOND_HALF', l: 'Second half' }]} />
                ) : (
                  <>
                    <AppText style={styles.tiny} color={theme.colors.textMuted}>FIRST DAY</AppText>
                    <Seg value={fromSession === 'FIRST_HALF' ? 'FULL' : fromSession} onChange={setFromSession} options={[{ v: 'FULL', l: 'Full day' }, { v: 'SECOND_HALF', l: 'From 2nd half' }]} />
                    <AppText style={styles.tinyTop} color={theme.colors.textMuted}>LAST DAY</AppText>
                    <Seg value={toSession === 'SECOND_HALF' ? 'FULL' : toSession} onChange={setToSession} options={[{ v: 'FULL', l: 'Full day' }, { v: 'FIRST_HALF', l: 'Till 1st half' }]} />
                  </>
                )}
              </View>
            ) : null}

            {/* Summary — once a type is chosen */}
            {type ? (
              <View style={[styles.summary, { borderTopColor: theme.colors.border }]}>
                {preview.isLoading ? (
                  <ActivityIndicator color={theme.colors.primary} />
                ) : p ? (
                  <>
                    <View style={styles.stats}>
                      <View style={styles.stat}>
                        <AppText style={styles.statValue} color={theme.colors.text}>{formatDays(p.days)}</AppText>
                        <AppText style={styles.tiny} color={theme.colors.textMuted}>{p.days === 1 ? 'DAY' : 'DAYS'}</AppText>
                      </View>
                      {p.available != null ? (
                        <>
                          <View style={[styles.statDivider, { backgroundColor: theme.colors.border }]} />
                          <View style={styles.stat}>
                            <AppText style={styles.statValue} color={theme.colors.text}>{formatDays(p.available)}</AppText>
                            <AppText style={styles.tiny} color={theme.colors.textMuted}>AVAILABLE</AppText>
                          </View>
                          <View style={[styles.statDivider, { backgroundColor: theme.colors.border }]} />
                          <View style={styles.stat}>
                            <AppText style={styles.statValue} color={(p.balanceAfter ?? 0) < 0 ? theme.colors.error : theme.colors.text}>
                              {formatDays(p.balanceAfter)}
                            </AppText>
                            <AppText style={styles.tiny} color={theme.colors.textMuted}>REMAINING</AppText>
                          </View>
                        </>
                      ) : null}
                    </View>
                    {skipped.length ? (
                      <AppText style={styles.small} color={theme.colors.textMuted}>
                        Weekly offs and holidays not counted: {skipped.map(d => `${dateOf(d.date).getDate()} ${dateOf(d.date).toLocaleDateString('en-IN', { month: 'short' })}`).join(', ')}
                      </AppText>
                    ) : null}
                    {issue ? (
                      <View style={[styles.issueBox, { backgroundColor: theme.colors.errorLight }]}>
                        <AlertTriangle size={15} color={theme.colors.error} />
                        <View style={styles.flex1}>
                          <AppText style={styles.issueText} color={theme.colors.error}>{issue.message}</AppText>
                          {issue.code === 'INSUFFICIENT_BALANCE' && lop && lop.id !== typeId ? (
                            <TouchableOpacity onPress={() => setTypeId(lop.id)} hitSlop={6}>
                              <AppText style={styles.link} color={theme.colors.primary}>Apply as {lop.name} instead</AppText>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                      </View>
                    ) : null}
                  </>
                ) : null}
              </View>
            ) : null}
          </View>
          {picker ? (
            <DateTimePicker value={dateOf(picker === 'from' ? from : to)} mode="date" display={Platform.OS === 'ios' ? 'inline' : 'default'} onChange={onPick} />
          ) : null}

          {/* Reason */}
          <AppText style={styles.label} color={theme.colors.textMuted}>REASON</AppText>
          <View style={[styles.card, styles.reasonCard, { backgroundColor: theme.colors.surface }, reasonError && triedSubmit ? [styles.errBorder, { borderColor: theme.colors.error }] : null]}>
            {/* Uncontrolled: the box keeps its own text, so a slow re-render of this
                screen can never push an older value back while typing (iOS). */}
            <TextInput
              defaultValue={reason}
              onChangeText={setReason}
              placeholder="e.g. Family function in Jaipur"
              placeholderTextColor={theme.colors.textMuted}
              multiline
              maxLength={REASON_MAX}
              style={[styles.input, { color: theme.colors.text }]}
            />
            <AppText style={styles.counter} color={theme.colors.textMuted}>{reason.length}/{REASON_MAX}</AppText>
          </View>
          {reasonError ? <AppText style={styles.err} color={theme.colors.error}>{reasonError}</AppText> : null}

          {/* Document */}
          <AppText style={styles.label} color={theme.colors.textMuted}>
            {`SUPPORTING DOCUMENT · ${type?.attachmentAfterDays != null ? `NEEDED ABOVE ${daysWord(type.attachmentAfterDays).toUpperCase()}` : 'OPTIONAL'}`}
          </AppText>
          {attachment ? (
            <View style={[styles.card, styles.attachRow, { backgroundColor: theme.colors.surface }]}>
              <Image source={{ uri: attachment }} style={styles.thumb} />
              <View style={styles.flex1}>
                <AppText style={styles.typeName} color={theme.colors.text}>Document attached</AppText>
                <TouchableOpacity onPress={() => navigation.navigate('DocumentCamera')} hitSlop={6}>
                  <AppText style={styles.link} color={theme.colors.primary}>Retake</AppText>
                </TouchableOpacity>
              </View>
              <TouchableOpacity onPress={() => setAttachment(null)} hitSlop={8} accessibilityLabel="Remove document">
                <X size={18} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity onPress={() => navigation.navigate('DocumentCamera')} style={[styles.card, styles.attachRow, { backgroundColor: theme.colors.surface }]}>
              <View style={[styles.typeIcon, { backgroundColor: theme.colors.surfaceAlt }]}>
                <FileText size={16} color={theme.colors.textSecondary} />
              </View>
              <View style={styles.flex1}>
                <AppText style={styles.typeName} color={theme.colors.text}>Add a document</AppText>
                <AppText style={styles.small} color={theme.colors.textMuted}>Medical certificate, invitation…</AppText>
              </View>
              <Camera size={18} color={theme.colors.primary} />
            </TouchableOpacity>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12, backgroundColor: theme.colors.surface, borderTopColor: theme.colors.border }]}>
        <TouchableOpacity
          onPress={submit}
          disabled={apply.isPending}
          style={[styles.submit, { backgroundColor: theme.colors.primary }, !ready && styles.dim]}
          accessibilityRole="button"
        >
          {apply.isPending ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <AppText style={styles.submitText} color="#FFF">{p && !issue ? `Apply for ${daysWord(p.days)}` : 'Apply'}</AppText>
          )}
        </TouchableOpacity>
      </View>

      <TypeSheet
        visible={typeSheet}
        types={types.data ?? []}
        balances={balances.data ?? []}
        selectedId={typeId}
        onSelect={setTypeId}
        onClose={() => setTypeSheet(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  placeholder: { flex: 1, fontSize: 14, fontFamily: 'Inter-Regular' },
  errBorder: { borderWidth: 1 },
  scroll: { padding: 14, gap: 6 },
  label: { fontSize: 11, fontFamily: 'Inter-SemiBold', letterSpacing: 0.6, marginTop: 10, marginLeft: 2 },
  small: { fontSize: 12, fontFamily: 'Inter-Regular' },
  tiny: { fontSize: 10, fontFamily: 'Inter-SemiBold', letterSpacing: 0.6 },
  tinyTop: { fontSize: 10, fontFamily: 'Inter-SemiBold', letterSpacing: 0.6, marginTop: 8 },
  err: { fontSize: 12, fontFamily: 'Inter-Regular', marginLeft: 2 },
  link: { fontSize: 12, fontFamily: 'Inter-SemiBold', marginTop: 2 },
  card: { borderRadius: 12, overflow: 'hidden' },

  typeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 58 },
  typeIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  typeName: { fontSize: 14, fontFamily: 'Inter-SemiBold' },
  dot: { width: 10, height: 10, borderRadius: 5 },

  dateRow: { flexDirection: 'row', alignItems: 'stretch' },
  dateCell: { flex: 1, paddingHorizontal: 14, paddingVertical: 12, gap: 2 },
  dateMid: { justifyContent: 'center', paddingHorizontal: 2 },
  dateMain: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  dateNum: { fontSize: 24, fontFamily: 'Inter-Bold', lineHeight: 30 },
  dateMonth: { fontSize: 13, fontFamily: 'Inter-SemiBold' },

  halfBox: { borderTopWidth: StyleSheet.hairlineWidth, padding: 12, gap: 6 },
  seg: { flexDirection: 'row', borderRadius: 10, padding: 3, gap: 3 },
  segItem: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 8 },
  segOn: { elevation: 1, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } },
  segText: { fontSize: 12, fontFamily: 'Inter-SemiBold' },

  summary: { borderTopWidth: StyleSheet.hairlineWidth, padding: 12, gap: 8 },
  stats: { flexDirection: 'row', alignItems: 'center' },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontSize: 18, fontFamily: 'Inter-Bold' },
  statDivider: { width: StyleSheet.hairlineWidth, height: 28 },
  issueBox: { flexDirection: 'row', gap: 8, borderRadius: 8, padding: 10 },
  issueText: { fontSize: 12, fontFamily: 'Inter-Medium' },

  reasonCard: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 8 },
  input: { minHeight: 72, textAlignVertical: 'top', fontSize: 14, fontFamily: 'Inter-Regular', padding: 0 },
  counter: { fontSize: 11, fontFamily: 'Inter-Regular', alignSelf: 'flex-end' },

  attachRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  thumb: { width: 40, height: 40, borderRadius: 8 },

  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  submit: { height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  submitText: { fontSize: 16, fontFamily: 'Inter-SemiBold' },
  dim: { opacity: 0.55 },

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 10, maxHeight: '75%' },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 10 },
  sheetTitle: { fontSize: 16, fontFamily: 'Inter-SemiBold', paddingHorizontal: 20, marginBottom: 4 },
  sheetList: { paddingHorizontal: 8 },
  groupLabel: { fontSize: 10, fontFamily: 'Inter-SemiBold', letterSpacing: 0.6, paddingHorizontal: 12, marginTop: 12, marginBottom: 4 },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 10 },
  sheetName: { fontSize: 14, fontFamily: 'Inter-Medium' },
});
