import React from 'react';
import { Linking, Modal, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowDownLeft, ArrowUpRight, ExternalLink, X } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { AppText } from '@/components/common/AppText';
import { OsmMap } from '@/components/map/OsmMap';
import { AttendancePunch, formatClock, shortAddress } from '@/services/api/attendance.api';

export function openInGoogleMaps(lat?: number | null, lng?: number | null) {
  if (lat == null || lng == null) return;
  Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`).catch(() => {});
}

type PunchLike = Pick<AttendancePunch, 'type' | 'punchedAt' | 'latitude' | 'longitude' | 'address'> & {
  accuracyM?: number | null;
  nearestGeofence?: { name: string } | null;
  officeName?: string | null;
};

// Bottom sheet showing where a punch was made, on the in-app map. A small
// button still hands the coordinates to Google Maps.
export function PunchLocationSheet({ punch, onClose }: { punch: PunchLike | null; onClose: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const lat = punch?.latitude;
  const lng = punch?.longitude;
  const visible = !!punch && lat != null && lng != null;
  const place = punch ? shortAddress(punch.address) ?? punch.nearestGeofence?.name ?? punch.officeName ?? null : null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.overlay} onPress={onClose} accessibilityLabel="Close map" />
      {visible && punch ? (
        <View style={[styles.sheet, { backgroundColor: theme.colors.surface, paddingBottom: insets.bottom + 16 }]}>
          <View style={[styles.handle, { backgroundColor: theme.colors.border }]} />
          <View style={styles.headRow}>
            {punch.type === 'IN' ? (
              <ArrowDownLeft size={18} color={theme.colors.success} />
            ) : (
              <ArrowUpRight size={18} color={theme.colors.error} />
            )}
            <View style={styles.flex1}>
              <AppText style={styles.title} color={theme.colors.text}>
                Clock-{punch.type === 'IN' ? 'in' : 'out'} · {formatClock(punch.punchedAt, true)}
              </AppText>
              {place ? (
                <AppText style={styles.place} color={theme.colors.textMuted} numberOfLines={2}>{place}</AppText>
              ) : null}
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={10} accessibilityLabel="Close">
              <X size={20} color={theme.colors.textMuted} />
            </TouchableOpacity>
          </View>

          <OsmMap latitude={lat!} longitude={lng!} height={260} />

          <View style={styles.footRow}>
            <AppText style={styles.coords} color={theme.colors.textMuted}>
              {lat!.toFixed(5)}, {lng!.toFixed(5)}
              {punch.accuracyM != null ? `  ·  ±${Math.round(punch.accuracyM)} m` : ''}
            </AppText>
            <TouchableOpacity
              onPress={() => openInGoogleMaps(lat, lng)}
              style={[styles.gmaps, { borderColor: theme.colors.border }]}
              accessibilityLabel="Open in Google Maps"
            >
              <ExternalLink size={12} color={theme.colors.primary} />
              <AppText style={styles.gmapsText} color={theme.colors.primary}>Google Maps</AppText>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { paddingHorizontal: 16, paddingTop: 10, borderTopLeftRadius: 20, borderTopRightRadius: 20, gap: 12 },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center' },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  title: { fontSize: 15, fontFamily: 'Inter-SemiBold' },
  place: { fontSize: 12, fontFamily: 'Inter-Regular', marginTop: 2 },
  footRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  coords: { fontSize: 11, fontFamily: 'Inter-Regular', flexShrink: 1 },
  gmaps: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 },
  gmapsText: { fontSize: 12, fontFamily: 'Inter-Medium' },
});
