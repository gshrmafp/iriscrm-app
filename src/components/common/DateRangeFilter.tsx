import React, { useState } from 'react';
import { View, TouchableOpacity, Modal, Platform, ScrollView, StyleSheet } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Calendar } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { AppText } from '@/components/common/AppText';

export interface DateRangeValue {
  dateFrom?: string;
  dateTo?: string;
}

type Preset = 'week' | 'month' | 'quarter' | 'year';

const PRESETS: { value: Preset; label: string }[] = [
  { value: 'week', label: 'This Week' },
  { value: 'month', label: 'This Month' },
  { value: 'quarter', label: 'This Quarter' },
  { value: 'year', label: 'This Year' },
];

function presetToRange(preset: Preset): DateRangeValue {
  const now = new Date();
  let start: Date;
  switch (preset) {
    case 'week': {
      const day = now.getDay();
      const sinceMonday = (day + 6) % 7; // Mon=0 ... Sun=6
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - sinceMonday);
      break;
    }
    case 'month':
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case 'quarter': {
      const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3;
      start = new Date(now.getFullYear(), quarterStartMonth, 1);
      break;
    }
    case 'year':
      start = new Date(now.getFullYear(), 0, 1);
      break;
  }
  return { dateFrom: start.toISOString(), dateTo: now.toISOString() };
}

