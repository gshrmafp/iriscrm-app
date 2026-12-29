import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, Search, X } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { AppText } from '@/components/common/AppText';
import { INDIAN_STATES } from '@/utils/validation/patterns';

// Bottom sheet with a searchable list of Indian states and union territories.
export function StatePickerSheet({
  visible,
  value,
  onSelect,
  onClose,
}: {
  visible: boolean;
  value?: string | null;
  onSelect: (state: string | null) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? INDIAN_STATES.filter(s => s.toLowerCase().includes(q)) : [...INDIAN_STATES];
  }, [query]);

  const close = () => {
    setQuery('');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.overlay} onPress={close} accessibilityLabel="Close" />
      <View style={[styles.sheet, { backgroundColor: theme.colors.surface, paddingBottom: insets.bottom + 8 }]}>
        <View style={styles.header}>
          <AppText style={styles.title} color={theme.colors.text}>Select state</AppText>
          {value ? (
            <TouchableOpacity onPress={() => { onSelect(null); close(); }} style={styles.clearBtn} activeOpacity={0.7}>
              <AppText style={styles.clearText} color={theme.colors.textMuted}>Clear</AppText>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity onPress={close} style={styles.closeBtn} activeOpacity={0.7} accessibilityLabel="Close">
            <X size={20} color={theme.colors.textSecondary} strokeWidth={2} />
          </TouchableOpacity>
        </View>
        <View style={[styles.search, { backgroundColor: theme.colors.surfaceAlt }]}>
          <Search size={16} color={theme.colors.textMuted} strokeWidth={2} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search states"
            placeholderTextColor={theme.colors.textMuted}
            style={[styles.searchInput, { color: theme.colors.text }]}
            autoCorrect={false}
          />
        </View>
        <FlatList
          data={items}
          keyExtractor={s => s}
          keyboardShouldPersistTaps="handled"
          style={styles.list}
          renderItem={({ item }) => {
            const selected = item === value;
            return (
              <TouchableOpacity
                onPress={() => { onSelect(item); close(); }}
                style={[styles.option, selected && { backgroundColor: theme.colors.primaryLight }]}
                activeOpacity={0.7}
              >
                <AppText style={styles.optionText} color={selected ? theme.colors.primary : theme.colors.text}>{item}</AppText>
                {selected ? <Check size={16} color={theme.colors.primary} strokeWidth={2.2} /> : null}
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={<AppText style={styles.empty} color={theme.colors.textMuted}>No state found</AppText>}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 12, maxHeight: '75%' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 10, gap: 8 },
  title: { flex: 1, fontSize: 16, fontFamily: 'Inter-SemiBold' },
  clearBtn: { paddingHorizontal: 8, paddingVertical: 6 },
  clearText: { fontSize: 13, fontFamily: 'Inter-Medium' },
  closeBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginBottom: 8, paddingHorizontal: 12, borderRadius: 10, height: 42 },
  searchInput: { flex: 1, fontSize: 15, fontFamily: 'Inter-Regular', paddingVertical: 0 },
  list: { paddingHorizontal: 8 },
  option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 12, borderRadius: 10 },
  optionText: { fontSize: 15, fontFamily: 'Inter-Regular' },
  empty: { fontSize: 13, fontFamily: 'Inter-Regular', textAlign: 'center', padding: 20 },
});
