import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { authApi } from '../../api/auth';
import type { AuthStackParams } from '../../navigation/types';
import { Body, Button, EmailField, ErrorNote, Muted, Note, Screen, TextField, TextLink } from '../../ui';
import { useAction } from '../../ui/hooks';
import { useNewPassword } from './useNewPassword';

export function ForgotPasswordScreen({ navigation }: NativeStackScreenProps<AuthStackParams, 'ForgotPassword'>) {
  const [email, setEmail] = useState('');
  const { busy, error, run } = useAction();
  return (
    <Screen>
      <Body>Indiquez votre email : vous recevrez un code pour choisir un nouveau mot de passe.</Body>
      <EmailField value={email} onChangeText={setEmail} />
      <ErrorNote error={error} />
      <Button title="Recevoir un code" busy={busy} disabled={!email.trim()} onPress={() => void run(async () => {
        await authApi.forgotPassword(email.trim());
        navigation.replace('ResetPassword', { email: email.trim() });
      })} />
      <TextLink title="J’ai déjà un code" onPress={() => navigation.replace('ResetPassword')} />
    </Screen>
  );
}

export function ResetPasswordScreen({ navigation, route }: NativeStackScreenProps<AuthStackParams, 'ResetPassword'>) {
  const [code, setCode] = useState('');
  const [done, setDone] = useState(false);
  const newPassword = useNewPassword();
  const { busy, error, run } = useAction();
  const email = route.params?.email;

  if (done) {
    return (
      <Screen>
        <Note tone="success">Mot de passe modifié. Connectez-vous avec le nouveau.</Note>
        <Button title="Se connecter" onPress={() => navigation.popToTop()} />
      </Screen>
    );
  }
  return (
    <Screen>
      {email && <Body>Si un compte existe pour {email}, un code valable 30 minutes vient d’être envoyé.</Body>}
      <TextField label="Code reçu par email" autoCapitalize="none" autoCorrect={false} value={code} onChangeText={setCode} />
      {newPassword.inputs('Nouveau mot de passe')}
      <Muted>Toutes vos sessions ouvertes seront fermées.</Muted>
      <ErrorNote error={error} />
      <Button title="Enregistrer" busy={busy} disabled={!code.trim()} onPress={() => {
        if (!newPassword.validate()) return;
        void run(async () => {
          await authApi.resetPassword(code.trim(), newPassword.password);
          setDone(true);
        });
      }} />
    </Screen>
  );
}
