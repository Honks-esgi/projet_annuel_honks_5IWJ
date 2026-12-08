import { BadRequestException, Injectable, Logger } from '@nestjs/common';

export interface GameLookupSuggestion {
  igdbId: number;
  name: string;
  slug: string;
  coverUrl: string | null;
  genres: string[];
  platforms: string[];
  onlineMax: number;
  offlineMax: number;
  source: 'igdb' | 'steam+wikidata' | 'steam' | 'wikidata';
}

const WIKIDATA_PLATFORM_MAP: Record<string, string> = {
  Q1406: 'PC', // Microsoft Windows
  Q14116: 'PC', // macOS
  Q388: 'PC', // Linux
  Q19610114: 'Switch', // Nintendo Switch
  Q122761124: 'Switch', // Nintendo Switch 2
  Q5014725: 'PS5', // PlayStation 4 (mapped to PlayStation family or PS5)
  Q63184502: 'PS5', // PlayStation 5
  Q13361286: 'Xbox', // Xbox One
  Q98973368: 'Xbox', // Xbox Series X and Series S
  Q94: 'Mobile', // Android
  Q48493: 'Mobile', // iOS
};

const IGDB_PLATFORM_MAP: Record<number, string> = {
  6: 'PC', // PC (Microsoft Windows)
  14: 'PC', // Mac
  3: 'PC', // Linux
  48: 'PS5', // PlayStation 4
  167: 'PS5', // PlayStation 5
  49: 'Xbox', // Xbox One
  169: 'Xbox', // Xbox Series X|S
  130: 'Switch', // Nintendo Switch
  34: 'Mobile', // Android
  39: 'Mobile', // iOS
};

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function inferPlayerCounts(categories: string[]): {
  onlineMax: number;
  offlineMax: number;
} {
  const lower = categories.map((c) => c.toLowerCase());
  const hasMmo = lower.some((c) => c.includes('mmo'));
  const hasOnline = lower.some(
    (c) =>
      c.includes('multi-player') ||
      c.includes('online pvp') ||
      c.includes('online co-op') ||
      c.includes('cross-platform multiplayer'),
  );
  const hasLocalMulti = lower.some(
    (c) =>
      c.includes('shared/split screen') ||
      c.includes('lan pvp') ||
      c.includes('lan co-op'),
  );
  const hasSingle = lower.some((c) => c.includes('single-player'));

  const onlineMax = hasMmo ? 64 : hasOnline ? 10 : 0;
  const offlineMax = hasLocalMulti ? 4 : hasSingle ? 1 : 0;
  return { onlineMax, offlineMax };
}

@Injectable()
export class GameLookupService {
  private readonly logger = new Logger(GameLookupService.name);
  private twitchTokenCache: { token: string; expiresAt: number } | null = null;

  async lookup(query: string): Promise<GameLookupSuggestion[]> {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      throw new BadRequestException(
        'La recherche doit contenir au moins 2 caractères.',
      );
    }

    const igdbResults = await this.tryIgdbLookup(trimmed);
    if (igdbResults && igdbResults.length > 0) {
      return igdbResults;
    }

