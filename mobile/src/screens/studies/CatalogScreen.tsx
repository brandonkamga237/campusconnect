import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ChevronRight, EllipsisVertical, GraduationCap } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ListQuery } from '../../api/academic';
import type { Ref } from '../../api/types';
import type { CatalogKind, StudiesStackParams } from '../../navigation/types';
import { colors } from '../../theme';
import { Button, Code, ConfirmSheet, ErrorNote, Heading, IconButton, Muted, Row, SearchField, Segmented, Sheet, StatusBadge, Strong, useToast } from '../../ui';
import { useAction, useAuth, useDebounced, useDialog, useQuery } from '../../ui/hooks';
import { INITIAL_SIZE, PagedList } from '../../ui/PagedList';
import { CatalogForm } from './CatalogForm';
import { CATALOGS, type CatalogRow } from './catalogs';

const KINDS = (Object.keys(CATALOGS) as CatalogKind[]).map((value) => ({ value, label: CATALOGS[value].label }));

type Dialog =
  | { kind: 'create' }
  | { kind: 'menu' | 'edit' | 'delete'; row: CatalogRow };

type Props = NativeStackScreenProps<StudiesStackParams, 'Catalog'>;

export function CatalogScreen(props: Props) {
  const { params } = props.route;
  const [kind, setKind] = useState<CatalogKind>(params?.kind ?? 'faculties');

  // L'accueil demande une liste précise alors que l'écran est peut-être déjà ouvert.
  useEffect(() => {
    if (params?.kind) setKind(params.kind);
  }, [params]);

  // `key` : chaque liste a son propre état, jamais les lignes de la précédente.
  return <CatalogList key={kind} {...props} kind={kind} onKindChange={setKind} />;
}

