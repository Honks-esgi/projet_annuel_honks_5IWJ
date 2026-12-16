import { BadRequestException } from '@nestjs/common';
import type { Response } from 'express';
import { makeUser, UID1 } from '../test/fixtures';
import { OAuthController, ParseOAuthProviderPipe } from './oauth.controller';
import { OAuthService } from './oauth.service';
import { OAuthProvider } from './user-linked-account.entity';

describe('ParseOAuthProviderPipe', () => {
  const pipe = new ParseOAuthProviderPipe();

  it('normalizes valid providers case-insensitively', () => {
    expect(pipe.transform('Google')).toBe(OAuthProvider.GOOGLE);
    expect(pipe.transform('STEAM')).toBe(OAuthProvider.STEAM);
  });

  it('rejects unknown providers', () => {
    expect(() => pipe.transform('unknown')).toThrow(BadRequestException);
  });
});

describe('OAuthController', () => {
  let getEnabledProviders: jest.Mock;
  let buildAuthorizationUrl: jest.Mock;
  let handleCallback: jest.Mock;
  let validateRedirectUri: jest.Mock;
  let exchangeCode: jest.Mock;
  let listAccounts: jest.Mock;
  let unlinkAccount: jest.Mock;
  let controller: OAuthController;
  let res: { redirect: jest.Mock };

  beforeEach(() => {
    getEnabledProviders = jest
      .fn()
      .mockReturnValue([{ id: OAuthProvider.GOOGLE, label: 'Google' }]);
    buildAuthorizationUrl = jest
      .fn()
      .mockResolvedValue('https://accounts.google.com/o/oauth2/v2/auth?x=1');
    handleCallback = jest
      .fn()
      .mockResolvedValue('honks://oauth-callback?code=abc');
    validateRedirectUri = jest.fn((u: string) => u);
    exchangeCode = jest.fn().mockResolvedValue({
      user: makeUser(),
      access_token: 'access',
      refresh_token: 'refresh',
    });
    listAccounts = jest.fn().mockResolvedValue({
      hasPassword: true,
      accounts: [],
    });
    unlinkAccount = jest.fn().mockResolvedValue(undefined);

    const oauthService = {
      getEnabledProviders,
      buildAuthorizationUrl,
      handleCallback,
      validateRedirectUri,
      exchangeCode,
      listAccounts,
      unlinkAccount,
    } as unknown as OAuthService;

    controller = new OAuthController(oauthService);
    res = { redirect: jest.fn() };
  });

  it('returns enabled providers', () => {
    expect(controller.getProviders()).toEqual({
      providers: [{ id: OAuthProvider.GOOGLE, label: 'Google' }],
    });
    expect(getEnabledProviders).toHaveBeenCalledTimes(1);
  });

  it('redirects startLogin to provider authorization URL', async () => {
    await controller.startLogin(
      OAuthProvider.GOOGLE,
      'honks://oauth-callback',
      res as unknown as Response,
    );
    expect(buildAuthorizationUrl).toHaveBeenCalledWith(
      OAuthProvider.GOOGLE,
      'login',
      'honks://oauth-callback',
    );
    expect(res.redirect).toHaveBeenCalledWith(
      302,
      'https://accounts.google.com/o/oauth2/v2/auth?x=1',
    );
  });

  it('returns link URL for authenticated user', async () => {
    const user = makeUser({ id: UID1 });
    const out = await controller.getLinkUrl(user, OAuthProvider.STEAM, {
      redirectUri: 'honks://oauth-callback',
    });
    expect(buildAuthorizationUrl).toHaveBeenCalledWith(
      OAuthProvider.STEAM,
      'link',
      'honks://oauth-callback',
      UID1,
    );
    expect(out.url).toContain('https://');
  });

  it('validates redirect target before redirecting in callbackGet and appleCallbackPost', async () => {
    await controller.callbackGet(
      OAuthProvider.GOOGLE,
      { state: 's', code: 'c' },
      res as unknown as Response,
    );
    expect(validateRedirectUri).toHaveBeenCalledWith(
      'honks://oauth-callback?code=abc',
    );
    expect(res.redirect).toHaveBeenCalledWith(
      302,
      'honks://oauth-callback?code=abc',
    );

    await controller.appleCallbackPost(
      { state: 's', code: 'c' },
      res as unknown as Response,
    );
    expect(handleCallback).toHaveBeenCalledWith(OAuthProvider.APPLE, {
      state: 's',
      code: 'c',
    });
  });

  it('exchanges code, lists accounts, and unlinks account', async () => {
    const user = makeUser({ id: UID1 });
    await expect(controller.exchange({ code: 'abc' })).resolves.toMatchObject({
      access_token: 'access',
    });
    await expect(controller.listAccounts(user)).resolves.toEqual({
      hasPassword: true,
      accounts: [],
    });
    await controller.unlinkAccount(user, OAuthProvider.DISCORD);
    expect(unlinkAccount).toHaveBeenCalledWith(UID1, OAuthProvider.DISCORD);
  });
});