    return this.steamAndWikidataLookup(trimmed);
  }

  private async getTwitchToken(): Promise<string | null> {
    const clientId = process.env.TWITCH_CLIENT_ID;
    const clientSecret = process.env.TWITCH_CLIENT_SECRET;
    if (!clientId || !clientSecret) return null;

    if (
      this.twitchTokenCache &&
      this.twitchTokenCache.expiresAt > Date.now() + 60_000
    ) {
      return this.twitchTokenCache.token;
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
    return data.access_token;
  }

  private async tryIgdbLookup(
    query: string,
  ): Promise<GameLookupSuggestion[] | null> {
    try {
      const token = await this.getTwitchToken();
      const clientId = process.env.TWITCH_CLIENT_ID;
      if (!token || !clientId) return null;

      const sanitized = query.replace(/"/g, '');
      const body = `search "${sanitized}"; fields id,name,slug,cover.image_id,genres.name,platforms,multiplayer_modes.onlinemax,multiplayer_modes.offlinemax; limit 5;`;
      const res = await fetch('https://api.igdb.com/v4/games', {
        method: 'POST',
        headers: {
          'Client-ID': clientId,
          Authorization: `Bearer ${token}`,
          'Content-Type': 'text/plain',
        },
        body,
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) return null;

      const items = (await res.json()) as Array<{
        id: number;
        name: string;
        slug?: string;
        cover?: { image_id?: string };
        genres?: Array<{ name: string }>;
        platforms?: number[];
        multiplayer_modes?: Array<{ onlinemax?: number; offlinemax?: number }>;
      }>;

      return items.map((item) => {
        const platforms = Array.from(
          new Set(
            (item.platforms ?? [])
              .map((pid) => IGDB_PLATFORM_MAP[pid])
              .filter((p): p is string => Boolean(p)),
          ),
        );
        const onlineMax = Math.max(
          0,
          ...(item.multiplayer_modes ?? []).map((m) => m.onlinemax ?? 0),
        );
        const offlineMax = Math.max(
          0,
          ...(item.multiplayer_modes ?? []).map((m) => m.offlinemax ?? 0),
        );

        return {
          igdbId: item.id,
          name: item.name,
          slug: item.slug || toSlug(item.name),
          coverUrl: item.cover?.image_id
            ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${item.cover.image_id}.jpg`
            : null,
          genres: (item.genres ?? []).map((g) => g.name),
          platforms: platforms.length > 0 ? platforms : ['PC'],
          onlineMax,
          offlineMax,
          source: 'igdb' as const,
        };
      });
    } catch (err) {
      this.logger.warn(`IGDB lookup failed, falling back: ${String(err)}`);
      return null;
    }
  }

  private async steamAndWikidataLookup(
    query: string,
  ): Promise<GameLookupSuggestion[]> {
    const [steamItems, wikidataEntities] = await Promise.all([
      this.searchSteam(query),
      this.searchWikidataGames(query),
    ]);

    const steamEnriched = await Promise.all(
      steamItems
        .slice(0, 4)
        .map((item) => this.enrichSteamItem(item, wikidataEntities)),
    );

    const results: GameLookupSuggestion[] = steamEnriched.filter(
      (x): x is GameLookupSuggestion => x !== null,
    );

    // If Steam had no matches (e.g. console/non-Steam exclusives like Valorant, Fortnite),
    // surface Wikidata game results directly.
    if (results.length === 0) {
      for (const wd of wikidataEntities.slice(0, 4)) {
        const numericId =
          Number.parseInt(wd.id.replace(/\D/g, ''), 10) || 100000;
        results.push({
          igdbId: numericId,
          name: wd.label,
          slug: wd.igdbSlug || toSlug(wd.label),
          coverUrl: null,
          genres: ['Action'],
          platforms: wd.platforms.length > 0 ? wd.platforms : ['PC'],
          onlineMax: 10,
          offlineMax: 0,
          source: 'wikidata',
        });
      }
    }

    return results;
  }

  private async searchSteam(query: string): Promise<
    Array<{
      id: number;
      name: string;
      platforms?: { windows?: boolean; mac?: boolean; linux?: boolean };
    }>
  > {
    try {
      const url = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(query)}&l=english&cc=US`;
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) return [];
      const data = (await res.json()) as {
        items?: Array<{
          id: number;
          name: string;
          platforms?: { windows?: boolean; mac?: boolean; linux?: boolean };
        }>;
      };
      return data.items ?? [];
    } catch {
      return [];
    }
  }

  private async enrichSteamItem(
    item: { id: number; name: string },
    wikidataEntities: Array<{
      id: string;
      label: string;
      igdbSlug: string | null;
      steamId: string | null;
      platforms: string[];
    }>,
  ): Promise<GameLookupSuggestion | null> {
    try {
      const portraitUrl = `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${item.id}/library_600x900_2x.jpg`;
      const [detailsRes, portraitHead] = await Promise.all([
        fetch(
          `https://store.steampowered.com/api/appdetails?appids=${item.id}&l=english`,
          { signal: AbortSignal.timeout(5000) },
        ),
        fetch(portraitUrl, {
          method: 'HEAD',
          signal: AbortSignal.timeout(3000),
        }).catch(() => null),
      ]);

      let name = item.name;
      let genres: string[] = [];
      let categories: string[] = [];
      let headerImage: string | null = null;

      if (detailsRes.ok) {
        const json = (await detailsRes.json()) as Record<
          string,
          {
            success?: boolean;
            data?: {
              name?: string;
              header_image?: string;
              genres?: Array<{ description: string }>;
              categories?: Array<{ description: string }>;
            };
          }
        >;
        const entry = json[String(item.id)];
        if (entry?.success && entry.data) {
          name = entry.data.name || name;
          genres = (entry.data.genres ?? []).map((g) => g.description);
          categories = (entry.data.categories ?? []).map((c) => c.description);
          headerImage = entry.data.header_image ?? null;
        }
      }

      const coverUrl = portraitHead?.ok ? portraitUrl : headerImage;
      const { onlineMax, offlineMax } = inferPlayerCounts(categories);

      const matchedWd = wikidataEntities.find(
        (wd) =>
          wd.steamId === String(item.id) ||
          wd.label.toLowerCase() === name.toLowerCase(),
      );

      const platforms = Array.from(
        new Set(['PC', ...(matchedWd?.platforms ?? [])]),
      );

      return {
        igdbId: item.id,
        name,
        slug: matchedWd?.igdbSlug || toSlug(name),
        coverUrl,
        genres: genres.length > 0 ? genres : ['Action'],
        platforms,
        onlineMax,
        offlineMax,
        source: matchedWd ? 'steam+wikidata' : 'steam',
      };
    } catch {
      return null;
    }
  }

  private async searchWikidataGames(query: string): Promise<
    Array<{
      id: string;
      label: string;
      igdbSlug: string | null;
      steamId: string | null;
      platforms: string[];
    }>
  > {
    try {
      const searchUrl = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(query)}&language=en&format=json&limit=5`;
      const searchRes = await fetch(searchUrl, {
        signal: AbortSignal.timeout(4000),
      });
      if (!searchRes.ok) return [];

      const searchJson = (await searchRes.json()) as {
        search?: Array<{ id: string; label?: string; description?: string }>;
      };
      const gameHits = (searchJson.search ?? []).filter((hit) =>
        (hit.description ?? '').toLowerCase().includes('game'),
      );
      if (gameHits.length === 0) return [];

      const ids = gameHits.map((h) => h.id).join('|');
      const entitiesUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(ids)}&props=claims|labels&languages=en&format=json`;
      const entitiesRes = await fetch(entitiesUrl, {
        signal: AbortSignal.timeout(4000),
      });
      if (!entitiesRes.ok) return [];

      const entitiesJson = (await entitiesRes.json()) as {
        entities?: Record<
          string,
          {
            labels?: { en?: { value?: string } };
            claims?: {
              P5794?: Array<{ mainsnak?: { datavalue?: { value?: string } } }>;
              P1733?: Array<{ mainsnak?: { datavalue?: { value?: string } } }>;
              P400?: Array<{
                mainsnak?: { datavalue?: { value?: { id?: string } } };
              }>;
            };
          }
        >;
      };

      return gameHits.map((hit) => {
        const entity = entitiesJson.entities?.[hit.id];
        const claims = entity?.claims;
        const igdbSlug = claims?.P5794?.[0]?.mainsnak?.datavalue?.value ?? null;
        const steamId = claims?.P1733?.[0]?.mainsnak?.datavalue?.value ?? null;
        const platforms = Array.from(
          new Set(
            (claims?.P400 ?? [])
              .map((c) => c.mainsnak?.datavalue?.value?.id)
              .filter((qid): qid is string => Boolean(qid))
              .map((qid) => WIKIDATA_PLATFORM_MAP[qid])
              .filter((p): p is string => Boolean(p)),
          ),
        );

        return {
          id: hit.id,
          label: entity?.labels?.en?.value || hit.label || query,
          igdbSlug,
          steamId,
          platforms,
        };
      });
    } catch {
      return [];
    }
  }
}
