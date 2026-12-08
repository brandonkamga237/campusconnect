import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Plus } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { cyclesApi, fieldsApi, levelsApi } from '../../api/academic';
import type { FieldCycle } from '../../api/types';
import type { StudiesStackParams } from '../../navigation/types';
import { colors } from '../../theme';
import { Body, Button, Card, Code, ConfirmSheet, ErrorNote, Heading, Loading, Muted, Row, Screen, StatusBadge, Strong, TextLink, Title, useToast } from '../../ui';
import { useAction, useAuth, useQuery } from '../../ui/hooks';

export function FieldScreen({ route }: NativeStackScreenProps<StudiesStackParams, 'Field'>) {
  const { id } = route.params;
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [removing, setRemoving] = useState<FieldCycle | null>(null);
  const { busy, error: actionError, run } = useAction();
  const { data, error, loading, reload } = useQuery(id, async () => {
    const [field, offered, cycles, levels] = await Promise.all([fieldsApi.get(id), fieldsApi.cycles(id), cyclesApi.list('ACTIVE'), levelsApi.list()]);
    return { field, offered, cycles, levels };
  });

  if (!data) return <Screen>{error ? <ErrorNote error={error} onRetry={reload} /> : <Loading />}</Screen>;
  const { field, offered, cycles, levels } = data;
  const available = cycles.filter((c) => !offered.some((o) => o.academicCycle.id === c.id));
  const change = (task: () => Promise<unknown>, message: string) => void run(async () => { await task(); toast(message); await reload(); });

  return (
    <Screen refreshing={loading} onRefresh={reload}>
      <ErrorNote error={error ?? actionError} />
      <View style={s.head}>
        <Row><Code>{field.code}</Code><StatusBadge status={field.status} /></Row>
        <Title>{field.name}</Title>
        {field.description && <Muted>{field.description}</Muted>}
      </View>
      <Card>
        <View><Muted>Département</Muted><Body>{field.department.name}</Body></View>
        <View><Muted>Faculté</Muted><Body>{field.faculty.name}</Body></View>
      </Card>

      <Heading>Cycles proposés</Heading>
      {offered.length === 0 && <Muted>Cette filière ne propose encore aucun cycle.</Muted>}
      {offered.map((item) => (
        <Card key={item.id} style={item.status !== 'ACTIVE' && s.inactive}>
          <Row><Strong style={s.flex}>{item.academicCycle.name}</Strong><StatusBadge status={item.status} /></Row>
          <Row style={s.wrap}>{levels.filter((l) => l.academicCycle.id === item.academicCycle.id).map((l) => <Code key={l.id}>{l.code}</Code>)}</Row>
          {isAdmin && (
            <Row style={s.actions}>
              <TextLink
                title={item.status === 'ACTIVE' ? 'Désactiver' : 'Activer'} disabled={busy}
                onPress={() => change(() => fieldsApi.setCycleStatus(id, item.academicCycle.id, item.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'), 'Cycle mis à jour.')}
              />
              <TextLink title="Retirer" disabled={busy} onPress={() => setRemoving(item)} />
            </Row>
          )}
        </Card>
      ))}
      {isAdmin && available.map((cycle) => (
        <Button
          key={cycle.id} title={`Ajouter ${cycle.name}`} variant="ghost" style={s.add} disabled={busy} icon={(c) => <Plus color={c} size={18} />}
          onPress={() => change(() => fieldsApi.addCycle(id, cycle.id), 'Cycle ajouté à la filière.')}
        />
      ))}

      {removing && (
        <ConfirmSheet
          title={`Retirer ${removing.academicCycle.name} ?`} confirmLabel="Retirer" onClose={() => setRemoving(null)}
          message="La filière ne proposera plus ce cycle. Le cycle lui-même n’est pas supprimé."
          onConfirm={async () => { await fieldsApi.removeCycle(id, removing.academicCycle.id); toast('Cycle retiré de la filière.'); await reload(); }}
        />
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  head: { gap: 8 },
  flex: { flex: 1 },
  wrap: { flexWrap: 'wrap' },
  actions: { gap: 20 },
  inactive: { opacity: 0.65 },
  add: { borderStyle: 'dashed', borderColor: colors.lineStrong },
});
