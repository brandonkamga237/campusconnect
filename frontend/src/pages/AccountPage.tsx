import { BadgeCheck, ScanFace, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { authApi } from '../api/auth';
import { enrollmentsApi } from '../api/campus';
import { clearSession } from '../api/session';
import type { Me } from '../api/types';
import { Button, ConfirmModal, ErrorAlert, Loading, PageHeader, PasswordField, RoleBadge, StatusBadge, useToast } from '../ui';
import { FaceCapture } from '../ui/FaceCapture';
import { formatDate, formatDateTime } from '../ui/format';
import { useAction, useQuery, useTitle } from '../ui/hooks';
import { useNewPassword } from './auth/NewPassword';

const MAX_SAMPLES = 3; // face.max-templates (auth-service)

export function AccountPage() {
  useTitle('Mon compte');
  const me = useQuery('me', authApi.me);

  return (
    <>
      <PageHeader title="Mon compte">Vos informations, votre mot de passe et la connexion par visage.</PageHeader>
      <ErrorAlert error={me.error} onRetry={me.reload} />
      {!me.data && !me.error && <Loading />}
      {me.data && (
        <div className="columns">
          <div className="stack-lg">
            <Profile me={me.data} />
            <ChangePassword />
          </div>
          <FaceSection />
        </div>
      )}
    </>
  );
}

function Profile({ me }: { me: Me }) {
  const applications = useQuery('my-matricule', async () => (me.roles.includes('STUDENT') ? enrollmentsApi.mine() : []));
  const matricule = applications.data?.find((a) => a.status === 'ENROLLED')?.matricule;
  return (
    <section className="card">
      <header className="card-header"><h2>Profil</h2><StatusBadge status={me.status} /></header>
      <dl className="details">
        <div>
          <dt>Email</dt>
          <dd>{me.email} {me.emailVerified && <span className="verified"><BadgeCheck aria-hidden="true" />confirmé</span>}</dd>
        </div>
        <div><dt>Qualité</dt><dd className="badges">{me.roles.map((r) => <RoleBadge key={r} role={r} matricule={matricule} />)}</dd></div>
        <div><dt>Dernière connexion</dt><dd>{formatDateTime(me.lastLoginAt)}</dd></div>
        <div><dt>Compte créé le</dt><dd>{formatDate(me.createdAt)}</dd></div>
      </dl>
    </section>
  );
}

function ChangePassword() {
  const [current, setCurrent] = useState('');
  const newPassword = useNewPassword();
  const { busy, error, run } = useAction();

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!newPassword.validate()) return;
    run(async () => {
      await authApi.changePassword(current, newPassword.password);
      // Le service a fermé toutes les sessions, celle-ci comprise.
      clearSession('Mot de passe modifié. Connectez-vous avec le nouveau.');
    });
  }

  return (
    <section className="card">
      <header className="card-header"><h2>Mot de passe</h2></header>
      <form onSubmit={submit} className="stack">
        <PasswordField label="Mot de passe actuel" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
        {newPassword.inputs('Nouveau mot de passe')}
        <ErrorAlert error={error} />
        <p className="field-hint">Toutes vos sessions seront fermées : il faudra vous reconnecter.</p>
        <Button type="submit" variant="secondary" busy={busy}>Changer le mot de passe</Button>
      </form>
    </section>
  );
}

function FaceSection() {
  const toast = useToast();
  const faces = useQuery('faces', authApi.faces);
  const [camera, setCamera] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { busy, error, run, setError } = useAction();
  const count = faces.data?.length ?? 0;
  const full = count >= MAX_SAMPLES;

  function enroll(image: Blob) {
    run(async () => {
      await authApi.enrollFace(image);
      toast('Capture enregistrée.');
      if (count + 1 >= MAX_SAMPLES) setCamera(false);
      faces.reload();
    });
  }

  return (
    <section className="card">
      <header className="card-header"><h2>Connexion par visage</h2><span className="muted">{count} / {MAX_SAMPLES}</span></header>
      <p className="muted">
        Trois captures sous des angles différents améliorent la reconnaissance. Aucune photo n’est conservée :
        seule une empreinte numérique chiffrée est enregistrée.
      </p>
      <ErrorAlert error={faces.error} onRetry={faces.reload} />

      <ol className="samples">
        {Array.from({ length: MAX_SAMPLES }, (_, i) => {
          const sample = faces.data?.[i];
          return (
            <li key={i} className={sample ? 'sample-done' : ''}>
              <ScanFace aria-hidden="true" />
              <strong>Capture {i + 1}</strong>
              <small>{sample ? formatDate(sample.createdAt) : 'À faire'}</small>
            </li>
          );
        })}
      </ol>

      {camera && !full && <FaceCapture label={`Prendre la capture ${count + 1}`} busy={busy} onCapture={enroll} />}
      <ErrorAlert error={error} />

      <div className="button-row">
        {!full && faces.data && (
          <Button variant={camera ? 'ghost' : 'primary'} icon={camera ? undefined : <ScanFace />} onClick={() => { setCamera(!camera); setError(null); }}>
            {camera ? 'Fermer la caméra' : count ? 'Ajouter une capture' : 'Enregistrer mon visage'}
          </Button>
        )}
        {count > 0 && <Button variant="ghost" className="text-danger" icon={<Trash2 />} onClick={() => setConfirming(true)}>Supprimer mes captures</Button>}
      </div>

      {confirming && (
        <ConfirmModal
          title="Supprimer vos captures ?" confirmLabel="Supprimer" onClose={() => setConfirming(false)}
          onConfirm={async () => {
            await authApi.deleteFaces();
            toast('Captures supprimées.');
            setError(null);
            faces.reload();
          }}
        >
          La connexion par visage ne fonctionnera plus tant que vous n’aurez pas enregistré de nouvelles captures.
        </ConfirmModal>
      )}
    </section>
  );
}
