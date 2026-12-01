import { useState } from 'react';
import { PasswordField } from '../../ui';

/** Mot de passe + confirmation, avec les règles de auth-service (8 à 128 caractères). */
export function useNewPassword() {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const passwordError = password.length < 8 ? 'Au moins 8 caractères.' : undefined;
  const confirmationError = password !== confirmation ? 'Les deux mots de passe sont différents.' : undefined;

  return {
    password,
    /** À appeler à l'envoi : affiche les erreurs et dit si la saisie est valable. */
    validate() {
      setSubmitted(true);
      return !passwordError && !confirmationError;
    },
    reset() {
      setPassword('');
      setConfirmation('');
      setSubmitted(false);
    },
    inputs: (label: string) => (
      <>
        <PasswordField
          label={label} autoComplete="new-password" maxLength={128} value={password} hint="Au moins 8 caractères."
          error={submitted ? passwordError : undefined} onChange={(e) => setPassword(e.target.value)}
        />
        <PasswordField
          label="Confirmez le mot de passe" autoComplete="new-password" maxLength={128} value={confirmation}
          error={submitted ? confirmationError : undefined} onChange={(e) => setConfirmation(e.target.value)}
        />
      </>
    ),
  };
}
