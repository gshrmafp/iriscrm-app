import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, TextStyle, TouchableOpacity, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import { ATTENDANCE_KEYS, attendanceApi, hrDateTimeToIso, todayIso } from '@/services/api/attendance.api';
import { apiErrorMessage } from '@/services/api/hrms.api';
import { StackHeader } from '@/features/attendance/components/StackHeader';
import { AttendanceStackParamList } from '@/features/attendance/navigation/types';
import { toast } from '@/components/feedback/Toast';
import { LIMITS, MESSAGES } from '@/utils/validation/patterns';
import { collectServerErrors } from '@/utils/validation/server-errors';

type Route = RouteProp<AttendanceStackParamList, 'RegularizationForm'>;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const REASON_MIN = 5;
type Errors = Partial<Record<'date' | 'inTime' | 'outTime' | 'reason', string>>;

function realDate(v: string): boolean {
  if (!DATE_RE.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export function RegularizationFormScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const { params } = useRoute<Route>();
  const queryClient = useQueryClient();
  const [date, setDate] = useState(params?.date ?? todayIso());
  const [inTime, setInTime] = useState('09:30');
  const [outTime, setOutTime] = useState('18:30');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Errors>({});

  const validate = (): Errors => {
    const e: Errors = {};
    if (!realDate(date)) e.date = 'Enter the date as YYYY-MM-DD';
    else if (date > todayIso()) e.date = MESSAGES.pastDate;
    if (!TIME_RE.test(inTime)) e.inTime = 'Use HH:MM, e.g. 09:30';
    if (!TIME_RE.test(outTime)) e.outTime = 'Use HH:MM, e.g. 18:30';
    const t = reason.trim();
    if (t.length < REASON_MIN) e.reason = t ? MESSAGES.minChars(REASON_MIN) : 'Tell your manager what happened';
    return e;
  };
  const submit = () => {
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length === 0) create.mutate();
  };

  const create = useMutation({
    mutationFn: () => {
      const requestedInAt = hrDateTimeToIso(date, inTime);
      let requestedOutAt = hrDateTimeToIso(date, outTime);
      if (requestedOutAt <= requestedInAt) {
        // Out earlier than in → the shift ran past midnight.
        const next = new Date(new Date(`${date}T00:00:00Z`).getTime() + 86400000).toISOString().slice(0, 10);
        requestedOutAt = hrDateTimeToIso(next, outTime);
      }
      return attendanceApi.createRegularization({ workDate: date, requestedInAt, requestedOutAt, reason: reason.trim() });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ATTENDANCE_KEYS.root });
      toast.success('Sent', 'Your correction was sent for approval.');
      navigation.goBack();
    },
    onError: err => {
      const { found, message } = collectServerErrors(err, ['reason'], apiErrorMessage(err, 'Please try again.'));
      setErrors(found);
      toast.error("Couldn't send", message);
    },
  });

  const input = (
    key: keyof Errors,
    value: string,
    onChange: (v: string) => void,
    placeholder: string,
    extra: { multiline?: boolean; maxLength?: number; keyboardType?: 'numbers-and-punctuation'; autoCapitalize?: 'none' } = {},
  ) => (
    <>
      <TextInput
        value={value}
        onChangeText={v => {
          onChange(v);
          if (errors[key]) setErrors(prev => ({ ...prev, [key]: undefined }));
        }}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textMuted}
        {...extra}
        style={{
          ...styles.input,
          ...(extra.multiline ? styles.multiline : null),
          color: theme.colors.text,
          backgroundColor: theme.colors.surface,
          borderColor: errors[key] ? theme.colors.error : theme.colors.border,
        } as TextStyle}
      />
      {errors[key] ? <AppText style={styles.error} color={theme.colors.error}>{errors[key]}</AppText> : null}
    </>
  );

  return (
    <Screen edges={['left', 'right']}>
      <StackHeader title="Request correction" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <AppText style={styles.help} color={theme.colors.textMuted}>
            For a missed or wrong punch. Your reporting manager (or HR) will review it.
          </AppText>
          <AppText style={styles.label} color={theme.colors.textMuted}>Date (YYYY-MM-DD)</AppText>
          {input('date', date, setDate, '2026-12-03', { autoCapitalize: 'none', keyboardType: 'numbers-and-punctuation', maxLength: 10 })}
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <AppText style={styles.label} color={theme.colors.textMuted}>Punch in (HH:MM)</AppText>
              {input('inTime', inTime, setInTime, '09:30', { keyboardType: 'numbers-and-punctuation', maxLength: 5 })}
            </View>
            <View style={{ flex: 1 }}>
              <AppText style={styles.label} color={theme.colors.textMuted}>Punch out (HH:MM)</AppText>
              {input('outTime', outTime, setOutTime, '18:30', { keyboardType: 'numbers-and-punctuation', maxLength: 5 })}
            </View>
          </View>
          <AppText style={styles.label} color={theme.colors.textMuted}>Reason</AppText>
          {input('reason', reason, setReason, 'e.g. Was at a client site and the phone battery died', { multiline: true, maxLength: LIMITS.reason.max })}
          <AppText style={styles.count} color={theme.colors.textMuted}>{reason.length}/{LIMITS.reason.max}</AppText>
          <TouchableOpacity
            onPress={submit}
            disabled={create.isPending}
            style={[styles.submit, { backgroundColor: theme.colors.primary }]}
          >
            {create.isPending ? <ActivityIndicator color="#FFF" /> : <AppText style={styles.submitText} color="#FFF">Send for approval</AppText>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  help: { fontSize: 13, fontFamily: 'Inter-Regular', marginBottom: 4 },
  label: { fontSize: 12, fontFamily: 'Inter-Medium', marginTop: 14, marginBottom: 4, marginLeft: 4 },
  row: { flexDirection: 'row', gap: 12 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 15, fontFamily: 'Inter-Regular' },
  multiline: { height: 96, paddingTop: 12, textAlignVertical: 'top' },
  error: { fontSize: 12, fontFamily: 'Inter-Regular', marginTop: 4, marginLeft: 4 },
  count: { fontSize: 11, fontFamily: 'Inter-Regular', marginTop: 4, alignSelf: 'flex-end' },
  submit: { marginTop: 24, height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  submitText: { fontSize: 16, fontFamily: 'Inter-SemiBold' },
});
