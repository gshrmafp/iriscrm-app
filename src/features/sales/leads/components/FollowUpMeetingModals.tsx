import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/design-system';
import { AppText } from '@/components/common/AppText';
import { AppButton } from '@/components/common/AppButton';
import { LIMITS } from '@/utils/validation/patterns';

// Shared by LeadDetailScreen (every Lead Journey accordion section) and
// LeadCreateScreen (inline logging right after Step 1/Step 2 are locked) —
// extracted so both screens open the exact same follow-up/meeting logging UI
// instead of maintaining two copies.

export function useKeyboardVisible() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const showEvent = Platform.OS === 'android' ? 'keyboardDidShow' : 'keyboardWillShow';
    const hideEvent = Platform.OS === 'android' ? 'keyboardDidHide' : 'keyboardWillHide';
    const showSub = Keyboard.addListener(showEvent, () => setVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setVisible(false));
    return () => { showSub.remove(); hideSub.remove(); };
  }, []);
  return visible;
}

// Log Meeting — single required note field (max 400, with a counter), GPS
// captured silently in the background (no visible location UI) reusing the
// same silent-capture hook LeadDetailScreen and OpportunityDetailScreen both
// use, mirroring Step 1's GPS-capture logic in LeadCreateScreen.
export function MeetingModal({ visible, onClose, onSubmit, loading }: {
  visible: boolean; onClose: () => void;
  onSubmit: (data: { note: string }) => void; loading: boolean;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) { setNote(''); setError(null); }
  }, [visible]);

  const save = () => {
    if (!note.trim()) { setError('Write what was discussed'); return; }
    onSubmit({ note: note.trim() });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={st.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={[st.modalSheet, { backgroundColor: theme.colors.surface, paddingBottom: 20 + (keyboardVisible ? 0 : insets.bottom) }]}>
          <View style={[st.modalHandle, { backgroundColor: theme.colors.border }]} />
          <AppText style={st.modalTitle} color={theme.colors.text}>Log Meeting</AppText>
          <TextInput value={note} onChangeText={t => { setNote(t.slice(0, LIMITS.note)); if (error) setError(null); }} placeholder="What was discussed at the meeting…" placeholderTextColor={theme.colors.textMuted}
            multiline maxLength={LIMITS.note} style={[st.noteInput, { backgroundColor: theme.colors.surfaceAlt, color: theme.colors.text }, error ? { borderWidth: 1, borderColor: theme.colors.error } : null]} />
          <View style={st.noteFooter}>
            <AppText style={st.noteError} color={theme.colors.error}>{error ?? ''}</AppText>
            <AppText style={st.noteCount} color={theme.colors.textMuted}>{note.length}/{LIMITS.note}</AppText>
          </View>
          <View style={st.modalActions}>
            <TouchableOpacity onPress={onClose} style={[st.cancelBtn, { borderColor: theme.colors.border }]}>
              <AppText style={{ fontSize: 14, fontFamily: 'Inter-Medium', color: theme.colors.textSecondary }}>Cancel</AppText>
            </TouchableOpacity>
            <AppButton label="Save" onPress={save} loading={loading} style={{ flex: 1 }} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function FollowUpModal({ visible, onClose, onSubmit, loading }: {
  visible: boolean; onClose: () => void;
  onSubmit: (data: { note: string; channel: string }) => void; loading: boolean;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();
  const [note, setNote] = useState('');
  const [channel, setChannel] = useState('call');
  const [error, setError] = useState<string | null>(null);
  const channels = ['call', 'email', 'meeting'];

  useEffect(() => {
    if (visible) { setNote(''); setChannel('call'); setError(null); }
  }, [visible]);

  const save = () => {
    if (!note.trim()) { setError('Write a short note about this follow-up'); return; }
    onSubmit({ note: note.trim(), channel });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={st.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={[st.modalSheet, { backgroundColor: theme.colors.surface, paddingBottom: 20 + (keyboardVisible ? 0 : insets.bottom) }]}>
          <View style={[st.modalHandle, { backgroundColor: theme.colors.border }]} />
          <AppText style={st.modalTitle} color={theme.colors.text}>Log Follow-up</AppText>
          <View style={st.channelRow}>
            {channels.map(c => (
              <TouchableOpacity key={c} onPress={() => setChannel(c)}
                style={[st.channelChip, { backgroundColor: channel === c ? theme.colors.primary : theme.colors.surfaceAlt }]}>
                <AppText style={{ fontSize: 12, fontFamily: 'Inter-Medium', color: channel === c ? '#FFF' : theme.colors.textSecondary, textTransform: 'capitalize' }}>{c}</AppText>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput value={note} onChangeText={t => { setNote(t); if (error) setError(null); }} placeholder="Notes from this interaction…" placeholderTextColor={theme.colors.textMuted}
            multiline maxLength={LIMITS.longNote} style={[st.noteInput, { backgroundColor: theme.colors.surfaceAlt, color: theme.colors.text }, error ? { borderWidth: 1, borderColor: theme.colors.error } : null]} />
          <View style={st.noteFooter}>
            <AppText style={st.noteError} color={theme.colors.error}>{error ?? ''}</AppText>
            <AppText style={st.noteCount} color={theme.colors.textMuted}>{note.length}/{LIMITS.longNote}</AppText>
          </View>
          <View style={st.modalActions}>
            <TouchableOpacity onPress={onClose} style={[st.cancelBtn, { borderColor: theme.colors.border }]}>
              <AppText style={{ fontSize: 14, fontFamily: 'Inter-Medium', color: theme.colors.textSecondary }}>Cancel</AppText>
            </TouchableOpacity>
            <AppButton label="Save" onPress={save} loading={loading} style={{ flex: 1 }} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const st = StyleSheet.create({
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  modalSheet: { padding: 20, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  modalHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 18 },
  modalTitle: { fontSize: 18, fontFamily: 'Inter-SemiBold', marginBottom: 16 },
  channelRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  channelChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  noteInput: { borderRadius: 12, padding: 14, fontSize: 14, fontFamily: 'Inter-Regular', minHeight: 100, textAlignVertical: 'top' },
  noteFooter: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 4, marginBottom: 16 },
  noteError: { flex: 1, fontSize: 12, fontFamily: 'Inter-Regular' },
  noteCount: { fontSize: 11, fontFamily: 'Inter-Regular' },
  modalActions: { flexDirection: 'row', gap: 10 },
  cancelBtn: { flex: 1, borderWidth: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 12, paddingVertical: 14 },
});
