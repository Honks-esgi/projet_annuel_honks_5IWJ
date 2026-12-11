import type { GameItem } from '../components/molecules/GameCard';
import { filterGames, matchesPlatform, toGameItem } from './games';

const game = (name: string, platforms: string[]): GameItem =>
  ({ id: name, name, coverUrl: null, isFavorite: false, platforms });

const games = [
  game('Valorant', ['PC']),
  game('Apex Legends', ['PC', 'PS5', 'Xbox Series', 'PS4', 'Xbox One']),
  game('Fortnite', ['PC', 'PS5', 'Xbox Series', 'MOBILE']),
];

describe('matchesPlatform', () => {
  it('matches API platform names case-insensitively', () => {
    expect(matchesPlatform('Xbox Series', 'XBOX')).toBe(true);
    expect(matchesPlatform('ps4', 'PS5')).toBe(true);
    expect(matchesPlatform('PC', 'MOBILE')).toBe(false);
  });
});

describe('filterGames', () => {
  it('returns everything for TOUS without query', () => {
    expect(filterGames(games, 'TOUS', '')).toHaveLength(3);
  });

  it('filters by platform', () => {
    expect(filterGames(games, 'MOBILE', '').map((g) => g.name)).toEqual(['Fortnite']);
    expect(filterGames(games, 'XBOX', '').map((g) => g.name)).toEqual(['Apex Legends', 'Fortnite']);
  });

  it('combines platform and trimmed, case-insensitive search', () => {
    expect(filterGames(games, 'PC', '  apex ').map((g) => g.name)).toEqual(['Apex Legends']);
    expect(filterGames(games, 'MOBILE', 'valo')).toEqual([]);
  });
});

describe('toGameItem', () => {
  it('uses the IGDB id as identifier for the honk wizard', () => {
    expect(toGameItem({ igdbId: 1905, name: 'Fortnite', coverUrl: null, platforms: ['PC'], isFavorite: false })).toEqual({
      id: '1905', name: 'Fortnite', coverUrl: null, isFavorite: false, platforms: ['PC'],
    });
  });
});
