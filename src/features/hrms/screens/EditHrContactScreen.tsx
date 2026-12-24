import React, { useEffect, useState } from 'react';
import {
  ScrollView, View, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, TextStyle,
  KeyboardAvoidingView, Platform, TextInputProps,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Save } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import { hrmsApi, apiErrorMessage, Employee, UpdateMyEmployeeBody } from '@/services/api/hrms.api';
import { MY_EMPLOYEE_QUERY_KEY } from './MyHrProfileScreen';
import { toast } from '@/components/feedback/Toast';
import { collectServerErrors } from '@/utils/validation/server-errors';
import { inputPropsFor, sanitizeInput } from '@/utils/validation/input-props';
import { LIMITS, MESSAGES, isEmail, isMobile, isPersonName, type FieldKind } from '@/utils/validation/patterns';

type Values = Required<{ [K in keyof UpdateMyEmployeeBody]: string }>;

type FieldDef = {
  key: keyof Values;
  label: string;
  placeholder: string;
  kind?: FieldKind;
  max?: number;
  multiline?: boolean;
  /** Returns the problem with a non-empty value, or null. Blank always clears the field. */
  check?: (v: string) => string | null;
};

const FIELDS: FieldDef[] = [
  { key: 'phone', label: 'Phone', placeholder: '10-digit mobile number', kind: 'mobile', check: v => (isMobile(v) ? null : MESSAGES.mobile) },
  { key: 'personalEmail', label: 'Personal email', placeholder: 'name@example.com', kind: 'email', check: v => (isEmail(v) ? null : MESSAGES.email) },
  { key: 'currentAddress', label: 'Current address', placeholder: 'House, street, city, PIN', multiline: true, max: LIMITS.address },
  { key: 'permanentAddress', label: 'Permanent address', placeholder: 'House, street, city, PIN', multiline: true, max: LIMITS.address },
  { key: 'emergencyContactName', label: 'Emergency contact name', placeholder: 'Full name', kind: 'personName', check: v => (isPersonName(v) ? null : MESSAGES.personName) },
  { key: 'emergencyContactRel', label: 'Relationship', placeholder: 'e.g. Spouse, Parent', max: 60 },
  { key: 'emergencyContactPhone', label: 'Emergency contact phone', placeholder: '10-digit mobile number', kind: 'mobile', check: v => (isMobile(v) ? null : MESSAGES.mobile) },
];

function inputProps(field: FieldDef): TextInputProps {
  if (field.kind) return inputPropsFor(field.kind);
  return { maxLength: field.max, autoCapitalize: 'sentences' };
}

function toValues(e?: Employee): Values {
  return {
    phone: e?.phone ?? '',
    personalEmail: e?.personalEmail ?? '',
    currentAddress: e?.currentAddress ?? '',
    permanentAddress: e?.permanentAddress ?? '',
    emergencyContactName: e?.emergencyContactName ?? '',
    emergencyContactRel: e?.emergencyContactRel ?? '',
    emergencyContactPhone: e?.emergencyContactPhone ?? '',
  };
}

