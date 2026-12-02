import { EllipsisVertical, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { cyclesApi, levelsApi } from '../../api/academic';
import type { AcademicCycle, StudyLevel } from '../../api/types';
import { colors, fonts } from '../../theme';
import { Body, Button, Card, Code, ConfirmSheet, Empty, ErrorNote, Heading, IconButton, Loading, Muted, Row, Screen, Sheet, StatusBadge, Strong, TextField, useToast } from '../../ui';
import { useAction, useAuth, useDialog, useQuery } from '../../ui/hooks';
import { CatalogForm, codeError } from './CatalogForm';

type Dialog =
  | { kind: 'cycleForm'; cycle?: AcademicCycle }
  | { kind: 'levelForm'; cycle: AcademicCycle; level?: StudyLevel; position: number }
  | { kind: 'cycleMenu' | 'deleteCycle'; cycle: AcademicCycle }
  | { kind: 'levelMenu'; cycle: AcademicCycle; level: StudyLevel }
  | { kind: 'deleteLevel'; level: StudyLevel };

export function CyclesScreen() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const { dialog, open, close, replace } = useDialog<Dialog>();
  const toggle = useAction();
  const { data, error, loading, reload } = useQuery('cycles', async () => {
    const [cycles, levels] = await Promise.all([cyclesApi.list(), levelsApi.list()]);
    return { cycles, levels };
  });
  const done = (message: string) => { toast(message); void reload(); };

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <ErrorNote error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data?.cycles.length === 0 && <Empty title="Aucun cycle" />}
      {data?.cycles.map((cycle) => {
        const levels = data.levels.filter((l) => l.academicCycle.id === cycle.id);
        const position = Math.min(20, Math.max(0, ...levels.map((l) => l.position)) + 1);
        return (
          <Card key={cycle.id} style={cycle.status !== 'ACTIVE' && s.inactive}>
            <Row>
              <View style={s.flex}><Row><Code>{cycle.code}</Code><StatusBadge status={cycle.status} /></Row><Heading style={s.name}>{cycle.name}</Heading></View>
              {isAdmin && <IconButton label={`Actions pour ${cycle.name}`} onPress={() => open({ kind: 'cycleMenu', cycle })}><EllipsisVertical color={colors.inkSoft} size={22} /></IconButton>}
            </Row>
            {cycle.description && <Muted>{cycle.description}</Muted>}
            {levels.map((level) => (
              <View key={level.id} style={[s.step, { marginLeft: (Math.min(level.position, 6) - 1) * 12 }]}>
                <View style={s.position}><Body style={s.positionText}>{level.position}</Body></View>
                <Strong style={s.flex}>{level.name}</Strong>
                <Code>{level.code}</Code>
                {isAdmin && <IconButton label={`Actions pour ${level.name}`} onPress={() => open({ kind: 'levelMenu', cycle, level })}><EllipsisVertical color={colors.inkSoft} size={20} /></IconButton>}
              </View>
            ))}
            {levels.length === 0 && <Muted>Aucun niveau dans ce cycle.</Muted>}
            {isAdmin && <Button title="Ajouter un niveau" variant="ghost" icon={(c) => <Plus color={c} size={18} />} onPress={() => open({ kind: 'levelForm', cycle, position })} />}
          </Card>
        );
      })}
      {isAdmin && data && <Button title="Nouveau cycle" icon={(c) => <Plus color={c} size={20} />} onPress={() => open({ kind: 'cycleForm' })} />}

      {dialog?.kind === 'cycleMenu' && (
        <Sheet title={dialog.cycle.name} onClose={close}>
          <ErrorNote error={toggle.error} />
          <Button title="Modifier" variant="secondary" onPress={() => replace({ kind: 'cycleForm', cycle: dialog.cycle })} />
          <Button
            title={dialog.cycle.status === 'ACTIVE' ? 'Désactiver' : 'Activer'} variant="secondary" busy={toggle.busy}
            onPress={async () => {
              const ok = await toggle.run(async () => { await cyclesApi.setStatus(dialog.cycle.id, dialog.cycle.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'); });
              if (ok) { close(); done('Cycle mis à jour.'); }
            }}
          />
          <Button title="Supprimer" variant="danger" onPress={() => replace({ kind: 'deleteCycle', cycle: dialog.cycle })} />
        </Sheet>
      )}
      {dialog?.kind === 'levelMenu' && (
        <Sheet title={dialog.level.name} onClose={close}>
          <Button title="Modifier" variant="secondary" onPress={() => replace({ kind: 'levelForm', cycle: dialog.cycle, level: dialog.level, position: dialog.level.position })} />
          <Button title="Supprimer" variant="danger" onPress={() => replace({ kind: 'deleteLevel', level: dialog.level })} />
        </Sheet>
      )}
      {dialog?.kind === 'cycleForm' && (
        <CatalogForm
          title={dialog.cycle ? 'Modifier le cycle' : 'Nouveau cycle'} initial={dialog.cycle} onClose={close}
          onSave={async (input) => {
            if (dialog.cycle) await cyclesApi.update(dialog.cycle.id, input);
            else await cyclesApi.create(input);
            done(dialog.cycle ? 'Modifications enregistrées.' : `${input.name} : création réussie.`);
          }}
        />
      )}
      {dialog?.kind === 'levelForm' && <LevelForm cycle={dialog.cycle} level={dialog.level} position={dialog.position} onClose={close} onSaved={() => done('Niveau enregistré.')} />}
      {dialog?.kind === 'deleteCycle' && (
        <ConfirmSheet
          title={`Supprimer ${dialog.cycle.name} ?`} confirmLabel="Supprimer" onClose={close}
          message="La suppression est définitive. Elle est refusée si le cycle a des niveaux ou si une filière le propose."
          onConfirm={async () => { await cyclesApi.remove(dialog.cycle.id); done('Cycle supprimé.'); }}
        />
      )}
      {dialog?.kind === 'deleteLevel' && (
        <ConfirmSheet
          title={`Supprimer ${dialog.level.name} ?`} message="La suppression est définitive." confirmLabel="Supprimer" onClose={close}
          onConfirm={async () => { await levelsApi.remove(dialog.level.id); done('Niveau supprimé.'); }}
        />
      )}
    </Screen>
  );
}

function LevelForm({ cycle, level, position: initialPosition, onClose, onSaved }: {
  cycle: AcademicCycle; level?: StudyLevel; position: number; onClose: () => void; onSaved: () => void;
}) {
  const [code, setCode] = useState(level?.code ?? '');
  const [name, setName] = useState(level?.name ?? '');
  const [position, setPosition] = useState(String(initialPosition));
  const { busy, error, run } = useAction();
  const rank = Number(position);
  const validRank = Number.isInteger(rank) && rank >= 1 && rank <= 20;
  const complete = code.trim() && !codeError(code.trim()) && name.trim() && validRank;

  async function submit() {
    const body = { academicCycleId: cycle.id, code: code.trim(), name: name.trim(), position: rank };
    const ok = await run(async () => {
      if (level) await levelsApi.update(level.id, body);
      else await levelsApi.create(body);
    });
    if (ok) { onClose(); onSaved(); }
  }

  return (
    <Sheet title={level ? 'Modifier le niveau' : `Nouveau niveau de ${cycle.name}`} onClose={onClose}>
      <TextField label="Code" autoCapitalize="characters" autoCorrect={false} maxLength={20} value={code} onChangeText={setCode} error={codeError(code.trim())} hint="Enregistré en majuscules." />
      <TextField label="Nom" maxLength={150} value={name} onChangeText={setName} />
      <TextField label="Position" keyboardType="number-pad" maxLength={2} value={position} onChangeText={setPosition} hint="Rang dans le cycle, de 1 à 20." error={validRank ? undefined : 'Entre 1 et 20.'} />
      <ErrorNote error={error} />
      <Button title={level ? 'Enregistrer' : 'Créer'} busy={busy} disabled={!complete} onPress={() => void submit()} />
    </Sheet>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  name: { fontSize: 23, lineHeight: 30, marginTop: 4 },
  inactive: { opacity: 0.65 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingLeft: 12, paddingRight: 8, borderRadius: 12, backgroundColor: colors.page },
  position: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.night },
  positionText: { color: colors.sun, fontFamily: fonts.display, fontSize: 14, lineHeight: 18 },
});
