import { Plus } from 'lucide-react-native';
import type { ReactElement, ReactNode } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { colors, fonts } from '../theme';
import { Button, Empty, ErrorNote, Loading, Muted, Strong } from '.';
import type { Page } from '../api/types';

const SIZE = 20;

/**
 * Liste paginée côté serveur. « Afficher plus » agrandit la page demandée (100 éléments au plus,
 * limite des services) : au-delà, la recherche prend le relais.
 */
export function PagedList<T extends { id: string }>({ header, query, size, onMore, renderItem, emptyTitle, emptyText, create }: {
  header: ReactElement;
  query: { data?: Page<T>; error: unknown; loading: boolean; reload: () => Promise<void> };
  size: number;
  onMore: (size: number) => void;
  renderItem: (item: T) => ReactNode;
  emptyTitle: string;
  emptyText?: string;
  create?: { label: string; onPress: () => void };
}) {
  const { data, error, loading, reload } = query;
  const remaining = (data?.page.totalElements ?? 0) - (data?.content.length ?? 0);
  return (
    <View style={s.screen}>
      <FlatList
        data={data?.content ?? []} keyExtractor={(item) => item.id} renderItem={({ item }) => <>{renderItem(item)}</>}
        contentContainerStyle={s.content} keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={() => void reload()} colors={[colors.brand]} tintColor={colors.brand} />}
        ListHeaderComponent={<View style={s.header}>{header}<ErrorNote error={error} onRetry={() => void reload()} /></View>}
        ListEmptyComponent={data ? <Empty title={emptyTitle}>{emptyText}</Empty> : error ? undefined : <Loading />}
        ListFooterComponent={remaining > 0 ? (
          size < 100
            ? <Button title={`Afficher plus (${remaining} restants)`} variant="ghost" busy={loading} onPress={() => onMore(Math.min(100, size + SIZE))} />
            : <Muted style={s.more}>{remaining} autres éléments : affinez la recherche.</Muted>
        ) : undefined}
      />
      {create && (
        <Pressable accessibilityRole="button" accessibilityLabel={create.label} onPress={create.onPress} style={({ pressed }) => [s.fab, pressed && s.fabPressed]}>
          <Plus color={colors.night} size={22} strokeWidth={2.6} /><Strong style={s.fabText}>{create.label}</Strong>
        </Pressable>
      )}
    </View>
  );
}
export const INITIAL_SIZE = SIZE;

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  content: { padding: 18, paddingBottom: 100, gap: 10 },
  header: { gap: 14, marginBottom: 6 },
  more: { textAlign: 'center', paddingVertical: 12 },
  fab: { position: 'absolute', right: 18, bottom: 18, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 54, paddingHorizontal: 20, borderRadius: 27, backgroundColor: colors.sun, boxShadow: '0 8px 20px rgba(13,43,38,0.28)' },
  fabPressed: { opacity: 0.85 },
  fabText: { color: colors.night, fontFamily: fonts.bold },
});
