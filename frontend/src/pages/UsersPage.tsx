import { Lock, MailWarning, Pencil, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { enrollmentsApi } from '../api/campus';
import { authApi } from '../api/auth';
import type { Role, User, UserStatus } from '../api/types';
import { useAuth } from '../auth/useAuth';
import { Button, EmptyState, ErrorAlert, IconButton, Loading, Modal, PageHeader, Pagination, RoleBadge, SearchInput, SelectField, StatusBadge, TextField, useToast } from '../ui';
import { ALL_ROLES, formatDate, formatDateTime, ROLE_LABELS } from '../ui/format';
import { useAction, useDebounced, useQuery, useTitle } from '../ui/hooks';
import { useNewPassword } from './auth/NewPassword';

const isLocked = (user: User) => !!user.lockedUntil && new Date(user.lockedUntil) > new Date();

export function UsersPage() {
  useTitle('Comptes');
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const [params] = useSearchParams();
  const [editing, setEditing] = useState<User | 'new' | null>(params.has('nouveau') ? 'new' : null);
  const search = useDebounced(q.trim());

  const query = { q: search, role, status, page };
  const { data, error, loading, reload } = useQuery(JSON.stringify(query), () => authApi.users(query));
  const filter = (set: (v: string) => void) => (value: string) => { set(value); setPage(0); };
  // Qui est réellement étudiant : ceux dont l'inscription est confirmée.
  const applications = useQuery('users-matricules', enrollmentsApi.all);
  const matricules = new Map(applications.data?.filter((a) => a.status === 'ENROLLED').map((a) => [a.studentId, a.matricule]));

  return (
    <>
      <PageHeader title="Comptes" actions={<Button icon={<Plus />} onClick={() => setEditing('new')}>Ajouter un enseignant</Button>}>
        Chacun crée son compte personnel et devient étudiant par une inscription. Les enseignants et administrateurs sont créés ici.
      </PageHeader>

      <div className="toolbar">
        <SearchInput value={q} onChange={filter(setQ)} placeholder="Rechercher un email" />
        <select aria-label="Rôle" value={role} onChange={(e) => filter(setRole)(e.target.value)}>
          <option value="">Tous les rôles</option>
          {ALL_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
        </select>
        <select aria-label="Statut" value={status} onChange={(e) => filter(setStatus)(e.target.value)}>
          <option value="">Tous les statuts</option>
          <option value="ACTIVE">Actifs</option>
          <option value="DISABLED">Désactivés</option>
        </select>
      </div>

      <ErrorAlert error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data?.content.length === 0 && <EmptyState title="Aucun compte trouvé">Modifiez la recherche ou les filtres.</EmptyState>}
      {data && data.content.length > 0 && (
        <div className={`card table-card ${loading ? 'is-loading' : ''}`}>
          <div className="table-scroll">
            <table>
              <thead><tr><th>Email</th><th>Rôles</th><th>Statut</th><th>Dernière connexion</th><th>Créé le</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {data.content.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <span className="cell-user"><span className="avatar avatar-sm">{user.email[0].toUpperCase()}</span>{user.email}</span>
                    </td>
                    <td><span className="badges">{user.roles.map((r) => <RoleBadge key={r} role={r} matricule={matricules.get(user.id)} />)}</span></td>
                    <td>
                      <span className="badges">
                        <StatusBadge status={user.status} />
                        {isLocked(user) && <span className="badge badge-warning" title={`Verrouillé jusqu’au ${formatDateTime(user.lockedUntil)}`}><Lock aria-hidden="true" />Verrouillé</span>}
                        {!user.emailVerified && <span className="badge badge-warning"><MailWarning aria-hidden="true" />À confirmer</span>}
                      </span>
                    </td>
                    <td className="nowrap">{formatDateTime(user.lastLoginAt)}</td>
                    <td className="nowrap">{formatDate(user.createdAt)}</td>
                    <td className="row-actions"><IconButton label={`Modifier ${user.email}`} onClick={() => setEditing(user)}><Pencil /></IconButton></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} onChange={setPage} />
        </div>
      )}

      {editing === 'new' && <CreateUserModal onClose={() => setEditing(null)} onSaved={reload} />}
      {editing && editing !== 'new' && <EditUserModal user={editing} onClose={() => setEditing(null)} onSaved={reload} />}
    </>
  );
}

interface ModalProps { onClose: () => void; onSaved: () => void }

function RolePicker({ roles, onChange, error }: { roles: Role[]; onChange: (roles: Role[]) => void; error?: string }) {
  return (
    <fieldset className="checks">
      <legend>Rôles</legend>
      {ALL_ROLES.map((role) => (
        <label key={role}>
          <input
            type="checkbox" checked={roles.includes(role)}
            onChange={(e) => onChange(e.target.checked ? [...roles, role] : roles.filter((r) => r !== role))}
          />
          {ROLE_LABELS[role]}
        </label>
      ))}
      {error && <p className="field-error">{error}</p>}
    </fieldset>
  );
}

function CreateUserModal({ onClose, onSaved }: ModalProps) {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [roles, setRoles] = useState<Role[]>(['LECTURER']);
  const newPassword = useNewPassword();
  const { busy, error, run } = useAction();

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!newPassword.validate() || roles.length === 0) return;
    run(async () => {
      await authApi.createUser({ email: email.trim(), password: newPassword.password, roles });
      toast('Compte créé.');
      onSaved();
      onClose();
    });
  }

  return (
    <Modal title="Ajouter un compte du personnel" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="modal-body stack">
          <p className="muted">Le compte est utilisable tout de suite, sans confirmation d’email.</p>
          <TextField label="Email" type="email" required autoFocus autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
          <RolePicker roles={roles} onChange={setRoles} error={roles.length === 0 ? 'Choisissez au moins un rôle.' : undefined} />
          {newPassword.inputs('Mot de passe initial')}
          <ErrorAlert error={error} />
        </div>
        <footer>
          <Button variant="secondary" onClick={onClose}>Annuler</Button>
          <Button type="submit" busy={busy}>Créer le compte</Button>
        </footer>
      </form>
    </Modal>
  );
}

