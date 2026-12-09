import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors, spacing } from '../design/tokens';
import { HText } from '../components/atoms/HText';
import { HBadge } from '../components/atoms/HBadge';
import { HSearchInput } from '../components/atoms/HSearchInput';
import { HSectionHeader } from '../components/atoms/HSectionHeader';
import { HScreenHeader } from '../components/molecules/HScreenHeader';
import { GameCard, type GameItem } from '../components/molecules/GameCard';
import { BottomNavBar } from '../components/molecules/BottomNavBar';
import { api } from '../lib/api';
import type { ApiGameDto } from '../lib/api-types';

const FILTERS = ['TOUS', 'PC', 'PS5', 'XBOX', 'MOBILE'];

export function GamesScreen() {
  const [games, setGames]           = useState<GameItem[]>([]);
  const [activeFilter, setActiveFilter] = useState(0);
  const [query, setQuery]               = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const data = await api.get<ApiGameDto[]>('/games');
        if (cancelled) return;
        setGames(
          data.map((g) => ({
            id: String(g.igdbId),
            name: g.name,
            coverUrl: g.coverUrl,
            isFavorite: false,
            platforms: g.platforms,
          })),
        );
      } catch {
        // keep empty
      }
    }
    void load();
    return () => { cancelled = true; };
  }, []);

  const filtered  = games.filter((g) =>
    !query || g.name.toLowerCase().includes(query.toLowerCase()),
  );
  const favorites = filtered.filter((g) => g.isFavorite);
  const catalogue = filtered.filter((g) => !g.isFavorite);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <HScreenHeader
        title="Jeux"
        right={<HBadge variant="pill" label={`${games.length} JEUX`} />}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <HSearchInput placeholder="Rechercher un jeu .." value={query} onChangeText={setQuery} />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersRow}
        >
          {FILTERS.map((f, i) => (
            <TouchableOpacity
              key={f}
              style={[styles.filterChip, i === activeFilter && styles.filterChipActive]}
              onPress={() => setActiveFilter(i)}
            >
              <HText
                variant="navLabel"
                color={i === activeFilter ? colors.textOnAccent : colors.textMuted}
                style={styles.filterLabel}
              >
                {f}
              </HText>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {favorites.length > 0 && (
          <View style={styles.section}>
            <HSectionHeader title="MES FAVORIS" />
            <View style={styles.grid}>
              {favorites.map((g) => (
                <GameCard
                  key={g.id}
                  game={g}
                  onPress={() => router.push({ pathname: '/(app)/honk-wizard', params: { gameId: g.id } })}
                />
              ))}
            </View>
          </View>
        )}

        <View style={styles.section}>
          <HSectionHeader title="CATALOGUE" />
          <View style={styles.grid}>
            {catalogue.map((g) => (
              <GameCard
                key={g.id}
                game={g}
                onPress={() => router.push({ pathname: '/(app)/honk-wizard', params: { gameId: g.id } })}
              />
            ))}
          </View>
        </View>
      </ScrollView>

      <BottomNavBar activeTab="games" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root:    { flex: 1, backgroundColor: colors.bg },
  scroll:  { flex: 1 },
  content: { padding: spacing.xl, gap: spacing.xl, paddingBottom: spacing.xxl },
  filtersRow:      { gap: spacing.sm, paddingVertical: 2 },
  filterChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical:   9,
    borderRadius:      9999,
    backgroundColor:   colors.surface,
    borderWidth:       1,
    borderColor:       colors.textMuted,
  },
  filterChipActive: {
    backgroundColor: colors.accent,
    borderColor:     colors.accent,
  },
  filterLabel: { fontSize: 13 },
  section:     { gap: spacing.md },
  grid: {
    flexDirection: 'row',
    flexWrap:      'wrap',
    gap:           spacing.md,
  },
});