function DateField({
  label,
  value,
  onChange,
  minimumDate,
  maximumDate,
}: {
  label: string;
  value: Date;
  onChange: (d: Date) => void;
  minimumDate?: Date;
  maximumDate?: Date;
}) {
  const theme = useTheme();
  const [show, setShow] = useState(false);
  // iOS edits a draft so "Cancel" really cancels; "Done" commits it.
  const [draft, setDraft] = useState(value);

  function open() {
    setDraft(value);
    setShow(true);
  }

  return (
    <>
      <TouchableOpacity
        onPress={open}
        style={[st.dateField, { borderColor: theme.colors.borderStrong, backgroundColor: theme.colors.surface }]}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <Calendar size={13} color={theme.colors.primary} strokeWidth={2} />
        <AppText style={st.dateFieldText} color={theme.colors.text} numberOfLines={1}>
          {value.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
        </AppText>
      </TouchableOpacity>
      {Platform.OS === 'ios' ? (
        <Modal visible={show} transparent animationType="fade" onRequestClose={() => setShow(false)}>
          <View style={[st.pickerOverlay, { backgroundColor: theme.colors.overlay }]}>
            <TouchableOpacity style={st.pickerBackdrop} activeOpacity={1} onPress={() => setShow(false)} />
            <View style={[st.pickerSheet, { backgroundColor: theme.colors.surface }]}>
              <View style={[st.pickerHeader, { borderBottomColor: theme.colors.border }]}>
                <TouchableOpacity onPress={() => setShow(false)} hitSlop={8}>
                  <AppText style={st.pickerCancel} color={theme.colors.textMuted}>Cancel</AppText>
                </TouchableOpacity>
                <AppText style={st.pickerTitle} color={theme.colors.text}>{label}</AppText>
                <TouchableOpacity onPress={() => { onChange(draft); setShow(false); }} hitSlop={8}>
                  <AppText style={st.pickerDone} color={theme.colors.primary}>Done</AppText>
                </TouchableOpacity>
              </View>
              <DateTimePicker
                value={draft}
                mode="date"
                display="spinner"
                themeVariant={theme.mode}
                textColor={theme.colors.text}
                minimumDate={minimumDate}
                maximumDate={maximumDate}
                style={st.picker}
                onChange={(_: DateTimePickerEvent, d?: Date) => { if (d) setDraft(d); }}
              />
            </View>
          </View>
        </Modal>
      ) : show ? (
        <DateTimePicker
          value={value}
          mode="date"
          display="default"
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          onChange={(_: DateTimePickerEvent, d?: Date) => { setShow(false); if (d) onChange(d); }}
        />
      ) : null}
    </>
  );
}

// Quick presets + a bank-statement-style custom From/To range, mirroring
// the web DateRangeFilter (IrisFrontend/src/components/dashboard/date-range-filter.tsx).
// Emits ISO date strings; an empty value means "all time".
export function DateRangeFilter({
  value,
  onChange,
}: {
  value: DateRangeValue;
  onChange: (value: DateRangeValue) => void;
}) {
  const theme = useTheme();
  const [activePreset, setActivePreset] = useState<Preset | null>(null);
  const [showCustom, setShowCustom] = useState(false);
  const [customFrom, setCustomFrom] = useState<Date>(new Date());
  const [customTo, setCustomTo] = useState<Date>(new Date());

  function selectPreset(preset: Preset) {
    setActivePreset(preset);
    setShowCustom(false);
    onChange(presetToRange(preset));
  }

  function toggleCustom() {
    setActivePreset(null);
    setShowCustom(s => !s);
  }

  function applyCustom() {
    setActivePreset(null);
    const endOfDay = new Date(customTo.getFullYear(), customTo.getMonth(), customTo.getDate(), 23, 59, 59, 999);
    onChange({ dateFrom: customFrom.toISOString(), dateTo: endOfDay.toISOString() });
  }

  function clearAll() {
    setActivePreset(null);
    setShowCustom(false);
    onChange({});
  }

  const hasFilter = !!(value.dateFrom || value.dateTo);

  return (
    <View style={{ gap: 8 }}>
      <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.row} style={st.rowScroll}>
        {PRESETS.map(preset => {
          const active = activePreset === preset.value;
          return (
            <TouchableOpacity
              key={preset.value}
              onPress={() => selectPreset(preset.value)}
              style={[st.chip, { backgroundColor: active ? theme.colors.primary : theme.colors.surface }]}
              activeOpacity={0.75}
            >
              <AppText style={active ? st.chipTextActive : st.chipText} color={active ? theme.colors.onPrimary : theme.colors.textSecondary}>{preset.label}</AppText>
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity
          onPress={toggleCustom}
          style={[st.chip, { backgroundColor: showCustom ? theme.colors.primary : theme.colors.surface }]}
          activeOpacity={0.75}
        >
          <Calendar size={13} color={showCustom ? theme.colors.onPrimary : theme.colors.textSecondary} strokeWidth={2} />
          <AppText style={showCustom ? st.chipTextActive : st.chipText} color={showCustom ? theme.colors.onPrimary : theme.colors.textSecondary}>Custom</AppText>
        </TouchableOpacity>
        {hasFilter ? (
          <TouchableOpacity onPress={clearAll} style={st.clearBtn} activeOpacity={0.75}>
            <AppText style={st.chipText} color={theme.colors.textMuted}>Clear</AppText>
          </TouchableOpacity>
        ) : null}
      </ScrollView>

      {showCustom ? (
        <View style={[st.customRow, { backgroundColor: theme.colors.surface }]}>
          <DateField label="From date" value={customFrom} onChange={setCustomFrom} maximumDate={customTo} />
          <AppText style={st.toText} color={theme.colors.textMuted}>to</AppText>
          <DateField label="To date" value={customTo} onChange={setCustomTo} minimumDate={customFrom} />
          <TouchableOpacity onPress={applyCustom} style={[st.applyBtn, { backgroundColor: theme.colors.primary }]} activeOpacity={0.8}>
            <AppText style={st.applyText} color={theme.colors.onPrimary}>Apply</AppText>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6, paddingHorizontal: 16 },
  rowScroll: { marginHorizontal: -16 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, height: 32, borderRadius: 6 },
  chipText: { fontSize: 13, lineHeight: 18, fontFamily: 'Inter-Medium' },
  chipTextActive: { fontSize: 13, lineHeight: 18, fontFamily: 'Inter-SemiBold' },
  clearBtn: { justifyContent: 'center', paddingHorizontal: 8 },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 8, padding: 8 },
  toText: { fontSize: 11, fontFamily: 'Inter-Regular' },
  dateField: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, height: 36, paddingHorizontal: 8, borderRadius: 6, flex: 1 },
  dateFieldText: { fontSize: 11, fontFamily: 'Inter-Regular' },
  applyBtn: { height: 36, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 6 },
  applyText: { fontSize: 13, fontFamily: 'Inter-SemiBold' },
  pickerOverlay: { flex: 1, justifyContent: 'flex-end' },
  pickerBackdrop: { flex: 1 },
  picker: { alignSelf: 'center', height: 216 },
  pickerSheet: { borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingBottom: 34 },
  pickerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  pickerCancel: { fontSize: 15, fontFamily: 'Inter-Medium' },
  pickerTitle: { fontSize: 14, fontFamily: 'Inter-SemiBold' },
  pickerDone: { fontSize: 15, fontFamily: 'Inter-SemiBold' },
});
