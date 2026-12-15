import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { makeUser, UID1, UID2 } from '../test/fixtures';
import { mockRepo, MockRepo } from '../test/mock-data-source';
import { OAuthService } from './oauth.service';
import { OAuthProvider } from './user-linked-account.entity';

const jsonResponse = (data: unknown, ok = true) => ({
  ok,
  status: ok ? 200 : 400,
  json: () => Promise.resolve(data),
  text: () =>
    Promise.resolve(typeof data === 'string' ? data : JSON.stringify(data)),
});

describe('OAuthService', () => {
  let linkedRepo: MockRepo;
  let usersService: {
    findById: jest.Mock;
    findByEmail: jest.Mock;
    findWithSecretsById: jest.Mock;
    createOAuthUser: jest.Mock;
  };
  let authService: { login: jest.Mock };
  let jwtService: JwtService;
  let configMap: Record<string, string>;
  let service: OAuthService;
  const originalFetch = global.fetch;

  beforeEach(() => {
    linkedRepo = mockRepo();
    usersService = {
      findById: jest.fn(),
      findByEmail: jest.fn(),
      findWithSecretsById: jest.fn(),
      createOAuthUser: jest.fn(),
    };
    authService = {
      login: jest.fn().mockResolvedValue({
        user: makeUser(),
        access_token: 'jwt-access',
        refresh_token: 'jwt-refresh',
      }),
    };
    jwtService = new JwtService({ secret: 'test-jwt-secret-1234567890' });
    configMap = {
      JWT_SECRET: 'test-jwt-secret-1234567890',
      API_BASE_URL: 'http://localhost:3000',
      GOOGLE_CLIENT_ID: 'gid',
      GOOGLE_CLIENT_SECRET: 'gsecret',
      MICROSOFT_CLIENT_ID: 'mid',
      MICROSOFT_CLIENT_SECRET: 'msecret',
      DISCORD_CLIENT_ID: 'did',
      DISCORD_CLIENT_SECRET: 'dsecret',
      TWITCH_CLIENT_ID: 'tid',
      TWITCH_CLIENT_SECRET: 'tsecret',
      STEAM_OPENID_ENABLED: 'true',
    };
    const config = {
      get: (k: string) => configMap[k],
      getOrThrow: (k: string) => {
        if (!configMap[k]) throw new Error(`Missing ${k}`);
        return configMap[k];
      },
    } as unknown as ConfigService;

    service = new OAuthService(
      linkedRepo as never,
      usersService as never,
      authService as never,
      jwtService,
      config,
    );
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('lists only configured providers', () => {
    expect(service.getEnabledProviders().map((p) => p.id)).toEqual([
      OAuthProvider.GOOGLE,
      OAuthProvider.MICROSOFT,
      OAuthProvider.STEAM,
      OAuthProvider.DISCORD,
      OAuthProvider.TWITCH,
    ]);
  });

  it('rejects untrusted or spoofed redirect_uri values and accepts allowed ones', () => {
    const invalid = [
      'https://evil.com',
      'http://localhost.evil.com/cb',
      'http://user:pass@localhost:3000/cb',
      'javascript:alert(1)',
      'not-a-url',
    ];
    for (const uri of invalid) {
      expect(() => service.validateRedirectUri(uri)).toThrow(
        BadRequestException,
      );
    }

    expect(service.validateRedirectUri('honks://oauth-callback')).toBe(
      'honks://oauth-callback',
    );
    expect(service.validateRedirectUri('exp://127.0.0.1:8081/--/cb')).toBe(
      'exp://127.0.0.1:8081/--/cb',
    );
    expect(service.validateRedirectUri('http://localhost:3000/cb')).toBe(
      'http://localhost:3000/cb',
    );
  });

  it('auto-links by verified email and exchanges one-time code for JWT', async () => {
    const authUrl = await service.buildAuthorizationUrl(
      OAuthProvider.GOOGLE,
      'login',
      'honks://oauth-callback',
    );
    const state = new URL(authUrl).searchParams.get('state')!;

    global.fetch = jest
      .fn()
      .mockResolvedValueOnce(jsonResponse({ access_token: 'g-tok' }))
      .mockResolvedValueOnce(
        jsonResponse({
          sub: 'g-123',
          email: 'alice@example.com',
          email_verified: true,
          name: 'Alice',
        }),
      ) as typeof fetch;

    const existing = makeUser();
    linkedRepo.findOne.mockResolvedValue(null);
    usersService.findByEmail.mockResolvedValue(existing);
    usersService.findById.mockResolvedValue(existing);

    const redirect = await service.handleCallback(OAuthProvider.GOOGLE, {
      state,
      code: 'google-code',
    });
    const code = new URL(redirect).searchParams.get('code')!;
    expect(code).toBeTruthy();
    expect(linkedRepo.save).toHaveBeenCalledTimes(1);

    const tokens = await service.exchangeCode(code);
    expect(tokens.access_token).toBe('jwt-access');
    await expect(service.exchangeCode(code)).rejects.toThrow(
      UnauthorizedException,
    );

    // State replay is rejected
    await expect(
      service.handleCallback(OAuthProvider.GOOGLE, {
        state,
        code: 'google-code',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects state when provider does not match', async () => {
    const authUrl = await service.buildAuthorizationUrl(
      OAuthProvider.GOOGLE,
      'login',
    );
    const state = new URL(authUrl).searchParams.get('state')!;

    await expect(
      service.handleCallback(OAuthProvider.DISCORD, { state, code: 'abc' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('verifies Steam OpenID 2.0 callback and rejects spoofed endpoints', async () => {
    const authUrl = await service.buildAuthorizationUrl(
      OAuthProvider.STEAM,
      'login',
      'honks://oauth-callback',
    );
    const returnTo = new URL(authUrl).searchParams.get('openid.return_to')!;
    const state = new URL(returnTo).searchParams.get('state')!;

    global.fetch = jest
      .fn()
      .mockResolvedValueOnce(
        jsonResponse('ns:http://specs.openid.net/auth/2.0\nis_valid:true\n'),
      ) as typeof fetch;

    linkedRepo.findOne.mockResolvedValue(null);
    usersService.createOAuthUser.mockResolvedValue(makeUser({ id: UID2 }));

    const redirect = await service.handleCallback(OAuthProvider.STEAM, {
      state,
      'openid.mode': 'id_res',
      'openid.op_endpoint': 'https://steamcommunity.com/openid/login',
      'openid.claimed_id':
        'https://steamcommunity.com/openid/id/76561198000000001',
      'openid.identity':
        'https://steamcommunity.com/openid/id/76561198000000001',
      'openid.return_to': returnTo,
    });
    expect(new URL(redirect).searchParams.get('code')).toBeTruthy();

    // Spoofed op_endpoint returns error redirect (caught by handleCallback)
    const authUrl2 = await service.buildAuthorizationUrl(
      OAuthProvider.STEAM,
      'login',
    );
    const returnTo2 = new URL(authUrl2).searchParams.get('openid.return_to')!;
    const state2 = new URL(returnTo2).searchParams.get('state')!;
    const errRedirect = await service.handleCallback(OAuthProvider.STEAM, {
      state: state2,
      'openid.mode': 'id_res',
      'openid.op_endpoint': 'https://evil.example/openid',
      'openid.claimed_id':
        'https://steamcommunity.com/openid/id/76561198000000001',
      'openid.identity':
        'https://steamcommunity.com/openid/id/76561198000000001',
      'openid.return_to': returnTo2,
    });
    expect(new URL(errRedirect).searchParams.get('error')).toContain(
      'Invalid Steam OpenID response',
    );
  });

  it('prevents linking an account already owned by another user', async () => {
    const authUrl = await service.buildAuthorizationUrl(
      OAuthProvider.DISCORD,
      'link',
      'honks://oauth-callback',
      UID1,
    );
    const state = new URL(authUrl).searchParams.get('state')!;

    global.fetch = jest
      .fn()
      .mockResolvedValueOnce(jsonResponse({ access_token: 'd-tok' }))
      .mockResolvedValueOnce(
        jsonResponse({
          id: 'disc-1',
          username: 'gamer',
          email: 'gamer@example.com',
          verified: true,
        }),
      ) as typeof fetch;

    linkedRepo.findOne.mockResolvedValue({
      id: 'link-other',
      userId: UID2,
      provider: OAuthProvider.DISCORD,
      providerUserId: 'disc-1',
    });

    const redirect = await service.handleCallback(OAuthProvider.DISCORD, {
      state,
      code: 'd-code',
    });
    expect(new URL(redirect).searchParams.get('error')).toContain(
      'already linked to another user',
    );
    expect(ConflictException).toBeDefined();
  });

  it('prevents unlinking the last login method when user has no password', async () => {
    usersService.findWithSecretsById.mockResolvedValue(
      makeUser({ password: null }),
    );
    linkedRepo.find.mockResolvedValue([
      { id: 'l1', userId: UID1, provider: OAuthProvider.STEAM },
    ]);

    await expect(
      service.unlinkAccount(UID1, OAuthProvider.STEAM),
    ).rejects.toThrow(BadRequestException);
  });

  it('allows unlinking when user has a password', async () => {
    usersService.findWithSecretsById.mockResolvedValue(
      makeUser({ password: 'hashed-password' }),
    );
    linkedRepo.find.mockResolvedValue([
      { id: 'l1', userId: UID1, provider: OAuthProvider.STEAM },
    ]);

    await service.unlinkAccount(UID1, OAuthProvider.STEAM);
    expect(linkedRepo.delete).toHaveBeenCalledWith({ id: 'l1' });
  });
});
