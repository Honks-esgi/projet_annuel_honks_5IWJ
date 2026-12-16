import { useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { colors, spacing } from "../design/tokens";
import { HText } from "../components/atoms/HText";
import { HBadge } from "../components/atoms/HBadge";
import { HSearchInput } from "../components/atoms/HSearchInput";
import { HSectionHeader } from "../components/atoms/HSectionHeader";
import { HScreenHeader } from "../components/molecules/HScreenHeader";
import { GameCard, type GameItem } from "../components/molecules/GameCard";
import { useGames } from "../hooks/useGames";
import {
  filterGames,
  PLATFORM_FILTERS,
  type PlatformFilter,
} from "../lib/games";

function openWizard(game: GameItem) {
  router.push({ pathname: "/(app)/honk-wizard", params: { gameId: game.id } });
}

export function GamesScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = Math.max(
    96,
    Math.floor((windowWidth - spacing.xl * 2 - spacing.md * 2) / 3),
  );
  const [activeFilter, setActiveFilter] = useState<PlatformFilter>("TOUS");
  const [query, setQuery] = useState("");
  const { games, loading, refreshing, error, refresh, toggleFavorite } =
    useGames();

  const filtered = filterGames(games, activeFilter, query);
  const favorites = filtered.filter((g) => g.isFavorite);
  const catalogue = filtered.filter((g) => !g.isFavorite);

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <HScreenHeader
        title="Jeux"
        right={<HBadge variant="pill" label={`${games.length} JEUX`} />}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={colors.accent}
          />
        }
      >
        <HSearchInput
          placeholder="Rechercher un jeu .."
          value={query}
          onChangeText={setQuery}
        />

        {/* Platform filters */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersRow}
          accessibilityRole="tablist"
        >
          {PLATFORM_FILTERS.map((f) => {
            const active = f === activeFilter;
            return (
              <TouchableOpacity
                key={f}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setActiveFilter(f)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={
                  f === "TOUS" ? "Toutes les plateformes" : `Plateforme ${f}`
                }
              >
                <HText
                  variant="navLabel"
                  color={active ? colors.textOnAccent : colors.textMuted}
                  style={styles.filterLabel}
                >
                  {f}
                </HText>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {error && (
          <HText
            variant="label"
            color={colors.danger}
            accessibilityRole="alert"
            style={styles.centerText}
          >
            {error}
          </HText>
        )}

        {loading ? (
          <ActivityIndicator
            color={colors.accent}
            style={styles.loader}
            accessibilityLabel="Chargement des jeux"
          />
        ) : (
          <>
            <View style={styles.section}>
              <HSectionHeader title="MES FAVORIS" />
              {favorites.length === 0 ? (
                <HText
                  variant="label"
                  color={colors.textMuted}
                  style={styles.centerText}
                >
                  {"Aucun favori pour l’instant"}
                </HText>
              ) : (
                <View style={styles.grid}>
                  {favorites.map((g) => (
                    <GameCard
                      key={g.id}
                      game={g}
                      width={cardWidth}
                      onPress={() => openWizard(g)}
                      onFavorite={() => void toggleFavorite(g.id)}
                    />
                  ))}
                </View>
              )}
            </View>

            <View style={styles.section}>
              <HSectionHeader title="CATALOGUE" badge={`${catalogue.length}`} />
              {catalogue.length === 0 && !error ? (
                <HText
                  variant="label"
                  color={colors.textMuted}
                  style={styles.centerText}
                >
                  Aucun jeu ne correspond
                </HText>
              ) : (
                <View style={styles.grid}>
                  {catalogue.map((g) => (
                    <GameCard
                      key={g.id}
                      game={g}
                      width={cardWidth}
                      onPress={() => openWizard(g)}
                      onFavorite={() => void toggleFavorite(g.id)}
                    />
                  ))}
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, width: "100%", backgroundColor: colors.bg },
  scroll: { flex: 1 },
  content: { padding: spacing.xl, gap: spacing.xl, paddingBottom: spacing.xxl },
  filtersRow: { gap: spacing.sm, paddingVertical: 2 },
  filterChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
    borderRadius: 9999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.textMuted,
  },
  filterChipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  filterLabel: { fontSize: 13 },
  section: { gap: spacing.md },
  centerText: { textAlign: "center", paddingVertical: spacing.lg },
  loader: { paddingTop: 60 },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
});
