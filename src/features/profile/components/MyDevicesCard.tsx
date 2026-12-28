import React from 'react';
import { Alert, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Globe, Monitor, Smartphone } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { AppText } from '@/components/common/AppText';
import { toast } from '@/components/feedback/Toast';
import { SESSION_KEYS, sessionsApi, UserSession } from '@/services/api/sessions.api';
import { SkeletonSection } from '@/components/feedback';

function ago(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (mins < 2) return 'Active now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  const days = Math.round(hrs / 24);
  return days < 30 ? `${days} d ago` : new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

const ICON = { ANDROID: Smartphone, IOS: Smartphone, WEB: Globe, OTHER: Monitor } as const;

/** "Where you're signed in" — the user's own active devices, with remote sign-out. */
export function MyDevicesCard() {
  const theme = useTheme();
  const qc = useQueryClient();
  const { data, isLoading, isError } = useQuery({
    queryKey: SESSION_KEYS.mine,
    queryFn: () => sessionsApi.mine().then(r => r.data),
    staleTime: 30_000,
  });
  const done = (title: string) => {
    toast.success(title);
    qc.invalidateQueries({ queryKey: ['sessions'] });
  };
  const fail = () => toast.error('Could not sign out', 'Please try again.');
  const signOutOne = useMutation({ mutationFn: (id: string) => sessionsApi.signOut(id), onSuccess: () => done('Device signed out'), onError: fail });
  const signOutOthers = useMutation({ mutationFn: () => sessionsApi.signOutOthers(), onSuccess: () => done('Other devices signed out'), onError: fail });

  const active = data?.active ?? [];
  const others = active.filter(s => !s.current).length;

  const confirmOne = (s: UserSession) =>
    Alert.alert('Sign out device', `Sign out of ${s.deviceName}? It will need to log in again.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => signOutOne.mutate(s.id) },
    ]);
  const confirmOthers = () =>
    Alert.alert('Sign out other devices', `Sign out of ${others} other device${others === 1 ? '' : 's'}? This phone stays signed in.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => signOutOthers.mutate() },
    ]);

  return (
    <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      {isLoading ? (
        <SkeletonSection rows={2} avatar style={styles.skeleton} />
      ) : isError ? (
        <AppText style={styles.empty} color={theme.colors.textMuted}>Couldn't load your devices.</AppText>
      ) : active.length === 0 ? (
        <AppText style={styles.empty} color={theme.colors.textMuted}>No active devices.</AppText>
      ) : (
        active.map((s, i) => {
          const Icon = ICON[s.platform] ?? Monitor;
          const detail = [s.model, s.osVersion].filter(Boolean).join(' · ');
          return (
            <View key={s.id} style={[styles.row, i < active.length - 1 || others > 0 ? { borderBottomColor: theme.colors.border } : styles.noBorder]}>
              <View style={[styles.icon, { backgroundColor: theme.colors.surfaceAlt }]}>
                <Icon size={17} color={theme.colors.textSecondary} strokeWidth={2} />
              </View>
              <View style={styles.flex1}>
                <View style={styles.nameRow}>
                  <AppText style={styles.name} color={theme.colors.text} numberOfLines={1}>{s.deviceName}</AppText>
                  {s.current ? (
                    <View style={[styles.tag, { backgroundColor: theme.colors.surfaceAlt }]}>
                      <AppText style={styles.tagText} color={theme.colors.primary}>This device</AppText>
                    </View>
                  ) : null}
                </View>
                {detail ? <AppText style={styles.sub} color={theme.colors.textMuted} numberOfLines={1}>{detail}</AppText> : null}
                <AppText style={styles.sub} color={theme.colors.textMuted}>{s.current ? 'Active now' : ago(s.lastSeenAt)}</AppText>
              </View>
              {!s.current ? (
                <TouchableOpacity onPress={() => confirmOne(s)} disabled={signOutOne.isPending} hitSlop={8} style={styles.action}>
                  <AppText style={styles.actionText} color={theme.colors.error}>Sign out</AppText>
                </TouchableOpacity>
              ) : null}
            </View>
          );
        })
      )}
      {others > 0 ? (
        <TouchableOpacity onPress={confirmOthers} disabled={signOutOthers.isPending} style={styles.footer} activeOpacity={0.75}>
          <AppText style={styles.actionText} color={theme.colors.error}>
            {signOutOthers.isPending ? 'Signing out…' : 'Sign out all other devices'}
          </AppText>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  skeleton: { paddingVertical: 12 },
  card: { marginHorizontal: 16, borderRadius: 16, borderWidth: 1, overflow: 'hidden', marginBottom: 20 },
  center: { paddingVertical: 20, alignItems: 'center' },
  empty: { fontSize: 13, fontFamily: 'Inter-Regular', padding: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  noBorder: { borderBottomWidth: 0 },
  icon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  flex1: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontSize: 14, fontFamily: 'Inter-Medium', flexShrink: 1 },
  tag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  tagText: { fontSize: 10, fontFamily: 'Inter-SemiBold' },
  sub: { fontSize: 12, fontFamily: 'Inter-Regular', marginTop: 1 },
  action: { paddingVertical: 4 },
  actionText: { fontSize: 13, fontFamily: 'Inter-SemiBold' },
  footer: { paddingVertical: 13, alignItems: 'center' },
});
