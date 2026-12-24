import React, { useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MapPin, X } from 'lucide-react-native';
import { AppText } from '@/components/common/AppText';
import { formatClock, shortAddress } from '@/services/api/attendance.api';
import { useSelfieSource } from '@/features/attendance/hooks/useAuthImage';
import { PunchLocationSheet } from '@/features/attendance/components/PunchLocationSheet';
import { AttendanceStackParamList } from '@/features/attendance/navigation/types';

const BG = '#111827';
const PANEL = '#1F2937';

export function SelfieViewerScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { params } = useRoute<RouteProp<AttendanceStackParamList, 'SelfieViewer'>>();
  const p = params.punch;
  const source = useSelfieSource(p.id);
  const [showMap, setShowMap] = useState(false);
  const kind = `${p.bypassAnywhere ? 'Remote ' : ''}Clock-${p.type}`;
  const date = new Date(p.punchedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', weekday: 'long', timeZone: 'Asia/Kolkata' });
  const place = shortAddress(p.address) ?? p.officeName ?? '';

  return (
    <View style={[styles.root, { backgroundColor: BG }]}>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn} accessibilityLabel="Close">
          <X size={24} color="#FFF" />
        </TouchableOpacity>
        <AppText style={styles.title} color="#FFF">View Selfie</AppText>
        <View style={styles.iconBtn} />
      </View>
      <View style={styles.center}>
        {source ? <Image source={source} style={styles.photo} resizeMode="contain" /> : <ActivityIndicator color="#FFF" />}
      </View>
      <View style={[styles.footer, { backgroundColor: PANEL, paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.footRow}>
          <View style={styles.flex1}>
            <AppText style={styles.kind} color="#9CA3AF">{kind}</AppText>
            <AppText style={styles.date} color="#FFF">{date}</AppText>
            {place ? <AppText style={styles.place} color="#9CA3AF" numberOfLines={2}>{place}</AppText> : null}
          </View>
          <AppText style={styles.time} color="#FFF">{formatClock(p.punchedAt, true)}</AppText>
        </View>
        {p.latitude != null ? (
          <TouchableOpacity onPress={() => setShowMap(true)} style={styles.mapBtn}>
            <MapPin size={16} color="#C4B5FD" />
            <AppText style={styles.mapText} color="#C4B5FD">View location on map</AppText>
          </TouchableOpacity>
        ) : null}
      </View>
      <PunchLocationSheet punch={showMap ? p : null} onClose={() => setShowMap(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 12 },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontFamily: 'Inter-SemiBold' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  photo: { width: '100%', height: '100%' },
  footer: { paddingHorizontal: 20, paddingTop: 16, gap: 12 },
  footRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  kind: { fontSize: 12, fontFamily: 'Inter-Regular' },
  date: { fontSize: 15, fontFamily: 'Inter-SemiBold', marginTop: 2 },
  place: { fontSize: 13, fontFamily: 'Inter-Regular', marginTop: 2 },
  time: { fontSize: 20, fontFamily: 'Inter-Bold' },
  mapBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  mapText: { fontSize: 13, fontFamily: 'Inter-SemiBold' },
});
