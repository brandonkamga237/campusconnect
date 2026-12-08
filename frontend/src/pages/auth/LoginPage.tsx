import { KeyRound, ScanFace } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { authApi } from '../../api/auth';
import { ApiError, errorMessage, hasCode } from '../../api/errors';
import { getNotice, setSession } from '../../api/session';
import { useAuth } from '../../auth/useAuth';
import { Alert, Button, PasswordField, TextField } from '../../ui';
import { FaceCapture } from '../../ui/FaceCapture';
import { useAction, useTitle } from '../../ui/hooks';
import { ResendVerification } from './VerifyEmailPage';

// Une méthode de connexion = une entrée. Ajouter l'empreinte (WebAuthn) reviendra à en ajouter une.
const METHODS = [
  { id: 'password', label: 'Mot de passe', icon: KeyRound },
  { id: 'face', label: 'Visage', icon: ScanFace },
] as const;

export function LoginPage() {
  useTitle('Connexion');
  const { user } = useAuth();
  const location = useLocation();
  const [method, setMethod] = useState<(typeof METHODS)[number]['id']>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, run, setError } = useAction();
  const [missingEmail, setMissingEmail] = useState(false);

  if (user) return <Navigate to={(location.state as { from?: string } | null)?.from ?? '/'} replace />;

  function withPassword(e: FormEvent) {
    e.preventDefault();
    run(async () => {
      setSession(await authApi.login(email.trim(), password));
    });
  }

  function withFace(image: Blob) {
    if (!email.trim()) return setMissingEmail(true);
    run(async () => {
      setSession(await authApi.loginWithFace(email.trim(), image));
    });
  }

  const notice = getNotice();
  return (
    <>
      <h1>Connexion</h1>
      {notice && !error && <Alert tone="info">{notice}</Alert>}

      <div className="segmented" role="group" aria-label="Méthode de connexion">
        {METHODS.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" aria-pressed={method === id} onClick={() => { setMethod(id); setError(null); }}>
            <Icon aria-hidden="true" />{label}
          </button>
        ))}
      </div>

      <form onSubmit={withPassword} className="stack">
        <TextField
          label="Email" type="email" autoComplete="username" required autoFocus value={email}
          error={missingEmail ? 'Saisissez d’abord votre email : le visage est comparé à celui de ce compte.' : undefined}
          onChange={(e) => { setEmail(e.target.value); setMissingEmail(false); }}
        />
        {method === 'password' ? (
          <>
            <PasswordField label="Mot de passe" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            <LoginError error={error} email={email} />
            <Button type="submit" busy={busy} className="btn-block">Se connecter</Button>
          </>
        ) : (
          <>
            <FaceCapture label="Me reconnaître" busy={busy} onCapture={withFace} />
            <LoginError error={error} email={email} />
          </>
        )}
      </form>

      <p className="auth-links">
        <Link to="/forgot-password">Mot de passe oublié ?</Link>
        <Link to="/register">Créer un compte étudiant</Link>
      </p>
      <p className="staff-note">Enseignant ou personnel ? Votre compte est créé par l’administration.</p>
    </>
  );
}

function LoginError({ error, email }: { error: unknown; email: string }) {
  if (!error) return null;
  if (hasCode(error, 'EMAIL_NOT_VERIFIED')) {
    return <Alert tone="info">{errorMessage(error)} <ResendVerification email={email.trim()} /></Alert>;
  }
  if (hasCode(error, 'ACCOUNT_LOCKED')) return <LockedAlert error={error} />;
  return <Alert>{errorMessage(error)}</Alert>;
}

function LockedAlert({ error }: { error: ApiError }) {
  const [until] = useState(() => Date.now() + (error.retryAfter ?? 0) * 1000);
  const [left, setLeft] = useState(error.retryAfter ?? 0);
  useEffect(() => {
    const timer = setInterval(() => setLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000))), 1000);
    return () => clearInterval(timer);
  }, [until]);
  if (left === 0) return <Alert tone="info">Le verrouillage est terminé : vous pouvez réessayer.</Alert>;
  return (
    <Alert>
      {errorMessage(error)} Réessayez dans <strong className="countdown">{Math.floor(left / 60)} min {String(left % 60).padStart(2, '0')} s</strong>.
    </Alert>
  );
}
