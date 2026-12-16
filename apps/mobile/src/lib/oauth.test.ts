import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { api } from './api';
import {
  fetchEnabledProviders,
  fetchLinkedAccounts,
  linkProvider,
  loginWithProvider,
  unlinkProvider,
} from './oauth';

jest.mock('expo-web-browser', () => ({
  maybeCompleteAuthSession: jest.fn(),
  openAuthSessionAsync: jest.fn(),
}));

jest.mock('expo-linking', () => ({
  createURL: jest.fn(() => 'honks://oauth-callback'),
  parse: jest.fn((url: string) => {
    const parsed = new URL(url);
    const queryParams: Record<string, string> = {};
    parsed.searchParams.forEach((v, k) => {
      queryParams[k] = v;
    });
    return { queryParams };
  }),
}));

jest.mock('./api', () => ({
  API_URL: 'https://api.honks.test',
  api: {
    get: jest.fn(),
    post: jest.fn(),
    delete: jest.fn(),
  },
}));

describe('mobile oauth helpers', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('fetches enabled providers', async () => {
    (api.get as jest.Mock).mockResolvedValue({
      providers: [{ id: 'google', label: 'Google' }],
    });
    await expect(fetchEnabledProviders()).resolves.toEqual([
      { id: 'google', label: 'Google' },
    ]);
    expect(api.get).toHaveBeenCalledWith('/auth/oauth/providers');
  });

  it('returns null when login browser session is cancelled', async () => {
    (WebBrowser.openAuthSessionAsync as jest.Mock).mockResolvedValue({
      type: 'cancel',
    });
    await expect(loginWithProvider('google')).resolves.toBeNull();
    expect(Linking.createURL).toHaveBeenCalledWith('oauth-callback');
  });

  it('exchanges callback code on successful login', async () => {
    (WebBrowser.openAuthSessionAsync as jest.Mock).mockResolvedValue({
      type: 'success',
      url: 'honks://oauth-callback?code=one-time-code',
    });
    (api.post as jest.Mock).mockResolvedValue({
      user: { id: 'u1' },
      access_token: 'jwt',
      refresh_token: 'ref',
    });

    const out = await loginWithProvider('steam');
    expect(api.post).toHaveBeenCalledWith('/auth/oauth/exchange', {
      code: 'one-time-code',
    });
    expect(out?.access_token).toBe('jwt');
  });

  it('throws provider error on callback error', async () => {
    (WebBrowser.openAuthSessionAsync as jest.Mock).mockResolvedValue({
      type: 'success',
      url: 'honks://oauth-callback?error=access_denied',
    });

    await expect(loginWithProvider('discord')).rejects.toThrow('access_denied');
  });

  it('links and unlinks accounts', async () => {
    (api.post as jest.Mock).mockResolvedValue({
      url: 'https://discord.com/api/oauth2/authorize?state=s',
    });
    (WebBrowser.openAuthSessionAsync as jest.Mock).mockResolvedValue({
      type: 'success',
      url: 'honks://oauth-callback?linked=discord',
    });

    await expect(linkProvider('discord')).resolves.toBe(true);
    expect(api.post).toHaveBeenCalledWith('/auth/oauth/discord/link-url', {
      redirectUri: 'honks://oauth-callback',
    });

    (api.get as jest.Mock).mockResolvedValue({ hasPassword: true, accounts: [] });
    await expect(fetchLinkedAccounts()).resolves.toEqual({
      hasPassword: true,
      accounts: [],
    });

    (api.delete as jest.Mock).mockResolvedValue(undefined);
    await unlinkProvider('discord');
    expect(api.delete).toHaveBeenCalledWith('/auth/oauth/accounts/discord');
  });
});