function EditUserModal({ user, onClose, onSaved }: ModalProps & { user: User }) {
  const toast = useToast();
  const { user: current } = useAuth();
  const [status, setStatus] = useState<UserStatus>(user.status);
  const [roles, setRoles] = useState<Role[]>(user.roles);
  const { busy, error, run } = useAction();
  const locked = isLocked(user);
  const isSelf = current?.id === user.id;

  function save(body: { status?: UserStatus; roles?: Role[] }, message: string) {
    run(async () => {
      await authApi.updateUser(user.id, body);
      toast(message);
      onSaved();
      onClose();
    });
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (roles.length === 0) return;
    // N'envoyer le statut que s'il change : renvoyer ACTIVE lèverait aussi un verrouillage temporaire.
    save({ roles, ...(status !== user.status && { status }) }, 'Compte mis à jour.');
  }

  return (
    <Modal title="Modifier le compte" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="modal-body stack">
          <p className="cell-user"><span className="avatar">{user.email[0].toUpperCase()}</span><strong>{user.email}</strong></p>
          {locked && (
            <div className="callout">
              <span>Verrouillé jusqu’au {formatDateTime(user.lockedUntil)} après trop d’échecs de connexion.</span>
              <Button variant="secondary" busy={busy} onClick={() => save({ status: 'ACTIVE' }, 'Compte déverrouillé.')}>Déverrouiller</Button>
            </div>
          )}
          <SelectField label="Statut" value={status} disabled={isSelf} hint={isSelf ? 'Vous ne pouvez pas désactiver votre propre compte.' : 'Désactiver un compte ferme toutes ses sessions.'} onChange={(e) => setStatus(e.target.value as UserStatus)}>
            <option value="ACTIVE">Actif</option>
            <option value="DISABLED">Désactivé</option>
          </SelectField>
          <RolePicker roles={roles} onChange={setRoles} error={roles.length === 0 ? 'Choisissez au moins un rôle.' : undefined} />
          <p className="field-hint">Un changement de rôle prend effet au prochain renouvellement de session (1 h au plus).</p>
          <ErrorAlert error={error} />
        </div>
        <footer>
          <Button variant="secondary" onClick={onClose}>Annuler</Button>
          <Button type="submit" busy={busy}>Enregistrer</Button>
        </footer>
      </form>
    </Modal>
  );
}
