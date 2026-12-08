import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { KeyRound, ScanFace } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { authApi } from '../../api/auth';
import { errorMessage, hasCode, type ApiError } from '../../api/errors';
import type { Photo } from '../../api/photo';
import { getNotice, setSession } from '../../api/session';
import type { AuthStackParams } from '../../navigation/types';
import { colors } from '../../theme';
import { Button, EmailField, ErrorNote, Note, PasswordField, Row, Segmented, Strong, TextLink, Title } from '../../ui';
import { FaceCamera } from '../../ui/FaceCamera';
import { useAction } from '../../ui/hooks';
import { LogoMark, Seats } from '../../ui/Seats';

type Method = 'password' | 'face';
// Une méthode de connexion = une entrée. Ajouter l'empreinte (WebAuthn) reviendra à en ajouter une.
const METHODS = [
  { value: 'password' as Method, label: 'Mot de passe', icon: (c: string) => <KeyRound color={c} size={18} /> },
  { value: 'face' as Method, label: 'Visage', icon: (c: string) => <ScanFace color={c} size={18} /> },
];

export function LoginScreen({ navigation }: NativeStackScreenProps<AuthStackParams, 'Login'>) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [method, setMethod] = useState<Method>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [missing, setMissing] = useState(false);
  const { busy, error, run, setError } = useAction();
  const notice = getNotice();

  function withPassword() {
    if (!email.trim() || !password) return setMissing(true);
    void run(async () => { await setSession(await authApi.login(email.trim(), password)); });
  }

  function withFace(photo: Photo) {
    if (!email.trim()) return setMissing(true);
    void run(async () => { await setSession(await authApi.loginWithFace(email.trim(), photo)); });
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}>
        <View style={[s.hero, { paddingTop: insets.top + 22 }]}>
          <Row><LogoMark /><Strong style={s.brand}>CampusConnect</Strong></Row>
          <Title style={s.pitch}>Votre place{'\n'}est ici.</Title>
          <View style={s.seats}><Seats width={width * 1.1} rows={9} lit={9} /></View>
        </View>

        <View style={s.form}>
          {notice && !error && <Note tone="info">{notice}</Note>}
          <Segmented options={METHODS} value={method} onChange={(m) => { setMethod(m); setError(null); setMissing(false); }} />
          <EmailField
            value={email} onChangeText={(v) => { setEmail(v); setMissing(false); }}
            error={missing && !email.trim() ? 'Saisissez votre email.' : undefined}
          />
          {method === 'password' ? (
            <>
              <PasswordField
                label="Mot de passe" autoComplete="current-password" value={password} onSubmitEditing={withPassword}
                onChangeText={(v) => { setPassword(v); setMissing(false); }}
                error={missing && !password ? 'Saisissez votre mot de passe.' : undefined}
              />
              <LoginError error={error} onVerify={() => navigation.navigate('VerifyEmail', { email: email.trim() })} />
              <Button title="Se connecter" busy={busy} onPress={withPassword} />
            </>
          ) : (
            <>
              <FaceCamera label="Me reconnaître" busy={busy} onCapture={withFace} />
              <LoginError error={error} onVerify={() => navigation.navigate('VerifyEmail', { email: email.trim() })} />
            </>
          )}
          <View style={s.links}>
            <TextLink title="Créer un compte étudiant" onPress={() => navigation.navigate('Register')} />
            <TextLink title="Mot de passe oublié ?" onPress={() => navigation.navigate('ForgotPassword')} />
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function LoginError({ error, onVerify }: { error: unknown; onVerify: () => void }) {
  if (hasCode(error, 'EMAIL_NOT_VERIFIED')) {
    return <Note tone="info" action={<TextLink title="Saisir le code reçu" onPress={onVerify} />}>{errorMessage(error)}</Note>;
  }
  if (hasCode(error, 'ACCOUNT_LOCKED')) return <LockedNote error={error} />;
  return <ErrorNote error={error} />;
}

function LockedNote({ error }: { error: ApiError }) {
  const [until] = useState(() => Date.now() + (error.retryAfter ?? 0) * 1000);
  const [left, setLeft] = useState(error.retryAfter ?? 0);
  useEffect(() => {
    const timer = setInterval(() => setLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000))), 1000);
    return () => clearInterval(timer);
  }, [until]);
  if (left === 0) return <Note tone="info">Le verrouillage est terminé : vous pouvez réessayer.</Note>;
  return <Note>{`${errorMessage(error)} Réessayez dans ${Math.floor(left / 60)} min ${String(left % 60).padStart(2, '0')} s.`}</Note>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  hero: { backgroundColor: colors.night, paddingHorizontal: 22, height: 300, overflow: 'hidden', gap: 22 },
  brand: { color: colors.onNight, fontSize: 18 },
  pitch: { color: colors.onNight, fontSize: 40, lineHeight: 42, letterSpacing: -1.2, zIndex: 1 },
  seats: { position: 'absolute', right: -130, bottom: -40, opacity: 0.8 },
  form: { padding: 22, gap: 18 },
  links: { gap: 10, alignItems: 'flex-start' },
});
