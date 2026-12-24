import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, useCameraDevice, useCameraPermission, usePhotoOutput } from 'react-native-vision-camera';
import ImageResizer from '@bam.tech/react-native-image-resizer';
import { Camera as CameraIcon, Check, RefreshCcw, X } from 'lucide-react-native';
import { AppText } from '@/components/common/AppText';
import { LeaveStackParamList } from '@/features/leave/navigation/types';
import { toast } from '@/components/feedback/Toast';

// Back camera → photo of a medical certificate or other document → back to the form.
export function DocumentCameraScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<LeaveStackParamList>>();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('back');
  const photoOutput = usePhotoOutput({ targetResolution: { width: 1920, height: 1440 }, containerFormat: 'jpeg', quality: 0.85 });
  const [uri, setUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!hasPermission && canRequestPermission) requestPermission();
  }, [hasPermission, canRequestPermission, requestPermission]);

  async function capture() {
    setBusy(true);
    try {
      const file = await photoOutput.capturePhotoToFile({ enableShutterSound: false }, {});
      // Readable but small: ~1400 px JPEG.
      const resized = await ImageResizer.createResizedImage(`file://${file.filePath}`, 1400, 1400, 'JPEG', 75, 0, undefined, false, { mode: 'contain', onlyScaleDown: true });
      setUri(resized.uri);
    } catch {
      toast.error('Camera', "Couldn't take the photo. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const blocked = !hasPermission && !canRequestPermission;
  return (
    <View style={styles.root}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="contain" />
      ) : hasPermission && device ? (
        <Camera style={StyleSheet.absoluteFill} device={device} outputs={[photoOutput]} isActive={focused && !uri} />
      ) : (
        <View style={styles.center}>
          <AppText style={styles.message} color="#FFF">
            {blocked ? 'Camera permission is off. Allow the camera for IRIS in Settings.' : 'Waiting for camera permission…'}
          </AppText>
          {blocked ? (
            <TouchableOpacity onPress={() => Linking.openSettings()} style={styles.secondaryBtn}>
              <AppText style={styles.btnText} color="#FFF">Open Settings</AppText>
            </TouchableOpacity>
          ) : null}
        </View>
      )}
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn} accessibilityLabel="Close">
          <X size={22} color="#FFF" />
        </TouchableOpacity>
        <AppText style={styles.title} color="#FFF">Photo of document</AppText>
        <View style={styles.iconBtn} />
      </View>
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 20 }]}>
        {uri ? (
          <>
            <TouchableOpacity onPress={() => setUri(null)} style={styles.secondaryBtn}>
              <RefreshCcw size={18} color="#FFF" />
              <AppText style={styles.btnText} color="#FFF">Retake</AppText>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => navigation.navigate({ name: 'ApplyLeave', params: { attachmentUri: uri }, merge: true })} style={styles.primaryBtn}>
              <Check size={20} color="#FFF" />
              <AppText style={styles.btnText} color="#FFF">Use photo</AppText>
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity onPress={capture} disabled={!hasPermission || !device || busy} style={styles.shutter} accessibilityLabel="Take photo">
            {busy ? <ActivityIndicator color="#111" /> : <CameraIcon size={28} color="#111" />}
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
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, paddingTop: 20, backgroundColor: 'rgba(0,0,0,0.35)' },
  shutter: { width: 74, height: 74, borderRadius: 37, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center', borderWidth: 5, borderColor: 'rgba(255,255,255,0.4)' },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 24, height: 52, borderRadius: 14, backgroundColor: '#2563EB' },
  secondaryBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, height: 52, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)' },
  btnText: { fontSize: 15, fontFamily: 'Inter-Medium' },
});
