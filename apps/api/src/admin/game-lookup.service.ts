import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

export interface GameLookupSuggestion {
  igdbId: number;
  name: string;
  slug: string;
  coverUrl: string | null;
  genres: string[];
  platforms: string[];
  onlineMax: number;
  offlineMax: number;
  source: 'igdb';
}

const IGDB_PLATFORM_MAP: Record<number, string> = {
  6: 'PC', // PC (Microsoft Windows)
  14: 'PC', // Mac
  3: 'PC', // Linux
  82: 'PC', // Web browser
  92: 'PC', // SteamOS
  48: 'PS5', // PlayStation 4
  167: 'PS5', // PlayStation 5
  9: 'PS5', // PlayStation 3
  49: 'Xbox', // Xbox One
  169: 'Xbox', // Xbox Series X|S
  12: 'Xbox', // Xbox 360
  130: 'Switch', // Nintendo Switch
  508: 'Switch', // Nintendo Switch 2
  34: 'Mobile', // Android
  39: 'Mobile', // iOS
};

// IGDB categories: 0 = main_game, 8 = remake, 9 = remaster, 10 = expanded_game, 11 = port
const MAIN_GAME_CATEGORIES = new Set([0, 8, 9, 10, 11]);

// IGDB only returns genres/themes in English; map them to French for mobile users
const IGDB_GENRE_FR_MAP: Record<string, string> = {
  // Genres
  'Point-and-click': 'Point & Click',
  Fighting: 'Combat',
  Shooter: 'Tir',
  Music: 'Musique',
  Platform: 'Plateforme',
  Puzzle: 'Réflexion',
  Racing: 'Course',
  'Real Time Strategy (RTS)': 'Stratégie temps réel (RTS)',
  'Role-playing (RPG)': 'RPG',
  Simulator: 'Simulation',
  Sport: 'Sport',
  Strategy: 'Stratégie',
  'Turn-based strategy (TBS)': 'Stratégie tour par tour',
  Tactical: 'Tactique',
  "Hack and slash/Beat 'em up": "Beat 'em up",
  'Quiz/Trivia': 'Quiz',
  Pinball: 'Flipper',
  Adventure: 'Aventure',
  Indie: 'Indépendant',
  Arcade: 'Arcade',
  'Visual Novel': 'Visual Novel',
  'Card & Board Game': 'Jeu de cartes / plateau',
  MOBA: 'MOBA',
  // Themes (used as fallback when genres is empty)
  Action: 'Action',
  Fantasy: 'Fantaisie',
  'Science fiction': 'Science-fiction',
  Horror: 'Horreur',
  Thriller: 'Thriller',
  Survival: 'Survie',
  Historical: 'Historique',
  Stealth: 'Infiltration',
  Comedy: 'Comédie',
  Business: 'Gestion',
  Drama: 'Drame',
  'Non-fiction': 'Non-fiction',
  Sandbox: 'Bac à sable',
  Educational: 'Éducatif',
  Kids: 'Enfants',
  'Open world': 'Monde ouvert',
  Warfare: 'Guerre',
  Party: 'Party game',
  '4X (explore, expand, exploit, and exterminate)': '4X',
  Erotic: 'Érotique',
  Mystery: 'Mystère',
  Romance: 'Romance',
};

function translateGenre(name: string): string {
  return IGDB_GENRE_FR_MAP[name] ?? name;
}

interface IgdbGameItem {
  id: number;
  name: string;
  slug?: string;
  category?: number;
  cover?: { image_id?: string };
  genres?: Array<{ name: string }>;
  themes?: Array<{ name: string }>;
  platforms?: number[];
  game_modes?: Array<{ slug?: string }>;
  multiplayer_modes?: Array<{
    onlinemax?: number;
    onlinecoopmax?: number;
    offlinemax?: number;
    offlinecoopmax?: number;
    splitscreen?: boolean;
  }>;
  total_rating_count?: number;
}

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

@Injectable()
export class GameLookupService {
  private readonly logger = new Logger(GameLookupService.name);
  private twitchTokenCache: { token: string; expiresAt: number } | null = null;

  async lookup(query: string): Promise<GameLookupSuggestion[]> {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      throw new BadRequestException(
        'Search query must contain at least 2 characters.',
      );
    }

    let creds = await this.getTwitchCredentials();
    if (!creds) {
      throw new ServiceUnavailableException(
        'IGDB auto-fill requires TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET.',
      );
    }

