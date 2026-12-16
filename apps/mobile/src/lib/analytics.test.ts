import { trackMobileEvent, trackMobilePageView } from './analytics';

describe('mobile Umami analytics', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('no-ops when EXPO_PUBLIC_UMAMI_* is unset', async () => {
    global.fetch = jest.fn() as typeof fetch;
    await expect(
      trackMobileEvent('honk_sent', '/honk-wizard', undefined, {
        umamiUrl: undefined,
        websiteId: undefined,
      }),
    ).resolves.toBe(false);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('sends Umami pageview and event when configured', async () => {
    const mockFetch = jest.fn().mockResolvedValue({ ok: true });
    global.fetch = mockFetch as unknown as typeof fetch;

    await expect(
      trackMobilePageView('/(app)/games', {
        umamiUrl: 'https://umami.honks.fr',
        websiteId: 'mob-123',
      }),
    ).resolves.toBe(true);

    await expect(
      trackMobileEvent(
        'honk_sent',
        '/honk-wizard',
        { recipients: 2 },
        { umamiUrl: 'https://umami.honks.fr', websiteId: 'mob-123' },
      ),
    ).resolves.toBe(true);

    expect(mockFetch).toHaveBeenCalledTimes(2);
  });
});
