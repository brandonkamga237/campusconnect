import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { BookOpen, Building2, GraduationCap, Landmark, ScanFace } from 'lucide-react-native';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cyclesApi, departmentsApi, facultiesApi, fieldsApi } from '../api/academic';
import { authApi } from '../api/auth';
import type { CatalogKind, TabParams } from '../navigation/types';
import { colors, fonts } from '../theme';
import { Body, Button, Card, ErrorNote, Heading, Muted, RoleBadge, Row, Strong, Title } from '../ui';
import { ALL_ROLES, formatDateTime, ROLE_LABELS } from '../ui/format';
import { useAuth, useQuery } from '../ui/hooks';
import { Seats } from '../ui/Seats';

// Seul le total nous intéresse : une page d'un élément suffit.
const total = async (list: Promise<{ page: { totalElements: number } }>) => (await list).page.totalElements;

export function HomeScreen({ navigation }: BottomTabScreenProps<TabParams, 'Home'>) {
  const insets = useSafeAreaInsets();
  const { user, isAdmin } = useAuth();
  const me = useQuery('me', authApi.me);
  const counts = useQuery('counts', async () => {
    const [faculties, departments, fields, cycles] = await Promise.all([
      total(facultiesApi.list({ size: 1 })), total(departmentsApi.list({ size: 1 })), total(fieldsApi.list({ size: 1 })), cyclesApi.list(),
    ]);
    return { faculties, departments, fields, cycles: cycles.length };
  });
  const roles = useQuery('roles', () => (isAdmin ? Promise.all(ALL_ROLES.map((role) => total(authApi.users({ role, size: 1 })))) : Promise.resolve(null)));

  const open = (kind: CatalogKind) => navigation.navigate('Studies', { screen: 'Catalog', params: { kind } });
  const tiles = [
    { label: 'Facultés', value: counts.data?.faculties, Icon: Landmark, onPress: () => open('faculties') },
    { label: 'Départements', value: counts.data?.departments, Icon: Building2, onPress: () => open('departments') },
    { label: 'Filières', value: counts.data?.fields, Icon: BookOpen, onPress: () => open('fields') },
    { label: 'Cycles', value: counts.data?.cycles, Icon: GraduationCap, onPress: () => navigation.navigate('Studies', { screen: 'Cycles', initial: false }) },
  ];
  const reload = () => { void me.reload(); void counts.reload(); void roles.reload(); };

  return (
    <ScrollView style={s.screen} refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}>
      <View style={[s.hero, { paddingTop: insets.top + 26 }]}>
        <View style={s.seats}><Seats width={340} rows={9} /></View>
        <Title style={s.onNight}>Bonjour</Title>
        <Body style={s.onNight}>{user?.email}</Body>
        <Row style={s.wrap}>{user?.roles.map((r) => <RoleBadge key={r} role={r} />)}</Row>
        {me.data && <Muted style={s.soft}>Dernière connexion : {formatDateTime(me.data.lastLoginAt)}</Muted>}
      </View>

      <View style={s.content}>
        <ErrorNote error={counts.error ?? me.error} onRetry={reload} />
        <View style={s.tiles}>
          {tiles.map(({ label, value, Icon, onPress }) => (
            <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.tile, pressed && s.tilePressed]}>
              <Icon color={colors.brand} size={26} />
              <Body style={s.number}>{value ?? '…'}</Body>
              <Muted>{label}</Muted>
            </Pressable>
          ))}
        </View>

        {me.data && !me.data.faceEnrolled && (
          <Card>
            <Row style={s.top}><ScanFace color={colors.brand} size={28} /><Body style={s.flex}>Enregistrez votre visage pour vous connecter sans taper votre mot de passe.</Body></Row>
            <Button title="Enregistrer mon visage" variant="secondary" onPress={() => navigation.navigate('Account')} />
          </Card>
        )}

        {roles.data && (
          <Card>
            <Heading>Comptes</Heading>
            {ALL_ROLES.map((role, i) => (
              <Row key={role} style={s.between}><Body>{ROLE_LABELS[role]}</Body><Strong>{roles.data?.[i]}</Strong></Row>
            ))}
            <Button title="Gérer les comptes" variant="secondary" onPress={() => navigation.navigate('Users')} />
          </Card>
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  hero: { backgroundColor: colors.night, paddingHorizontal: 20, paddingBottom: 26, gap: 8, overflow: 'hidden' },
  seats: { position: 'absolute', right: -110, bottom: -14, opacity: 0.7 },
  onNight: { color: colors.onNight },
  soft: { color: colors.onNightSoft },
  wrap: { flexWrap: 'wrap' },
  flex: { flex: 1 },
  top: { alignItems: 'flex-start', gap: 12 },
  between: { justifyContent: 'space-between' },
  content: { padding: 18, gap: 16, paddingBottom: 36 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { flexBasis: '45%', flexGrow: 1, gap: 2, padding: 16, borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  tilePressed: { borderColor: colors.brand },
  number: { fontFamily: fonts.display, fontSize: 32, lineHeight: 40 },
});
