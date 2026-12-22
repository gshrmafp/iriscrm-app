import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, StyleSheet, TouchableOpacity, View } from 'react-native';
import { RouteProp, useIsFocused, useNavigation, useRoute } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, useCameraDevice, useCameraPermission, usePhotoOutput } from 'react-native-vision-camera';
import ImageResizer from '@bam.tech/react-native-image-resizer';
import { X, Camera as CameraIcon, RefreshCcw, Check } from 'lucide-react-native';
import { AppText } from '@/components/common/AppText';
import { ATTENDANCE_KEYS, attendanceApi, formatTime, newIdempotencyKey } from '@/services/api/attendance.api';
import { apiErrorMessage } from '@/services/api/hrms.api';
import { PEOPLE_KEYS } from '@/services/api/people.api';
import { AttendanceStackParamList } from '@/features/attendance/navigation/types';

type Route = RouteProp<AttendanceStackParamList, 'SelfieCamera'>;

// Front-camera selfie for a punch: live preview → capture → review → upload.
// The photo is shrunk to ~640 px JPEG before upload (≈60–120 KB).
export function SelfieCameraScreen() {
  const navigation = useNavigation();
  const { params } = useRoute<Route>();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const queryClient = useQueryClient();
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('front');
  const photoOutput = usePhotoOutput({ targetResolution: { width: 1280, height: 960 }, containerFormat: 'jpeg', quality: 0.8 });
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [busy, setBusy] = useState<'capture' | 'upload' | null>(null);
  // One key per punch attempt; reused if the upload is retried after a network error.
  const attemptKey = useRef(newIdempotencyKey());
  const isIn = params.type === 'IN';

  useEffect(() => {
    if (!hasPermission && canRequestPermission) requestPermission();
  }, [hasPermission, canRequestPermission, requestPermission]);

  async function capture() {
    setBusy('capture');
    try {
      const file = await photoOutput.capturePhotoToFile({ enableShutterSound: false }, {});
      const resized = await ImageResizer.createResizedImage(`file://${file.filePath}`, 640, 853, 'JPEG', 60, 0, undefined, false, {
        mode: 'contain',
        onlyScaleDown: true,
      });
      setPhotoUri(resized.uri);
    } catch (error) {
      Alert.alert('Camera', apiErrorMessage(error, "Couldn't take the photo. Try again."));
    } finally {
      setBusy(null);
    }
  }

  async function upload() {
    if (!photoUri) return;
    setBusy('upload');
    try {
      const { data } = await attendanceApi.punch({
        type: params.type,
        latitude: params.latitude,
        longitude: params.longitude,
        accuracyM: params.accuracyM,
        isMocked: params.isMocked,
        idempotencyKey: attemptKey.current,
        selfieUri: photoUri,
      });
      await queryClient.invalidateQueries({ queryKey: ATTENDANCE_KEYS.root });
      // Home's Recent activity shows the new clock in / out.
      void queryClient.invalidateQueries({ queryKey: PEOPLE_KEYS.activity });
      Alert.alert(isIn ? 'Punched in' : 'Punched out', `${isIn ? 'Punched in' : 'Punched out'} at ${formatTime(data.punch.punchedAt)}`);
      navigation.goBack();
    } catch (error) {
      const code = (error as { response?: { data?: { error?: { code?: string } } } })?.response?.data?.error?.code;
      // A definite rejection gets a fresh key; a network failure keeps it so a retry can't double-punch.
      if (code) attemptKey.current = newIdempotencyKey();
      Alert.alert(isIn ? "Couldn't punch in" : "Couldn't punch out", apiErrorMessage(error, 'Something went wrong. Try again.'));
    } finally {
      setBusy(null);
    }
  }

  const blocked = !hasPermission && !canRequestPermission;

  return (
    <View style={styles.root}>
      {photoUri ? (
        <Image source={{ uri: photoUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : hasPermission && device ? (
        <Camera style={StyleSheet.absoluteFill} device={device} outputs={[photoOutput]} isActive={focused && !photoUri} />
      ) : (
        <View style={styles.center}>
          <AppText style={styles.message} color="#FFF">
            {blocked ? 'Camera permission is off. Allow the camera for IRIS in Settings to punch.' : !device && hasPermission ? 'No front camera found on this device.' : 'Waiting for camera permission…'}
          </AppText>
          {blocked ? (
            <TouchableOpacity onPress={() => Linking.openSettings()} style={styles.secondaryBtn}>
              <AppText style={styles.secondaryText} color="#FFF">Open Settings</AppText>
            </TouchableOpacity>
          ) : null}
        </View>
      )}

      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn} accessibilityLabel="Close">
          <X size={22} color="#FFF" />
        </TouchableOpacity>
        <AppText style={styles.title} color="#FFF">{isIn ? 'Selfie to punch in' : 'Selfie to punch out'}</AppText>
        <View style={styles.iconBtn} />
      </View>

      {!photoUri && hasPermission && device ? (
        <View style={styles.guide} pointerEvents="none">
          <View style={styles.oval} />
          <AppText style={styles.hint} color="#FFF">Keep your face inside the frame</AppText>
        </View>
      ) : null}

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 20 }]}>
        {photoUri ? (
          <>
            <TouchableOpacity onPress={() => setPhotoUri(null)} disabled={!!busy} style={styles.secondaryBtn}>
              <RefreshCcw size={18} color="#FFF" />
              <AppText style={styles.secondaryText} color="#FFF">Retake</AppText>
            </TouchableOpacity>
            <TouchableOpacity onPress={upload} disabled={!!busy} style={[styles.primaryBtn, { backgroundColor: isIn ? '#2563EB' : '#DC2626' }]}>
              {busy === 'upload' ? <ActivityIndicator color="#FFF" /> : <Check size={20} color="#FFF" />}
              <AppText style={styles.primaryText} color="#FFF">{isIn ? 'Punch in' : 'Punch out'}</AppText>
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity onPress={capture} disabled={!hasPermission || !device || !!busy} style={styles.shutter} accessibilityLabel="Take photo">
            {busy === 'capture' ? <ActivityIndicator color="#111" /> : <CameraIcon size={28} color="#111" />}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 },
  message: { fontSize: 15, fontFamily: 'Inter-Medium', textAlign: 'center' },
  topBar: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 12, backgroundColor: 'rgba(0,0,0,0.35)' },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 16, fontFamily: 'Inter-SemiBold' },
  guide: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', gap: 16 },
  oval: { width: 230, height: 300, borderRadius: 150, borderWidth: 3, borderColor: 'rgba(255,255,255,0.8)' },
  hint: { fontSize: 13, fontFamily: 'Inter-Medium' },
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, paddingTop: 20, backgroundColor: 'rgba(0,0,0,0.35)' },
  shutter: { width: 74, height: 74, borderRadius: 37, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center', borderWidth: 5, borderColor: 'rgba(255,255,255,0.4)' },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 24, height: 52, borderRadius: 14 },
  primaryText: { fontSize: 16, fontFamily: 'Inter-SemiBold' },
  secondaryBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, height: 52, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)' },
  secondaryText: { fontSize: 15, fontFamily: 'Inter-Medium' },
});
