import React, { useEffect, useState } from 'react';
import {
  ScrollView, View, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, TextStyle,
  KeyboardAvoidingView, Platform, TextInputProps,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, ChevronDown, Save } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import { hrmsApi, apiErrorMessage, Employee, UpdateMyEmployeeBody } from '@/services/api/hrms.api';
import { MY_EMPLOYEE_QUERY_KEY } from './MyHrProfileScreen';
import { toast } from '@/components/feedback/Toast';
import { collectServerErrors } from '@/utils/validation/server-errors';
import { inputPropsFor, sanitizeInput } from '@/utils/validation/input-props';
import {
  LIMITS, MESSAGES, isEmail, isIndianState, isMobile, isPersonName, isPincode, type FieldKind,
} from '@/utils/validation/patterns';
import { StatePickerSheet } from '@/features/hrms/components/StatePickerSheet';

type Values = Required<{ [K in keyof UpdateMyEmployeeBody]: string }>;

type FieldDef = {
  key: keyof Values;
  label: string;
  placeholder: string;
  kind?: FieldKind;
  max?: number;
  multiline?: boolean;
  /** Picked from the state list instead of typed. */
  picker?: 'state';
  /** Shares a row with the next field marked `half`. */
  half?: boolean;
  /** Returns the problem with a non-empty value, or null. Blank always clears the field. */
  check?: (v: string) => string | null;
};

const FIELDS: FieldDef[] = [
  { key: 'phone', label: 'Phone', placeholder: '10-digit mobile number', kind: 'mobile', check: v => (isMobile(v) ? null : MESSAGES.mobile) },
  { key: 'personalEmail', label: 'Personal email', placeholder: 'name@example.com', kind: 'email', check: v => (isEmail(v) ? null : MESSAGES.email) },
  { key: 'currentAddress', label: 'Current address', placeholder: 'House, street, area', multiline: true, max: LIMITS.address },
  { key: 'currentCity', label: 'City', placeholder: 'City', max: 80 },
  { key: 'currentState', label: 'State', placeholder: 'Select state', picker: 'state', half: true, check: v => (isIndianState(v) ? null : 'Pick a state from the list') },
  { key: 'currentPincode', label: 'PIN code', placeholder: '6 digits', kind: 'pincode', half: true, check: v => (isPincode(v) ? null : MESSAGES.pincode) },
  { key: 'permanentAddress', label: 'Permanent address', placeholder: 'House, street, area', multiline: true, max: LIMITS.address },
  { key: 'permanentCity', label: 'City', placeholder: 'City', max: 80 },
  { key: 'permanentState', label: 'State', placeholder: 'Select state', picker: 'state', half: true, check: v => (isIndianState(v) ? null : 'Pick a state from the list') },
  { key: 'permanentPincode', label: 'PIN code', placeholder: '6 digits', kind: 'pincode', half: true, check: v => (isPincode(v) ? null : MESSAGES.pincode) },
  { key: 'emergencyContactName', label: 'Emergency contact name', placeholder: 'Full name', kind: 'personName', check: v => (isPersonName(v) ? null : MESSAGES.personName) },
  { key: 'emergencyContactRel', label: 'Relationship', placeholder: 'e.g. Spouse, Parent', max: 60 },
  { key: 'emergencyContactPhone', label: 'Emergency contact phone', placeholder: '10-digit mobile number', kind: 'mobile', check: v => (isMobile(v) ? null : MESSAGES.mobile) },
];

function inputProps(field: FieldDef): TextInputProps {
  if (field.kind) return inputPropsFor(field.kind);
  return { maxLength: field.max, autoCapitalize: 'sentences' };
}

// Consecutive `half` fields (state + PIN) share one row.
const rows: FieldDef[][] = FIELDS.reduce<FieldDef[][]>((acc, field) => {
  const last = acc[acc.length - 1];
  if (field.half && last && last.length === 1 && last[0].half) last.push(field);
  else acc.push([field]);
  return acc;
}, []);

function toValues(e?: Employee): Values {
  return {
    phone: e?.phone ?? '',
    personalEmail: e?.personalEmail ?? '',
    currentAddress: e?.currentAddress ?? '',
    currentCity: e?.currentCity ?? '',
    currentState: e?.currentState ?? '',
    currentPincode: e?.currentPincode ?? '',
    permanentAddress: e?.permanentAddress ?? '',
    permanentCity: e?.permanentCity ?? '',
    permanentState: e?.permanentState ?? '',
    permanentPincode: e?.permanentPincode ?? '',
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
  const [statePickerFor, setStatePickerFor] = useState<keyof Values | null>(null);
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

  const setField = (field: FieldDef, value: string) => {
    setValues(prev => ({ ...prev, [field.key]: value }));
    if (errors[field.key]) setErrors(prev => ({ ...prev, [field.key]: undefined }));
  };
  const statePickerField = FIELDS.find(f => f.key === statePickerFor);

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
          {rows.map(row => (
            <View key={row.map(f => f.key).join('-')} style={row.length > 1 ? styles.pair : undefined}>
              {row.map(field => (
                <View key={field.key} style={row.length > 1 ? styles.pairItem : undefined}>
                  <AppText style={styles.label} color={theme.colors.textMuted}>{field.label}</AppText>
                  {field.picker === 'state' ? (
                    <TouchableOpacity
                      onPress={() => setStatePickerFor(field.key)}
                      activeOpacity={0.75}
                      accessibilityRole="button"
                      accessibilityLabel={`${field.label}: ${values[field.key] || 'not set'}`}
                      style={[
                        styles.input,
                        styles.select,
                        { backgroundColor: theme.colors.surface, borderColor: errors[field.key] ? theme.colors.error : theme.colors.border },
                      ]}
                    >
                      <AppText style={styles.selectText} color={values[field.key] ? theme.colors.text : theme.colors.textMuted} numberOfLines={1}>
                        {values[field.key] || field.placeholder}
                      </AppText>
                      <ChevronDown size={16} color={theme.colors.textMuted} strokeWidth={2} />
                    </TouchableOpacity>
                  ) : (
                    <TextInput
                      {...inputProps(field)}
                      value={values[field.key]}
                      onChangeText={text => setField(field, field.kind ? sanitizeInput(field.kind, text) : text)}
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
                  )}
                  {errors[field.key] ? (
                    <AppText style={styles.error} color={theme.colors.error}>{errors[field.key]}</AppText>
                  ) : null}
                </View>
              ))}
            </View>
          ))}
          <AppText style={styles.hint} color={theme.colors.textMuted}>
            Name, designation, department and manager are managed by HR.
          </AppText>
        </ScrollView>
      </KeyboardAvoidingView>
      <StatePickerSheet
        visible={!!statePickerField}
        value={statePickerField ? values[statePickerField.key] : null}
        onSelect={state => statePickerField && setField(statePickerField, state ?? '')}
        onClose={() => setStatePickerFor(null)}
      />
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
  select: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  selectText: { flex: 1, fontSize: 15, fontFamily: 'Inter-Regular' },
  pair: { flexDirection: 'row', gap: 10 },
  pairItem: { flex: 1 },
  error: { fontSize: 12, fontFamily: 'Inter-Regular', marginTop: 4, marginLeft: 4 },
  hint: { fontSize: 11, fontFamily: 'Inter-Regular', marginTop: 12, marginLeft: 4 },
});
