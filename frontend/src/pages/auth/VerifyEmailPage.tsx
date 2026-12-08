import { BadgeCheck, MailX } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { authApi } from '../../api/auth';
import { errorMessage } from '../../api/errors';
import { Button, ErrorAlert, Loading, TextField } from '../../ui';
import { useAction, useTitle } from '../../ui/hooks';

/** Lien « Renvoyer l'email ». Le service répond toujours 202, que le compte existe ou non. */
export function ResendVerification({ email }: { email: string }) {
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useAction();
  if (sent) return <span role="status">Email renvoyé.</span>;
  return (
    <>
      <button type="button" className="link" disabled={busy || !email} onClick={() => run(async () => {
        await authApi.resendVerification(email);
        setSent(true);
      })}>
        Renvoyer l’email
      </button>
      {error ? <span role="alert"> {errorMessage(error)}</span> : null}
    </>
  );
}

// Le jeton est à usage unique : une seule requête par jeton, même si React monte la page deux fois.
const verifications = new Map<string, Promise<void>>();
function verifyOnce(token: string): Promise<void> {
  let verification = verifications.get(token);
  if (!verification) {
    verification = authApi.verifyEmail(token);
    verifications.set(token, verification);
  }
  return verification;
}

export function VerifyEmailPage() {
  useTitle('Confirmation de l’email');
  const token = useSearchParams()[0].get('token');
  const [state, setState] = useState<'pending' | 'done' | { error: unknown }>('pending');

  useEffect(() => {
    if (!token) return;
    verifyOnce(token).then(() => setState('done'), (error: unknown) => setState({ error }));
  }, [token]);

  if (token && state === 'pending') return <Loading />;
  if (state === 'done') {
    return (
      <div className="auth-result">
        <span className="result-icon"><BadgeCheck /></span>
        <h1>Adresse confirmée</h1>
        <p>Votre compte est prêt. Vous pouvez vous connecter.</p>
        <Link className="btn btn-primary btn-block" to="/login">Se connecter</Link>
      </div>
    );
  }
  return (
    <div className="auth-result">
      <span className="result-icon result-icon-error"><MailX /></span>
      <h1>Lien non valable</h1>
      <p>{typeof state === 'object' ? errorMessage(state.error) : 'Ce lien est incomplet.'} Demandez un nouvel email de confirmation.</p>
      <ResendForm />
    </div>
  );
}

function ResendForm() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useAction();

  function submit(e: FormEvent) {
    e.preventDefault();
    run(async () => {
      await authApi.resendVerification(email.trim());
      setSent(true);
    });
  }

  if (sent) return <p role="status">Si un compte non confirmé existe pour <strong>{email}</strong>, un email vient d’être envoyé.</p>;
  return (
    <form onSubmit={submit} className="stack">
      <TextField label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <ErrorAlert error={error} />
      <Button type="submit" busy={busy} className="btn-block">Renvoyer l’email</Button>
    </form>
  );
}
