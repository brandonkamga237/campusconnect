import { CameraView, useCameraPermissions } from 'expo-camera';
import { Camera, CameraOff } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { preparePhoto, type Photo } from '../api/photo';
import { colors } from '../theme';
import { Body, Button, Loading, Note } from '.';

/** Caméra frontale avec cadrage. La photo n'est jamais enregistrée dans la galerie. */
export function FaceCamera({ label, busy, onCapture }: { label: string; busy: boolean; onCapture: (photo: Photo) => void }) {
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [ready, setReady] = useState(false);
  const [taking, setTaking] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!permission) return <Loading />;
  if (!permission.granted) {
    return (
      <View style={[s.frame, s.refused]}>
        <CameraOff color={colors.sun} size={34} />
        <Body style={s.message}>Autorisez la caméra pour utiliser votre visage.</Body>
        <Button
          title={permission.canAskAgain ? 'Autoriser la caméra' : 'Ouvrir les réglages'} variant="secondary"
          onPress={() => void (permission.canAskAgain ? requestPermission() : Linking.openSettings())}
        />
      </View>
    );
  }

  async function capture() {
    setTaking(true);
    setFailed(false);
    try {
      const picture = await camera.current!.takePictureAsync({ quality: 0.9 });
      onCapture(await preparePhoto(picture.uri));
    } catch {
      setFailed(true);
    } finally {
      setTaking(false);
    }
  }

  return (
    <View style={s.wrap}>
      <View style={s.frame}>
        <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="front" onCameraReady={() => setReady(true)} />
        <View pointerEvents="none" style={s.oval} />
      </View>
      {failed && <Note>La photo n’a pas pu être prise. Réessayez.</Note>}
      <Button title={label} icon={(c) => <Camera color={c} size={20} />} disabled={!ready} busy={busy || taking} onPress={() => void capture()} />
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 12 },
  frame: { aspectRatio: 1, borderRadius: 20, overflow: 'hidden', backgroundColor: colors.night, alignItems: 'center', justifyContent: 'center' },
  refused: { gap: 14, padding: 24 },
  message: { color: colors.onNight, textAlign: 'center' },
  oval: { width: '62%', height: '82%', borderWidth: 3, borderColor: colors.sun, borderRadius: '50%' },
});
