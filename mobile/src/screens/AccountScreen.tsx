import { LogOut, ScanFace, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { authApi } from '../api/auth';
import type { Photo } from '../api/photo';
import { clearSession } from '../api/session';
import { colors } from '../theme';
import { Badge, Body, Button, Card, ConfirmSheet, ErrorNote, Heading, Loading, Muted, PasswordField, RoleBadge, Row, Screen, Strong, useToast } from '../ui';
import { FaceCamera } from '../ui/FaceCamera';
import { formatDate, formatDateTime } from '../ui/format';
import { logout, useAction, useQuery } from '../ui/hooks';
import { useNewPassword } from './auth/useNewPassword';

const MAX_SAMPLES = 3; // face.max-templates (auth-service)

export function AccountScreen() {
  const me = useQuery('me', authApi.me);
  return (
    <Screen refreshing={me.loading && !!me.data} onRefresh={me.reload}>
      <ErrorNote error={me.error} onRetry={me.reload} />
      {!me.data && !me.error && <Loading />}
      {me.data && (
        <Card>
          <Heading>Profil</Heading>
          <View><Muted>Email</Muted><Strong>{me.data.email}</Strong></View>
          <Row style={s.wrap}>
            {me.data.roles.map((r) => <RoleBadge key={r} role={r} />)}
            {me.data.emailVerified && <Badge label="Email confirmé" bg={colors.brandTint} fg={colors.brandStrong} />}
          </Row>
          <View><Muted>Dernière connexion</Muted><Body>{formatDateTime(me.data.lastLoginAt)}</Body></View>
          <View><Muted>Compte créé le</Muted><Body>{formatDate(me.data.createdAt)}</Body></View>
        </Card>
      )}
      <FaceCard />
      <PasswordCard />
      <Button title="Se déconnecter" variant="secondary" icon={(c) => <LogOut color={c} size={20} />} onPress={() => void logout()} />
    </Screen>
  );
}

function FaceCard() {
  const toast = useToast();
  const faces = useQuery('faces', authApi.faces);
  const [camera, setCamera] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { busy, error, run, setError } = useAction();
  const count = faces.data?.length ?? 0;
  const full = count >= MAX_SAMPLES;

  function enroll(photo: Photo) {
    void run(async () => {
      await authApi.enrollFace(photo);
      toast('Capture enregistrée.');
      if (count + 1 >= MAX_SAMPLES) setCamera(false);
      await faces.reload();
    });
  }

  return (
    <Card>
      <Row style={s.between}><Heading>Connexion par visage</Heading><Muted>{`${count} / ${MAX_SAMPLES}`}</Muted></Row>
      <Muted>Trois captures sous des angles différents améliorent la reconnaissance. Aucune photo n’est conservée : seule une empreinte numérique chiffrée est enregistrée.</Muted>
      <ErrorNote error={faces.error} onRetry={faces.reload} />
      <Row>
        {Array.from({ length: MAX_SAMPLES }, (_, i) => {
          const done = i < count;
          return (
            <View key={i} style={[s.sample, done && s.sampleDone]}>
              <ScanFace color={done ? colors.brandStrong : colors.inkSoft} size={28} />
              <Muted style={done && { color: colors.brandStrong }}>{done ? 'Faite' : 'À faire'}</Muted>
            </View>
          );
        })}
      </Row>
      {camera && !full && <FaceCamera label={`Prendre la capture ${count + 1}`} busy={busy} onCapture={enroll} />}
      <ErrorNote error={error} />
      {!full && faces.data && (
        <Button
          title={camera ? 'Fermer la caméra' : count ? 'Ajouter une capture' : 'Enregistrer mon visage'} variant={camera ? 'ghost' : 'secondary'}
          onPress={() => { setCamera(!camera); setError(null); }}
        />
      )}
      {count > 0 && <Button title="Supprimer mes captures" variant="ghost" icon={() => <Trash2 color={colors.danger} size={18} />} onPress={() => setConfirming(true)} />}
      {confirming && (
        <ConfirmSheet
          title="Supprimer vos captures ?" confirmLabel="Supprimer" onClose={() => setConfirming(false)}
          message="La connexion par visage ne fonctionnera plus tant que vous n’aurez pas enregistré de nouvelles captures."
          onConfirm={async () => {
            await authApi.deleteFaces();
            setError(null);
            toast('Captures supprimées.');
            await faces.reload();
          }}
        />
      )}
    </Card>
  );
}

function PasswordCard() {
  const [current, setCurrent] = useState('');
  const newPassword = useNewPassword();
  const { busy, error, run } = useAction();

  function submit() {
    if (!newPassword.validate()) return;
    void run(async () => {
      await authApi.changePassword(current, newPassword.password);
      // Le service a fermé toutes les sessions, celle-ci comprise.
      await clearSession('Mot de passe modifié. Connectez-vous avec le nouveau.');
    });
  }

  return (
    <Card>
      <Heading>Mot de passe</Heading>
      <PasswordField label="Mot de passe actuel" autoComplete="current-password" value={current} onChangeText={setCurrent} />
      {newPassword.inputs('Nouveau mot de passe')}
      <Muted>Toutes vos sessions seront fermées : il faudra vous reconnecter.</Muted>
      <ErrorNote error={error} />
      <Button title="Changer le mot de passe" variant="secondary" busy={busy} disabled={!current} onPress={submit} />
    </Card>
  );
}

const s = StyleSheet.create({
  wrap: { flexWrap: 'wrap' },
  between: { justifyContent: 'space-between' },
  sample: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 14, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.lineStrong },
  sampleDone: { borderStyle: 'solid', borderColor: colors.brand, backgroundColor: colors.brandTint },
});