    try {
      let res = await this.queryIgdb(
        trimmed,
        creds.clientId,
        creds.token,
        true,
      );
      if (res.status === 401) {
        this.twitchTokenCache = null;
        creds = await this.getTwitchCredentials();
        if (!creds) {
          throw new ServiceUnavailableException(
            'Unable to refresh Twitch token for IGDB.',
          );
        }
        res = await this.queryIgdb(trimmed, creds.clientId, creds.token, true);
      }
      if (!res.ok) {
        throw new ServiceUnavailableException(
          `IGDB API responded with status ${res.status}.`,
        );
      }

      let items = (await res.json()) as IgdbGameItem[];
      if (items.length === 0) {
        const retryRes = await this.queryIgdb(
          trimmed,
          creds.clientId,
          creds.token,
          false,
        );
        if (retryRes.ok) {
          items = (await retryRes.json()) as IgdbGameItem[];
        }
      }

      const mainGames = items.filter(
        (item) =>
          item.category === undefined ||
          MAIN_GAME_CATEGORIES.has(item.category),
      );
      const pool = mainGames.length > 0 ? mainGames : items;

      return pool
        .slice()
        .sort(
          (a, b) =>
            this.scoreIgdbItem(b, trimmed) - this.scoreIgdbItem(a, trimmed),
        )
        .slice(0, 5)
        .map((item) => this.mapIgdbItem(item));
    } catch (err) {
      if (err instanceof ServiceUnavailableException) throw err;
      this.logger.warn(`IGDB lookup failed: ${String(err)}`);
      throw new ServiceUnavailableException(
        'Unable to reach IGDB API at the moment.',
      );
    }
  }

  private async getTwitchCredentials(): Promise<{
    token: string;
    clientId: string;
  } | null> {
    const clientId = process.env.TWITCH_CLIENT_ID?.trim();
    const clientSecret = process.env.TWITCH_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) return null;

    if (
      this.twitchTokenCache &&
      this.twitchTokenCache.expiresAt > Date.now() + 60_000
    ) {
      return { token: this.twitchTokenCache.token, clientId };
    }

    const res = await fetch(
      `https://id.twitch.tv/oauth2/token?client_id=${encodeURIComponent(clientId)}&client_secret=${encodeURIComponent(clientSecret)}&grant_type=client_credentials`,
      { method: 'POST', signal: AbortSignal.timeout(5000) },
    );
    if (!res.ok) return null;

    const data = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
    };
    if (!data.access_token) return null;

    this.twitchTokenCache = {
      token: data.access_token,
      expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
    };
    return { token: data.access_token, clientId };
  }

  private async queryIgdb(
    query: string,
    clientId: string,
    token: string,
    onlyBaseVersions: boolean,
  ): Promise<Response> {
    const sanitized = query.replace(/"/g, '').trim();
    const whereClause = onlyBaseVersions ? 'where version_parent = null; ' : '';
    const body = `search "${sanitized}"; fields id,name,slug,category,cover.image_id,genres.name,themes.name,platforms,game_modes.slug,multiplayer_modes.onlinemax,multiplayer_modes.onlinecoopmax,multiplayer_modes.offlinemax,multiplayer_modes.offlinecoopmax,multiplayer_modes.splitscreen,total_rating_count; ${whereClause}limit 15;`;
    return fetch('https://api.igdb.com/v4/games', {
      method: 'POST',
      headers: {
        'Client-ID': clientId,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'text/plain',
      },
      body,
      signal: AbortSignal.timeout(6000),
    });
  }

  private mapIgdbItem(item: IgdbGameItem): GameLookupSuggestion {
    const platforms = Array.from(
      new Set(
        (item.platforms ?? [])
          .map((pid) => IGDB_PLATFORM_MAP[pid])
          .filter((p): p is string => Boolean(p)),
      ),
    );

    const modes = item.multiplayer_modes ?? [];
    let onlineMax = Math.max(
      0,
      ...modes.flatMap((m) => [m.onlinemax ?? 0, m.onlinecoopmax ?? 0]),
    );
    let offlineMax = Math.max(
      0,
      ...modes.flatMap((m) => [m.offlinemax ?? 0, m.offlinecoopmax ?? 0]),
    );

    const gameModeSlugs = new Set(
      (item.game_modes ?? []).map((gm) => gm.slug).filter(Boolean),
    );
    if (onlineMax === 0) {
      if (gameModeSlugs.has('battle-royale')) onlineMax = 100;
      else if (gameModeSlugs.has('massively-multiplayer-online-mmo'))
        onlineMax = 64;
      else if (
        gameModeSlugs.has('multiplayer') ||
        gameModeSlugs.has('co-operative')
      )
        onlineMax = 4;
    }
    if (offlineMax === 0) {
      if (
        gameModeSlugs.has('split-screen') ||
        modes.some((m) => m.splitscreen)
      ) {
        offlineMax = 2;
      } else if (gameModeSlugs.has('single-player')) {
        offlineMax = 1;
      }
    }

    const genres = (item.genres ?? []).map((g) => translateGenre(g.name));
    const themes = (item.themes ?? []).map((t) => translateGenre(t.name));

    return {
      igdbId: item.id,
      name: item.name,
      slug: item.slug || toSlug(item.name),
      coverUrl: item.cover?.image_id
        ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${item.cover.image_id}.jpg`
        : null,
      genres: genres.length > 0 ? genres : themes,
      platforms: platforms.length > 0 ? platforms : ['PC'],
      onlineMax,
      offlineMax,
      source: 'igdb',
    };
  }

  private scoreIgdbItem(item: IgdbGameItem, query: string): number {
    const lowerName = item.name.toLowerCase();
    const lowerQuery = query.toLowerCase();
    let score = 0;
    if (lowerName === lowerQuery) score += 10_000;
    else if (lowerName.startsWith(lowerQuery)) score += 2_000;
    if (
      item.category === undefined ||
      MAIN_GAME_CATEGORIES.has(item.category)
    ) {
      score += 5_000;
    }
    if (item.cover?.image_id) score += 500;
    score += Math.min(item.total_rating_count ?? 0, 1_000);
    return score;
  }
}
