import type { GameItem } from '../components/molecules/GameCard';
import type { ApiGameDto } from './api-types';

export const PLATFORM_FILTERS = ['TOUS', 'PC', 'PS5', 'XBOX', 'MOBILE'] as const;
export type PlatformFilter = (typeof PLATFORM_FILTERS)[number];

// api values: PC, PS5, PS4, Xbox Series, Xbox One, MOBILE
export function matchesPlatform(platform: string, filter: PlatformFilter): boolean {
  const p = platform.trim().toUpperCase();
  switch (filter) {
    case 'PC':     return p === 'PC';
    case 'PS5':    return p === 'PS5' || p === 'PS4';
    case 'XBOX':   return p.startsWith('XBOX');
    case 'MOBILE': return p === 'MOBILE';
    default:       return true;
  }
}

export function toGameItem(g: ApiGameDto): GameItem {
  return {
    id: String(g.igdbId),
    name: g.name,
    coverUrl: g.coverUrl,
    isFavorite: g.isFavorite,
    platforms: g.platforms,
  };
}

export function filterGames(games: GameItem[], filter: PlatformFilter, query: string): GameItem[] {
  const q = query.trim().toLowerCase();
  return games.filter((g) =>
    (filter === 'TOUS' || g.platforms.some((p) => matchesPlatform(p, filter))) &&
    (!q || g.name.toLowerCase().includes(q)),
  );
}
