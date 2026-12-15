import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { API_URL, api } from './api';
import type { AuthUser } from '../store/auth';

WebBrowser.maybeCompleteAuthSession();

export type OAuthProviderId =
  | 'google'
  | 'microsoft'
  | 'steam'
  | 'discord'
  | 'twitch'
  | 'apple';

export interface EnabledProvider {
  id: OAuthProviderId;
  label: string;
}

export interface LinkedAccount {
  provider: OAuthProviderId;
  displayName: string | null;
  avatarUrl: string | null;
  linkedAt: string;
}

export interface LinkedAccountsResponse {
  hasPassword: boolean;
  accounts: LinkedAccount[];
}

export type IoniconName = ComponentProps<typeof Ionicons>['name'];

export const PROVIDER_META: Record<
  OAuthProviderId,
  { label: string; icon: IoniconName; color: string }
> = {
  google: { label: 'Google', icon: 'logo-google', color: '#EA4335' },
  microsoft: { label: 'Xbox / Microsoft', icon: 'logo-xbox', color: '#107C10' },
  steam: { label: 'Steam', icon: 'logo-steam', color: '#66C0F4' },
  discord: { label: 'Discord', icon: 'logo-discord', color: '#5865F2' },
  twitch: { label: 'Twitch', icon: 'logo-twitch', color: '#9146FF' },
  apple: { label: 'Apple', icon: 'logo-apple', color: '#FFFFFF' },
};

function parseCallbackParams(url: string): Record<string, string> {
  const parsed = Linking.parse(url);
  const out: Record<string, string> = {};
  if (parsed.queryParams) {
    for (const [k, v] of Object.entries(parsed.queryParams)) {
      if (typeof v === 'string') out[k] = v;
    }
  }
  return out;
}

async function runOAuthSession(
  authUrl: string,
  redirectUri: string,
): Promise<Record<string, string> | null> {
  const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUri);
  if (result.type !== 'success' || !result.url) {
    return null;
  }
  const params = parseCallbackParams(result.url);
  if (params.error) {
    throw new Error(params.error);
  }
  return params;
}

export async function fetchEnabledProviders(): Promise<EnabledProvider[]> {
  const res = await api.get<{ providers: EnabledProvider[] }>(
    '/auth/oauth/providers',
  );
  return res.providers;
}

export async function loginWithProvider(provider: OAuthProviderId): Promise<{
  user: AuthUser;
  access_token: string;
  refresh_token: string;
} | null> {
  const redirectUri = Linking.createURL('oauth-callback');
  const authUrl = `${API_URL}/api/v1/auth/oauth/${provider}/start?redirect_uri=${encodeURIComponent(redirectUri)}`;
  const params = await runOAuthSession(authUrl, redirectUri);
  if (!params) return null;
  if (!params.code) {
    throw new Error('Code OAuth manquant');
  }

  return api.post<{
    user: AuthUser;
    access_token: string;
    refresh_token: string;
  }>('/auth/oauth/exchange', { code: params.code });
}

export async function linkProvider(provider: OAuthProviderId): Promise<boolean> {
  const redirectUri = Linking.createURL('oauth-callback');
  const { url } = await api.post<{ url: string }>(
    `/auth/oauth/${provider}/link-url`,
    { redirectUri },
  );
  const params = await runOAuthSession(url, redirectUri);
  return Boolean(params?.linked);
}

export function fetchLinkedAccounts(): Promise<LinkedAccountsResponse> {
  return api.get<LinkedAccountsResponse>('/auth/oauth/accounts');
}

export function unlinkProvider(provider: OAuthProviderId): Promise<void> {
  return api.delete<void>(`/auth/oauth/accounts/${provider}`);
}
