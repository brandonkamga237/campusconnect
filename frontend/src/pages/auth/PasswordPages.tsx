import { MailCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { authApi } from '../../api/auth';
import { clearSession } from '../../api/session';
import { Alert, Button, ErrorAlert, TextField } from '../../ui';
import { useAction, useTitle } from '../../ui/hooks';
import { useNewPassword } from './NewPassword';

export function ForgotPasswordPage() {
  useTitle('Mot de passe oublié');
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useAction();

  function submit(e: FormEvent) {
    e.preventDefault();
    run(async () => {
      await authApi.forgotPassword(email.trim());
      setSent(true);
    });
  }

  if (sent) {
    return (
      <div className="auth-result">
        <span className="result-icon"><MailCheck /></span>
        <h1>Consultez vos emails</h1>
        <p>Si un compte existe pour <strong>{email}</strong>, un lien valable 30 minutes vient d’être envoyé.</p>
        <Link className="btn btn-secondary btn-block" to="/login">Retour à la connexion</Link>
      </div>
    );
  }
  return (
    <>
      <h1>Mot de passe oublié</h1>
      <p className="lead">Indiquez votre email : vous recevrez un lien pour en choisir un nouveau.</p>
      <form onSubmit={submit} className="stack">
        <TextField label="Email" type="email" autoComplete="username" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
        <ErrorAlert error={error} />
        <Button type="submit" busy={busy} className="btn-block">Envoyer le lien</Button>
      </form>
      <p className="auth-links"><Link to="/login">Retour à la connexion</Link></p>
    </>
  );
}

export function ResetPasswordPage() {
  useTitle('Nouveau mot de passe');
  const token = useSearchParams()[0].get('token');
  const navigate = useNavigate();
  const newPassword = useNewPassword();
  const { busy, error, run } = useAction();

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!token || !newPassword.validate()) return;
    run(async () => {
      await authApi.resetPassword(token, newPassword.password);
      clearSession('Mot de passe modifié. Connectez-vous avec le nouveau.');
      navigate('/login', { replace: true });
    });
  }

  return (
    <>
      <h1>Nouveau mot de passe</h1>
      {!token ? (
        <Alert>Ce lien est incomplet. Demandez-en un nouveau ci-dessous.</Alert>
      ) : (
        <form onSubmit={submit} className="stack">
          <p className="lead">Toutes vos sessions ouvertes seront fermées.</p>
          {newPassword.inputs('Nouveau mot de passe')}
          <ErrorAlert error={error} />
          <Button type="submit" busy={busy} className="btn-block">Enregistrer</Button>
        </form>
      )}
      <p className="auth-links">
        <Link to="/forgot-password">Demander un nouveau lien</Link>
        <Link to="/login">Connexion</Link>
      </p>
    </>
  );
}
