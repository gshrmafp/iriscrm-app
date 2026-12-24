import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, StyleSheet, TouchableOpacity, View } from 'react-native';
import { RouteProp, useIsFocused, useNavigation, useRoute } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, useCameraDevice, useCameraPermission, usePhotoOutput } from 'react-native-vision-camera';
import ImageResizer from '@bam.tech/react-native-image-resizer';
import { X, LogIn, LogOut, MapPin } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { AppText } from '@/components/common/AppText';
import { ATTENDANCE_KEYS, attendanceApi, formatTime, newIdempotencyKey } from '@/services/api/attendance.api';
import { apiErrorMessage } from '@/services/api/hrms.api';
import { PEOPLE_KEYS } from '@/services/api/people.api';
import { AttendanceStackParamList } from '@/features/attendance/navigation/types';
import { toast } from '@/components/feedback/Toast';

type Route = RouteProp<AttendanceStackParamList, 'SelfieCamera'>;
type Phase = 'live' | 'capturing' | 'uploading';

// The camera screen is always dark, whatever the app theme, so the preview reads well.
const BG = '#0B0F19';
const WHITE = '#FFFFFF';
const MUTED = 'rgba(255,255,255,0.68)';
const GLASS = 'rgba(255,255,255,0.12)';

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

// Front-camera selfie for a punch. One button: it takes the photo and clocks
// in/out in a single step (no review/retake). The photo is shrunk to ~640 px
// JPEG before upload (≈60–120 KB).
export function SelfieCameraScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const { params } = useRoute<Route>();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const queryClient = useQueryClient();
  const now = useClock();
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('front');
  const photoOutput = usePhotoOutput({ targetResolution: { width: 1280, height: 960 }, containerFormat: 'jpeg', quality: 0.8 });
  const [phase, setPhase] = useState<Phase>('live');
  // Shown frozen in the frame while the punch uploads.
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  // One key per punch attempt; reused if the upload is retried after a network error.
  const attemptKey = useRef(newIdempotencyKey());
  const isIn = params.type === 'IN';
  const actionColor = isIn ? theme.colors.primary : theme.colors.error;
  const ActionIcon = isIn ? LogIn : LogOut;

  useEffect(() => {
    if (!hasPermission && canRequestPermission) requestPermission();
  }, [hasPermission, canRequestPermission, requestPermission]);

  async function captureAndPunch() {
    let uri: string;
    setPhase('capturing');
    try {
      const file = await photoOutput.capturePhotoToFile({ enableShutterSound: false }, {});
      const resized = await ImageResizer.createResizedImage(`file://${file.filePath}`, 640, 853, 'JPEG', 60, 0, undefined, false, {
        mode: 'contain',
        onlyScaleDown: true,
      });
      uri = resized.uri;
    } catch (error) {
      setPhase('live');
      toast.error('Camera', apiErrorMessage(error, "Couldn't take the photo. Try again."));
      return;
    }

    setPhotoUri(uri);
    setPhase('uploading');
    try {
      const { data } = await attendanceApi.punch({
        type: params.type,
        latitude: params.latitude,
        longitude: params.longitude,
        accuracyM: params.accuracyM,
        isMocked: params.isMocked,
        idempotencyKey: attemptKey.current,
        selfieUri: uri,
      });
      await queryClient.invalidateQueries({ queryKey: ATTENDANCE_KEYS.root });
      // Home's Recent activity shows the new clock in / out.
      void queryClient.invalidateQueries({ queryKey: PEOPLE_KEYS.activity });
      toast.success(isIn ? 'Clocked in' : 'Clocked out', `${isIn ? 'Clocked in' : 'Clocked out'} at ${formatTime(data.punch.punchedAt)}`);
      navigation.goBack();
    } catch (error) {
      const code = (error as { response?: { data?: { error?: { code?: string } } } })?.response?.data?.error?.code;
      // A definite rejection gets a fresh key; a network failure keeps it so a retry can't double-punch.
      if (code) attemptKey.current = newIdempotencyKey();
      setPhotoUri(null);
      setPhase('live');
      toast.error(isIn ? "Couldn't clock in" : "Couldn't clock out", apiErrorMessage(error, 'Something went wrong. Try again.'));
    }
  }

  const blocked = !hasPermission && !canRequestPermission;
  const cameraReady = hasPermission && !!device;
  const busy = phase !== 'live';
  const status =
    phase === 'capturing' ? 'Hold still…' : phase === 'uploading' ? (isIn ? 'Clocking you in…' : 'Clocking you out…') : 'Keep your face inside the frame';
  const accuracy = typeof params.accuracyM === 'number' ? `±${Math.round(params.accuracyM)} m` : null;

  return (
    <View style={[styles.root, { paddingTop: insets.top + 6, paddingBottom: insets.bottom + 16 }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          disabled={phase === 'uploading'}
          style={styles.closeBtn}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <X size={20} color={WHITE} />
        </TouchableOpacity>
        <View style={styles.headerText}>
          <AppText style={styles.title} color={WHITE}>{isIn ? 'Clock In' : 'Clock Out'}</AppText>
          <AppText style={styles.subtitle} color={MUTED}>
            {now.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
          </AppText>
        </View>
        <View style={styles.closeBtn} />
      </View>

      {/* Bordered camera frame */}
      <View style={styles.frameArea}>
        <View style={[styles.frame, { borderColor: actionColor }]}>
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          ) : cameraReady ? (
            <Camera
              style={StyleSheet.absoluteFill}
              device={device}
              outputs={[photoOutput]}
              isActive={focused && !photoUri}
              implementationMode="compatible"
            />
          ) : (
            <View style={styles.center}>
              <AppText style={styles.message} color={WHITE}>
                {blocked
                  ? 'Camera permission is off. Allow the camera for IRIS in Settings to clock in.'
                  : hasPermission && !device
                    ? 'No front camera found on this device.'
                    : 'Waiting for camera permission…'}
              </AppText>
              {blocked ? (
                <TouchableOpacity onPress={() => Linking.openSettings()} style={styles.settingsBtn}>
                  <AppText style={styles.settingsText} color={WHITE}>Open Settings</AppText>
                </TouchableOpacity>
              ) : null}
            </View>
          )}

          {cameraReady ? (
            <View style={styles.guide} pointerEvents="none">
              <View style={[styles.oval, { borderColor: busy ? actionColor : 'rgba(255,255,255,0.85)' }]} />
            </View>
          ) : null}

          {/* Corner brackets */}
          <View pointerEvents="none" style={[styles.corner, styles.tl]} />
          <View pointerEvents="none" style={[styles.corner, styles.tr]} />
          <View pointerEvents="none" style={[styles.corner, styles.bl]} />
          <View pointerEvents="none" style={[styles.corner, styles.br]} />

          {cameraReady ? (
            <View style={styles.statusPill} pointerEvents="none">
              {busy ? <ActivityIndicator size="small" color={WHITE} /> : null}
              <AppText style={styles.statusText} color={WHITE}>{status}</AppText>
            </View>
          ) : null}
        </View>
      </View>

      {/* Time + location */}
      <View style={styles.meta}>
        <AppText style={styles.time} color={WHITE}>
          {now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })}
        </AppText>
        {accuracy ? (
          <View style={styles.locRow}>
            <MapPin size={13} color={MUTED} />
            <AppText style={styles.locText} color={MUTED}>Location captured · {accuracy}</AppText>
          </View>
        ) : null}
      </View>

      {/* Single action */}
      <TouchableOpacity
        onPress={captureAndPunch}
        disabled={!cameraReady || busy}
        activeOpacity={0.85}
        style={[styles.action, { backgroundColor: actionColor, opacity: !cameraReady ? 0.5 : 1 }]}
        accessibilityRole="button"
        accessibilityLabel={isIn ? 'Clock in' : 'Clock out'}
      >
        {busy ? <ActivityIndicator color={WHITE} /> : <ActionIcon size={20} color={WHITE} strokeWidth={2.2} />}
        <AppText style={styles.actionText} color={WHITE}>
          {phase === 'uploading' ? (isIn ? 'Clocking in…' : 'Clocking out…') : isIn ? 'Clock In' : 'Clock Out'}
        </AppText>
      </TouchableOpacity>
    </View>
  );
}

