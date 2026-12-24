import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, SlideInLeft, SlideOutLeft } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { AppText } from '@/components/common/AppText';

// App-wide toast. Call from anywhere (screens, hooks, services) — no context needed:
//   toast.success('Saved', 'Your details were updated.')
//   toast.error("Couldn't save", apiErrorMessage(err, 'Try again.'))
// <ToastHost /> is mounted once in AppProviders. A new toast replaces the one on screen.

export type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastItem {
  id: number;
  type: ToastType;
  title: string;
  message?: string;
  duration: number;
}

type Listener = (item: ToastItem) => void;
const listeners = new Set<Listener>();
let nextId = 1;

function show(type: ToastType, title: string, message?: string, duration?: number) {
  const item: ToastItem = {
    id: nextId++,
    type,
    title,
    message: message || undefined,
    // Errors and longer messages stay up a little longer so they can be read.
    duration: duration ?? (type === 'error' || (message?.length ?? 0) > 60 ? 4500 : 3000),
  };
  listeners.forEach(l => l(item));
}

export const toast = {
  show,
  success: (title: string, message?: string, duration?: number) => show('success', title, message, duration),
  error: (title: string, message?: string, duration?: number) => show('error', title, message, duration),
  info: (title: string, message?: string, duration?: number) => show('info', title, message, duration),
  warning: (title: string, message?: string, duration?: number) => show('warning', title, message, duration),
};

const ICONS = { success: CheckCircle2, error: AlertCircle, info: Info, warning: AlertTriangle } as const;

// Slides in from the left at the top, and back out to the left. Reanimated layout
// animations run on the UI thread; plain RN Animated lost its updates on Fabric
// and the toast stayed invisible.
const ENTER = SlideInLeft.duration(340).easing(Easing.out(Easing.cubic));
const EXIT = SlideOutLeft.duration(240).easing(Easing.in(Easing.cubic));

export function ToastHost() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [item, setItem] = useState<ToastItem | null>(null);

  const hide = useCallback(() => setItem(null), []);

  useEffect(() => {
    const listener: Listener = next => setItem(next);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  // Auto-hide; restarts whenever a new toast replaces the current one.
  const itemId = item?.id;
  const itemDuration = item?.duration;
  useEffect(() => {
    if (itemId === undefined || itemDuration === undefined) return;
    const timer = setTimeout(hide, itemDuration);
    return () => clearTimeout(timer);
  }, [itemId, itemDuration, hide]);

  const tone = item
    ? {
        success: { solid: theme.colors.successSolid, on: theme.colors.onSuccess, border: theme.colors.successBorder },
        error: { solid: theme.colors.errorSolid, on: theme.colors.onError, border: theme.colors.errorBorder },
        warning: { solid: theme.colors.warningSolid, on: theme.colors.onWarning, border: theme.colors.warningBorder },
        info: { solid: theme.colors.infoSolid, on: theme.colors.onInfo, border: theme.colors.infoBorder },
      }[item.type]
    : null;
  const Icon = item ? ICONS[item.type] : null;

  return (
    <View pointerEvents="box-none" style={[styles.host, { top: insets.top + 8 }]}>
      {item && tone && Icon ? (
        <Animated.View
          key={item.id}
          entering={ENTER}
          exiting={EXIT}
          style={[styles.toast, { backgroundColor: theme.colors.surface, borderColor: tone.border, borderLeftColor: tone.solid }]}
        >
          <Pressable
            onPress={hide}
            style={styles.row}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            accessibilityLabel={item.message ? `${item.title}. ${item.message}` : item.title}
          >
            <View style={[styles.iconWrap, { backgroundColor: tone.solid }]}>
              <Icon size={18} color={tone.on} strokeWidth={2.4} />
            </View>
            <View style={styles.body}>
              <AppText style={styles.title} color={theme.colors.text} numberOfLines={2}>{item.title}</AppText>
              {item.message ? (
                <AppText style={styles.message} color={theme.colors.textSecondary} numberOfLines={4}>{item.message}</AppText>
              ) : null}
            </View>
            <X size={16} color={theme.colors.textMuted} />
          </Pressable>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 12, right: 12, zIndex: 9999, elevation: 9999, alignItems: 'center' },
  toast: {
    width: '100%',
    maxWidth: 520,
    borderRadius: 12,
    borderWidth: 1,
    borderLeftWidth: 5,
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 14,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingLeft: 12, paddingRight: 14 },
  iconWrap: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 2 },
  title: { fontSize: 15, lineHeight: 20, fontFamily: 'Inter-SemiBold' },
  message: { fontSize: 13, lineHeight: 18, fontFamily: 'Inter-Regular' },
});
