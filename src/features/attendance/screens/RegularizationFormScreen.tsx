import React, { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, TextStyle, TouchableOpacity, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import { ATTENDANCE_KEYS, attendanceApi, hrDateTimeToIso, todayIso } from '@/services/api/attendance.api';
import { apiErrorMessage } from '@/services/api/hrms.api';
import { StackHeader } from '@/features/attendance/components/StackHeader';
import { AttendanceStackParamList } from '@/features/attendance/navigation/types';

type Route = RouteProp<AttendanceStackParamList, 'RegularizationForm'>;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function RegularizationFormScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const { params } = useRoute<Route>();
  const queryClient = useQueryClient();
  const [date, setDate] = useState(params?.date ?? todayIso());
  const [inTime, setInTime] = useState('09:30');
  const [outTime, setOutTime] = useState('18:30');
  const [reason, setReason] = useState('');

  const valid = DATE_RE.test(date) && date <= todayIso() && TIME_RE.test(inTime) && TIME_RE.test(outTime) && reason.trim().length >= 5;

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
      Alert.alert('Sent', 'Your correction was sent for approval.', [{ text: 'OK', onPress: () => navigation.goBack() }]);
    },
    onError: err => Alert.alert("Couldn't send", apiErrorMessage(err, 'Please try again.')),
  });

  const input = (value: string, onChange: (v: string) => void, placeholder: string, extra: object = {}) => (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={theme.colors.textMuted}
      style={{ ...styles.input, color: theme.colors.text, backgroundColor: theme.colors.surface, borderColor: theme.colors.border } as TextStyle}
      {...extra}
    />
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
          {input(date, setDate, '2026-12-03', { autoCapitalize: 'none', keyboardType: 'numbers-and-punctuation' })}
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <AppText style={styles.label} color={theme.colors.textMuted}>Punch in (HH:MM)</AppText>
              {input(inTime, setInTime, '09:30', { keyboardType: 'numbers-and-punctuation' })}
            </View>
            <View style={{ flex: 1 }}>
              <AppText style={styles.label} color={theme.colors.textMuted}>Punch out (HH:MM)</AppText>
              {input(outTime, setOutTime, '18:30', { keyboardType: 'numbers-and-punctuation' })}
            </View>
          </View>
          <AppText style={styles.label} color={theme.colors.textMuted}>Reason</AppText>
          {input(reason, setReason, 'e.g. Was at a client site and the phone battery died', { multiline: true, style: { ...styles.input, ...styles.multiline, color: theme.colors.text, backgroundColor: theme.colors.surface, borderColor: theme.colors.border } })}
          <TouchableOpacity
            onPress={() => create.mutate()}
            disabled={!valid || create.isPending}
            style={[styles.submit, { backgroundColor: theme.colors.primary, opacity: valid ? 1 : 0.5 }]}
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
  submit: { marginTop: 24, height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  submitText: { fontSize: 16, fontFamily: 'Inter-SemiBold' },
});