const CORNER = 28;
const CORNER_W = 4;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG, paddingHorizontal: 20 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 12 },
  closeBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: GLASS },
  headerText: { alignItems: 'center' },
  title: { fontSize: 17, lineHeight: 22, fontFamily: 'Inter-SemiBold' },
  subtitle: { fontSize: 12, lineHeight: 16, fontFamily: 'Inter-Medium' },

  frameArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  frame: {
    width: '100%',
    maxHeight: '100%',
    aspectRatio: 3 / 4,
    borderRadius: 24,
    borderWidth: 2,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 16 },
  message: { fontSize: 14, lineHeight: 20, fontFamily: 'Inter-Medium', textAlign: 'center' },
  settingsBtn: { paddingHorizontal: 18, height: 40, borderRadius: 10, justifyContent: 'center', backgroundColor: GLASS },
  settingsText: { fontSize: 14, fontFamily: 'Inter-SemiBold' },

  guide: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  oval: { width: '62%', aspectRatio: 0.78, borderRadius: 999, borderWidth: 2.5, borderStyle: 'dashed' },

  corner: { position: 'absolute', width: CORNER, height: CORNER, borderColor: WHITE },
  tl: { top: 14, left: 14, borderTopWidth: CORNER_W, borderLeftWidth: CORNER_W, borderTopLeftRadius: 10 },
  tr: { top: 14, right: 14, borderTopWidth: CORNER_W, borderRightWidth: CORNER_W, borderTopRightRadius: 10 },
  bl: { bottom: 14, left: 14, borderBottomWidth: CORNER_W, borderLeftWidth: CORNER_W, borderBottomLeftRadius: 10 },
  br: { bottom: 14, right: 14, borderBottomWidth: CORNER_W, borderRightWidth: CORNER_W, borderBottomRightRadius: 10 },

  statusPill: {
    position: 'absolute',
    bottom: 22,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  statusText: { fontSize: 13, lineHeight: 18, fontFamily: 'Inter-Medium' },

  meta: { alignItems: 'center', gap: 4, paddingTop: 16, paddingBottom: 16 },
  time: { fontSize: 28, lineHeight: 34, fontFamily: 'Inter-SemiBold', fontVariant: ['tabular-nums'] },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  locText: { fontSize: 12, lineHeight: 16, fontFamily: 'Inter-Medium' },

  action: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, height: 56, borderRadius: 14 },
  actionText: { fontSize: 17, lineHeight: 22, fontFamily: 'Inter-SemiBold' },
});