function CatalogList({ navigation, route, kind, onKindChange }: Props & { kind: CatalogKind; onKindChange: (kind: CatalogKind) => void }) {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const parentId = route.params?.parentId;
  const [q, setQ] = useState('');
  const [size, setSize] = useState(INITIAL_SIZE);
  const { dialog, open: openDialog, close, replace } = useDialog<Dialog>();
  const search = useDebounced(q.trim());
  const config = CATALOGS[kind];

  const request: ListQuery = { q: search, size, sort: 'name,asc', ...(parentId && config.parent && { [config.parent.param]: parentId }) };
  const query = useQuery(kind + JSON.stringify(request), () => config.list(request));
  const parents = useQuery<Ref[]>(`parents:${kind}`, async () => (isAdmin && config.parent ? config.parent.load() : []));

  function open(row: CatalogRow) {
    if (config.child) navigation.push('Catalog', { kind: config.child, parentId: row.id, parentName: row.name });
    else navigation.push('Field', { id: row.id });
  }

  const done = (message: string) => { toast(message); void query.reload(); };
  const editing = dialog?.kind === 'edit' ? dialog.row : undefined;
  const currentParent = editing && config.parent?.of(editing);

  return (
    <>
      <PagedList
        query={query} size={size} onMore={setSize} emptyTitle={search ? 'Aucun résultat' : config.emptyTitle}
        emptyText={search ? 'Modifiez la recherche.' : parentId ? 'Rien n’est encore rattaché ici.' : undefined}
        create={isAdmin ? { label: config.newLabel, onPress: () => openDialog({ kind: 'create' }) } : undefined}
        header={(
          <>
            {parentId ? <Heading>{config.label}</Heading> : (
              <>
                <Segmented options={KINDS} value={kind} onChange={onKindChange} />
                <Pressable accessibilityRole="button" accessibilityLabel="Cycles et niveaux" onPress={() => navigation.push('Cycles')} style={s.cycles}>
                  <GraduationCap color={colors.sun} size={22} /><Strong style={s.cyclesText}>Cycles et niveaux</Strong><ChevronRight color={colors.onNightSoft} size={20} />
                </Pressable>
              </>
            )}
            <SearchField value={q} onChangeText={setQ} placeholder="Rechercher un code ou un nom" />
          </>
        )}
        renderItem={(row) => (
          <View style={[s.item, row.status !== 'ACTIVE' && s.inactive]}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Ouvrir ${row.name}`} onPress={() => open(row)} style={({ pressed }) => [s.main, pressed && s.pressed]}>
              <View style={s.text}>
                <Strong>{row.name}</Strong>
                {config.subtitle(row) && <Muted numberOfLines={2}>{config.subtitle(row)}</Muted>}
                <Row><Code>{row.code}</Code>{row.status !== 'ACTIVE' && <StatusBadge status={row.status} />}</Row>
              </View>
              {!isAdmin && <ChevronRight color={colors.lineStrong} size={22} />}
            </Pressable>
            {isAdmin && <IconButton label={`Actions pour ${row.name}`} onPress={() => openDialog({ kind: 'menu', row })}><EllipsisVertical color={colors.inkSoft} size={22} /></IconButton>}
          </View>
        )}
      />

      {dialog?.kind === 'menu' && (
        <RowMenu
          row={dialog.row} onClose={close}
          onEdit={() => replace({ kind: 'edit', row: dialog.row })}
          onDelete={() => replace({ kind: 'delete', row: dialog.row })}
          onToggle={async () => {
            const next = dialog.row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
            await config.setStatus(dialog.row.id, next);
            done(`${dialog.row.name} : ${next === 'ACTIVE' ? 'activé' : 'désactivé'}.`);
          }}
        />
      )}
      {(dialog?.kind === 'create' || editing) && (
        <CatalogForm
          key={editing?.id ?? 'new'} title={editing ? config.editLabel : config.newLabel} initial={editing} onClose={close}
          parent={config.parent && {
            label: config.parent.label,
            emptyHint: config.parent.emptyHint,
            initialId: currentParent?.id ?? parentId ?? '',
            options: withCurrent(parents.data ?? [], currentParent),
          }}
          onSave={async (input, chosenParent) => {
            if (editing) await config.update(editing.id, input, chosenParent);
            else await config.create(input, chosenParent);
            done(editing ? 'Modifications enregistrées.' : `${input.name} : création réussie.`);
          }}
        />
      )}
      {dialog?.kind === 'delete' && (
        <ConfirmSheet
          title={`Supprimer ${dialog.row.name} ?`} message={config.deleteWarning} confirmLabel="Supprimer" onClose={close}
          onConfirm={async () => { await config.remove(dialog.row.id); done(`${dialog.row.name} : suppression réussie.`); }}
        />
      )}
    </>
  );
}

/** En modification, le parent actuel reste proposé même s'il est devenu inactif. */
function withCurrent(options: Ref[], current: Ref | undefined): Ref[] {
  return !current || options.some((o) => o.id === current.id) ? options : [current, ...options];
}

function RowMenu({ row, onEdit, onToggle, onDelete, onClose }: {
  row: CatalogRow; onEdit: () => void; onToggle: () => Promise<void>; onDelete: () => void; onClose: () => void;
}) {
  const { busy, error, run } = useAction();
  return (
    <Sheet title={row.name} onClose={onClose}>
      <ErrorNote error={error} />
      <Button title="Modifier" variant="secondary" onPress={onEdit} />
      <Button title={row.status === 'ACTIVE' ? 'Désactiver' : 'Activer'} variant="secondary" busy={busy} onPress={async () => { if (await run(onToggle)) onClose(); }} />
      <Button title="Supprimer" variant="danger" onPress={onDelete} />
    </Sheet>
  );
}

const s = StyleSheet.create({
  cycles: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingHorizontal: 16, borderRadius: 14, backgroundColor: colors.night },
  cyclesText: { flex: 1, color: colors.onNight },
  item: { flexDirection: 'row', alignItems: 'center', paddingRight: 6, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, overflow: 'hidden' },
  inactive: { opacity: 0.65 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: 15, minWidth: 0 },
  pressed: { backgroundColor: colors.page },
  text: { flex: 1, gap: 5, minWidth: 0, alignItems: 'flex-start' },
});
