import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { authApi } from '../../api/auth';
import type { AuthStackParams } from '../../navigation/types';
import { Body, Button, EmailField, ErrorNote, Heading, Muted, Note, Screen, TextField, TextLink } from '../../ui';
import { useAction } from '../../ui/hooks';
import { useNewPassword } from './useNewPassword';

export function RegisterScreen({ navigation }: NativeStackScreenProps<AuthStackParams, 'Register'>) {
  const [email, setEmail] = useState('');
  const newPassword = useNewPassword();
  const { busy, error, run } = useAction();

  async function submit() {
    if (!newPassword.validate()) return;
    await run(async () => {
      const user = await authApi.register(email.trim(), newPassword.password);
      navigation.replace('VerifyEmail', { email: user.email });
    });
  }

  return (
    <Screen>
      <Muted>Étape 1 : créez votre compte. Le dossier de candidature (CNI, diplôme et justificatif) se dépose ensuite sur le site.</Muted>
      <EmailField value={email} onChangeText={setEmail} />
      {newPassword.inputs('Mot de passe')}
      <ErrorNote error={error} />
      <Button title="Créer mon compte" busy={busy} disabled={!email.trim()} onPress={submit} />
    </Screen>
  );
}

/** Sur téléphone, on colle le code contenu dans l'email (le lien ouvre l'interface web). */
export function VerifyEmailScreen({ navigation, route }: NativeStackScreenProps<AuthStackParams, 'VerifyEmail'>) {
  const [email, setEmail] = useState(route.params?.email ?? '');
  const [code, setCode] = useState('');
  const [resent, setResent] = useState(false);
  const [done, setDone] = useState(false);
  const { busy, error, run } = useAction();

  if (done) {
    return (
      <Screen>
        <Note tone="success">Adresse confirmée. Votre compte est prêt.</Note>
        <Button title="Se connecter" onPress={() => navigation.popToTop()} />
      </Screen>
    );
  }
  return (
    <Screen>
      <Heading>Consultez vos emails</Heading>
      <Body>Un code de confirmation, valable 24 heures, a été envoyé{email ? ` à ${email}` : ''}. Collez-le ici.</Body>
      <TextField label="Code reçu par email" autoCapitalize="none" autoCorrect={false} value={code} onChangeText={setCode} />
      <ErrorNote error={error} />
      <Button title="Confirmer mon adresse" busy={busy} disabled={!code.trim()} onPress={() => void run(async () => {
        await authApi.verifyEmail(code.trim());
        setDone(true);
      })} />
      {!route.params?.email && <EmailField value={email} onChangeText={setEmail} />}
      {resent ? <Note tone="success">Email renvoyé. Seul le dernier code est valable.</Note> : (
        <TextLink title="Renvoyer l’email" disabled={busy || !email.trim()} onPress={() => void run(async () => {
          await authApi.resendVerification(email.trim());
          setResent(true);
        })} />
      )}
    </Screen>
  );
}
