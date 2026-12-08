import { MailCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { authApi } from '../../api/auth';
import { Button, ErrorAlert, TextField } from '../../ui';
import { useAction, useTitle } from '../../ui/hooks';
import { useNewPassword } from './NewPassword';
import { ResendVerification } from './VerifyEmailPage';

export function RegisterPage() {
  useTitle('Créer un compte');
  const [email, setEmail] = useState('');
  const [registered, setRegistered] = useState<string | null>(null);
  const newPassword = useNewPassword();
  const { busy, error, run } = useAction();

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!newPassword.validate()) return;
    run(async () => {
      const user = await authApi.register(email.trim(), newPassword.password);
      setRegistered(user.email);
    });
  }

  if (registered) {
    return (
      <div className="auth-result">
        <span className="result-icon"><MailCheck /></span>
        <h1>Consultez vos emails</h1>
        <p>Un lien de confirmation a été envoyé à <strong>{registered}</strong>. Il est valable 24 heures.</p>
        <p>Rien reçu ? <ResendVerification email={registered} /></p>
        <Link className="btn btn-secondary btn-block" to="/login">Aller à la connexion</Link>
      </div>
    );
  }

  return (
    <>
      <h1>Créer mon compte</h1>
      <p className="lead">Un compte ne fait pas encore de vous un étudiant : vous déposerez ensuite votre dossier d’inscription.</p>
      <form onSubmit={submit} className="stack">
        <TextField label="Email" type="email" autoComplete="username" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
        {newPassword.inputs('Mot de passe')}
        <ErrorAlert error={error} />
        <Button type="submit" busy={busy} className="btn-block">Créer mon compte</Button>
      </form>
      <p className="auth-links"><Link to="/login">J’ai déjà un compte</Link></p>
    </>
  );
}
