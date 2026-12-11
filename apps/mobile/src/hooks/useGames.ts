import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import type { GameItem } from '../components/molecules/GameCard';
import { api } from '../lib/api';
import type { ApiGameDto } from '../lib/api-types';
import { toGameItem } from '../lib/games';

export function useGames() {
  const [games, setGames]           = useState<GameItem[]>([]);
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError]           = useState<string | null>(null);
  const focused = useRef(true);

  const load = useCallback(async () => {
    try {
      const data = await api.get<ApiGameDto[]>('/games');
      if (!focused.current) return;
      setGames(data.map(toGameItem));
      setError(null);
    } catch (e) {
      if (focused.current) {
        setError(e instanceof Error && e.message ? e.message : 'Impossible de charger les jeux');
      }
    } finally {
      if (focused.current) setLoading(false);
    }
  }, []);

  // reload on focus
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      void load();
      return () => { focused.current = false; };
    }, [load]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    if (focused.current) setRefreshing(false);
  }, [load]);

  const toggleFavorite = useCallback(async (id: string) => {
    const igdbId = Number(id);
    let wasFavorite = false;
    setGames((prev) => prev.map((g) => {
      if (g.id !== id) return g;
      wasFavorite = g.isFavorite;
      return { ...g, isFavorite: !g.isFavorite };
    }));
    try {
      if (wasFavorite) await api.delete(`/games/${igdbId}/favorite`);
      else await api.post(`/games/${igdbId}/favorite`, {});
    } catch {
      setGames((prev) => prev.map((g) => g.id === id ? { ...g, isFavorite: !g.isFavorite } : g));
    }
  }, []);

  return { games, loading, refreshing, error, refresh, toggleFavorite };
}
