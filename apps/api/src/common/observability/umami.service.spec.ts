import { ConfigService } from '@nestjs/config';
import { UmamiService } from './umami.service';

describe('UmamiService', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('no-ops when UMAMI_URL or UMAMI_WEBSITE_ID is unset', async () => {
    global.fetch = jest.fn() as typeof fetch;
    const config = { get: () => undefined } as unknown as ConfigService;
    const service = new UmamiService(config);

    await expect(
      service.trackEvent('honk_sent', '/api/v1/honks'),
    ).resolves.toBe(false);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('posts Umami event payload when configured', async () => {
    const mockFetch = jest.fn().mockResolvedValue({ ok: true });
    global.fetch = mockFetch as typeof fetch;
    const map: Record<string, string> = {
      UMAMI_URL: 'https://umami.honks.fr/',
      UMAMI_WEBSITE_ID: 'site-uuid-123',
      UMAMI_HOSTNAME: 'honks.fr',
    };
    const config = { get: (k: string) => map[k] } as unknown as ConfigService;
    const service = new UmamiService(config);

    const ok = await service.trackEvent('session_joined', 'sessions/join', {
      players: 4,
    });
    expect(ok).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0] as [
      string,
      { method: string; body: string },
    ];
    expect(url).toBe('https://umami.honks.fr/api/send');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({
      type: 'event',
      payload: {
        website: 'site-uuid-123',
        hostname: 'honks.fr',
        url: '/sessions/join',
        name: 'session_joined',
        data: { players: 4 },
      },
    });
  });
});
