import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { authApi } from '../api/auth';
import type { Role, User, UserStatus } from '../api/types';
import { colors } from '../theme';
import { Badge, Button, Chips, EmailField, ErrorNote, Muted, Note, RoleBadge, Row, SearchField, Sheet, StatusBadge, Strong, useToast } from '../ui';
import { ALL_ROLES, formatDateTime, ROLE_LABELS } from '../ui/format';
import { useAction, useAuth, useDebounced, useQuery } from '../ui/hooks';
import { INITIAL_SIZE, PagedList } from '../ui/PagedList';
import { useNewPassword } from './auth/useNewPassword';

const ROLE_OPTIONS = ALL_ROLES.map((value) => ({ value, label: ROLE_LABELS[value] }));
const STATUS_OPTIONS = [{ value: 'ACTIVE' as UserStatus, label: 'Actif' }, { value: 'DISABLED' as UserStatus, label: 'Désactivé' }];
const isLocked = (user: User) => !!user.lockedUntil && new Date(user.lockedUntil) > new Date();
const toggle = (roles: Role[], role: Role) => (roles.includes(role) ? roles.filter((r) => r !== role) : [...roles, role]);

export function UsersScreen() {
  const [q, setQ] = useState('');
  const [role, setRole] = useState<Role | ''>('');
  const [size, setSize] = useState(INITIAL_SIZE);
  const [editing, setEditing] = useState<User | 'new' | null>(null);
  const search = useDebounced(q.trim());
  const request = { q: search, role, size };
  const query = useQuery(JSON.stringify(request), () => authApi.users(request));
  const close = () => setEditing(null);

  return (
    <>
      <PagedList
        query={query} size={size} onMore={setSize} emptyTitle="Aucun compte trouvé" emptyText="Modifiez la recherche ou les filtres."
        create={{ label: 'Nouveau compte', onPress: () => setEditing('new') }}
        header={(
          <>
            <SearchField value={q} onChangeText={setQ} placeholder="Rechercher un email" />
            <Chips scroll options={ROLE_OPTIONS} selected={role ? [role] : []} onToggle={(r) => setRole(r === role ? '' : r)} />
          </>
        )}
        renderItem={(user) => (
          <Pressable accessibilityRole="button" accessibilityLabel={`Modifier ${user.email}`} onPress={() => setEditing(user)} style={({ pressed }) => [s.item, pressed && s.pressed]}>
            <View style={s.avatar}><Strong style={s.initial}>{user.email[0].toUpperCase()}</Strong></View>
            <View style={s.flex}>
              <Strong numberOfLines={1}>{user.email}</Strong>
              <Row style={s.wrap}>
                {user.roles.map((r) => <RoleBadge key={r} role={r} />)}
                {user.status !== 'ACTIVE' && <StatusBadge status={user.status} />}
                {isLocked(user) && <Badge label="Verrouillé" bg={colors.sunTint} fg={colors.sunInk} />}
                {!user.emailVerified && <Badge label="À confirmer" bg={colors.sunTint} fg={colors.sunInk} />}
              </Row>
            </View>
          </Pressable>
        )}
      />
      {editing === 'new' && <CreateUser onClose={close} onSaved={query.reload} />}
      {editing && editing !== 'new' && <EditUser user={editing} onClose={close} onSaved={query.reload} />}
    </>
  );
}

interface FormProps { onClose: () => void; onSaved: () => Promise<void> }

function CreateUser({ onClose, onSaved }: FormProps) {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [roles, setRoles] = useState<Role[]>(['LECTURER']);
  const newPassword = useNewPassword();
  const { busy, error, run } = useAction();

  function submit() {
    if (!newPassword.validate()) return;
    void run(async () => {
      await authApi.createUser({ email: email.trim(), password: newPassword.password, roles });
      toast('Compte créé.');
      onClose();
      await onSaved();
    });
  }

  return (
    <Sheet title="Nouveau compte" onClose={onClose}>
      <Muted>Le compte est utilisable tout de suite, sans confirmation d’email.</Muted>
      <EmailField value={email} onChangeText={setEmail} autoComplete="off" />
      <Chips label="Rôles" options={ROLE_OPTIONS} selected={roles} onToggle={(r) => setRoles(toggle(roles, r))} />
      {newPassword.inputs('Mot de passe initial')}
      <ErrorNote error={error} />
      <Button title="Créer le compte" busy={busy} disabled={!email.trim() || roles.length === 0} onPress={submit} />
    </Sheet>
  );
}

function EditUser({ user, onClose, onSaved }: FormProps & { user: User }) {
  const toast = useToast();
  const { user: current } = useAuth();
  const [status, setStatus] = useState<UserStatus>(user.status);
  const [roles, setRoles] = useState<Role[]>(user.roles);
  const { busy, error, run } = useAction();
  const isSelf = current?.id === user.id;

  function save(body: { status?: UserStatus; roles?: Role[] }, message: string) {
    void run(async () => {
      await authApi.updateUser(user.id, body);
      toast(message);
      onClose();
      await onSaved();
    });
  }

  return (
    <Sheet title="Modifier le compte" onClose={onClose}>
      <View><Strong>{user.email}</Strong><Muted>Dernière connexion : {formatDateTime(user.lastLoginAt)}</Muted></View>
      {isLocked(user) && (
        <>
          <Note tone="info">{`Verrouillé jusqu’au ${formatDateTime(user.lockedUntil)} après trop d’échecs de connexion.`}</Note>
          <Button title="Déverrouiller" variant="secondary" busy={busy} onPress={() => save({ status: 'ACTIVE' }, 'Compte déverrouillé.')} />
        </>
      )}
      {isSelf ? <Muted>Vous ne pouvez pas désactiver votre propre compte.</Muted>
        : <Chips label="Statut" options={STATUS_OPTIONS} selected={[status]} onToggle={setStatus} />}
      <Chips label="Rôles" options={ROLE_OPTIONS} selected={roles} onToggle={(r) => setRoles(toggle(roles, r))} />
      <Muted>Un changement de rôle prend effet au prochain renouvellement de session (1 h au plus).</Muted>
      <ErrorNote error={error} />
      {/* Le statut n'est envoyé que s'il change : renvoyer ACTIVE lèverait aussi un verrouillage. */}
      <Button title="Enregistrer" busy={busy} disabled={roles.length === 0} onPress={() => save({ roles, ...(status !== user.status && { status }) }, 'Compte mis à jour.')} />
    </Sheet>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0, gap: 5 },
  wrap: { flexWrap: 'wrap', gap: 6 },
  pressed: { borderColor: colors.brand },
  item: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brandTint },
  initial: { color: colors.brandStrong, fontSize: 18 },
});