export function EditHrContactScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { data: employee } = useQuery({
    queryKey: MY_EMPLOYEE_QUERY_KEY,
    queryFn: () => hrmsApi.getMyEmployee().then(r => r.data),
  });

  const [values, setValues] = useState<Values>(() => toValues(employee));
  const [errors, setErrors] = useState<Partial<Record<keyof Values, string>>>({});
  useEffect(() => {
    if (employee) setValues(toValues(employee));
  }, [employee]);

  const original = toValues(employee);
  const changed = (Object.keys(values) as (keyof Values)[]).filter(k => values[k].trim() !== original[k]);

  const mutation = useMutation({
    mutationFn: (body: UpdateMyEmployeeBody) => hrmsApi.updateMyEmployee(body).then(r => r.data),
    onSuccess: updated => {
      queryClient.setQueryData(MY_EMPLOYEE_QUERY_KEY, updated);
      toast.success('Saved', 'Your contact details were updated.');
      navigation.goBack();
    },
    onError: err => {
      const { found, message } = collectServerErrors(err, FIELDS.map(f => f.key), apiErrorMessage(err, 'Failed to update details'));
      setErrors(found);
      toast.error('Could not save', message);
    },
  });

  const handleSave = () => {
    // Only fields being changed are checked, so an old value in another
    // format doesn't block saving something else.
    const found: Partial<Record<keyof Values, string>> = {};
    for (const field of FIELDS) {
      if (!changed.includes(field.key)) continue;
      const v = values[field.key].trim();
      if (!v) continue;
      const problem = field.check?.(v) ?? (field.max && v.length > field.max ? MESSAGES.maxChars(field.max) : null);
      if (problem) found[field.key] = problem;
    }
    setErrors(found);
    if (Object.keys(found).length) {
      toast.error('Check the highlighted fields');
      return;
    }
    // Send only changed fields; a cleared field is sent as null to remove it.
    const body: UpdateMyEmployeeBody = {};
    for (const key of changed) {
      const v = values[key].trim();
      body[key] = v === '' ? null : v;
    }
    mutation.mutate(body);
  };

  const canSave = !!employee && changed.length > 0 && !mutation.isPending;

  return (
    <Screen edges={['left', 'right']}>
      <View style={[styles.header, { paddingTop: insets.top + 8, backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} activeOpacity={0.7} accessibilityLabel="Back">
          <ArrowLeft size={22} color={theme.colors.text} strokeWidth={2} />
        </TouchableOpacity>
        <AppText style={styles.headerTitle} color={theme.colors.text}>Contact details</AppText>
        <TouchableOpacity
          onPress={handleSave}
          disabled={!canSave}
          style={[styles.saveBtn, { backgroundColor: canSave ? theme.colors.primary : theme.colors.surfaceAlt }]}
          activeOpacity={0.75}
          accessibilityLabel="Save"
        >
          {mutation.isPending ? (
            <ActivityIndicator size="small" color="#FFF" />
          ) : (
            <Save size={18} color={canSave ? '#FFF' : theme.colors.textMuted} strokeWidth={2} />
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {FIELDS.map(field => (
            <View key={field.key}>
              <AppText style={styles.label} color={theme.colors.textMuted}>{field.label}</AppText>
              <TextInput
                {...inputProps(field)}
                value={values[field.key]}
                onChangeText={text => {
                  setValues(prev => ({ ...prev, [field.key]: field.kind ? sanitizeInput(field.kind, text) : text }));
                  if (errors[field.key]) setErrors(prev => ({ ...prev, [field.key]: undefined }));
                }}
                placeholder={field.placeholder}
                placeholderTextColor={theme.colors.textMuted}
                multiline={field.multiline}
                style={{
                  ...styles.input,
                  ...(field.multiline ? styles.inputMultiline : null),
                  color: theme.colors.text,
                  backgroundColor: theme.colors.surface,
                  borderColor: errors[field.key] ? theme.colors.error : theme.colors.border,
                } as TextStyle}
              />
              {errors[field.key] ? (
                <AppText style={styles.error} color={theme.colors.error}>{errors[field.key]}</AppText>
              ) : null}
            </View>
          ))}
          <AppText style={styles.hint} color={theme.colors.textMuted}>
            Name, designation, department and manager are managed by HR.
          </AppText>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: 18, fontFamily: 'Inter-SemiBold' },
  saveBtn: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 16, paddingBottom: 40 },
  label: { fontSize: 12, fontFamily: 'Inter-Medium', marginTop: 12, marginBottom: 4, marginLeft: 4 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 15, fontFamily: 'Inter-Regular' },
  inputMultiline: { height: 84, paddingTop: 12, textAlignVertical: 'top' },
  error: { fontSize: 12, fontFamily: 'Inter-Regular', marginTop: 4, marginLeft: 4 },
  hint: { fontSize: 11, fontFamily: 'Inter-Regular', marginTop: 12, marginLeft: 4 },
});
