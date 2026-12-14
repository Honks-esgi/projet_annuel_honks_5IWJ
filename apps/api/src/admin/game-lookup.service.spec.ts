import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { GameLookupService } from './game-lookup.service';

const jsonResponse = (data: unknown, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: () => Promise.resolve(data),
});

describe('GameLookupService (IGDB)', () => {
  const originalEnv = process.env;
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      TWITCH_CLIENT_ID: 'twitch-id',
      TWITCH_CLIENT_SECRET: 'twitch-secret',
    };
  });

  afterEach(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('rejects queries shorter than 2 characters', async () => {
    const service = new GameLookupService();
    await expect(service.lookup('a')).rejects.toThrow(BadRequestException);
  });

  it('throws ServiceUnavailableException when Twitch credentials are missing', async () => {
    delete process.env.TWITCH_CLIENT_ID;
    delete process.env.TWITCH_CLIENT_SECRET;
    const service = new GameLookupService();
    await expect(service.lookup('Grand Theft Auto VI')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('prioritizes main games over DLCs, uses co-op counts and game_modes fallbacks', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ access_token: 'tok-1', expires_in: 3600 }),
      )
      .mockResolvedValueOnce(
        jsonResponse([
          {
            id: 200,
            name: 'Elden Ring: Shadow of the Erdtree',
            slug: 'elden-ring-shadow-of-the-erdtree',
            category: 1,
            cover: { image_id: 'dlc1' },
            genres: [{ name: 'RPG' }],
            platforms: [6, 167],
            total_rating_count: 900,
          },
          {
            id: 119133,
            name: 'Elden Ring',
            slug: 'elden-ring',
            category: 0,
            cover: { image_id: 'co4jni' },
            genres: [],
            themes: [{ name: 'Action' }, { name: 'Fantasy' }],
            platforms: [6, 48, 167, 169],
            game_modes: [{ slug: 'single-player' }],
            multiplayer_modes: [{ onlinecoopmax: 4, offlinecoopmax: 0 }],
            total_rating_count: 1500,
          },
        ]),
      );
    global.fetch = fetchMock as typeof fetch;

    const service = new GameLookupService();
    const results = await service.lookup('Elden Ring');

    expect(results).toHaveLength(1);
    expect(results[0]).toEqual({
      igdbId: 119133,
      name: 'Elden Ring',
      slug: 'elden-ring',
      coverUrl:
        'https://images.igdb.com/igdb/image/upload/t_cover_big/co4jni.jpg',
      genres: ['Action', 'Fantaisie'],
      platforms: ['PC', 'PS5', 'Xbox'],
      onlineMax: 4,
      offlineMax: 1,
      source: 'igdb',
    });
  });

  it('refreshes Twitch token and retries once when IGDB returns 401', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ access_token: 'stale-tok', expires_in: 3600 }),
      )
      .mockResolvedValueOnce(jsonResponse({}, 401))
      .mockResolvedValueOnce(
        jsonResponse({ access_token: 'fresh-tok', expires_in: 3600 }),
      )
      .mockResolvedValueOnce(
        jsonResponse([
          {
            id: 1905,
            name: 'Fortnite',
            slug: 'fortnite',
            category: 0,
            cover: { image_id: 'coda0c' },
            genres: [{ name: 'Shooter' }],
            platforms: [6, 130, 34],
            game_modes: [{ slug: 'battle-royale' }],
          },
        ]),
      );
    global.fetch = fetchMock as typeof fetch;

    const service = new GameLookupService();
    const results = await service.lookup('Fortnite');

    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(results[0]).toMatchObject({
      igdbId: 1905,
      name: 'Fortnite',
      platforms: ['PC', 'Switch', 'Mobile'],
      genres: ['Tir'],
      onlineMax: 100,
      offlineMax: 0,
      source: 'igdb',
    });
  });
});
