import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { createSign, randomBytes, randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { AuthResponseDto } from './dto/auth-response.dto';
import { OAuthProvider, UserLinkedAccount } from './user-linked-account.entity';

export interface EnabledProviderDto {
  id: OAuthProvider;
  label: string;
}

export interface LinkedAccountDto {
  provider: OAuthProvider;
  displayName: string | null;
  avatarUrl: string | null;
  linkedAt: Date;
}

interface OAuthStatePayload {
  kind: 'oauth_state';
  mode: 'login' | 'link';
  provider: OAuthProvider;
  redirectUri: string;
  userId?: string;
  nonce: string;
}

export interface NormalizedOAuthProfile {
  providerUserId: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
}

interface OAuth2ProviderSpec {
  authUrl: string;
  tokenUrl: string;
  clientIdEnv: string;
  clientSecretEnv?: string;
  scope: string;
  extraAuthParams?: Record<string, string>;
}

const PROVIDER_LABELS: Record<OAuthProvider, string> = {
  [OAuthProvider.GOOGLE]: 'Google',
  [OAuthProvider.MICROSOFT]: 'Xbox / Microsoft',
  [OAuthProvider.STEAM]: 'Steam',
  [OAuthProvider.DISCORD]: 'Discord',
  [OAuthProvider.TWITCH]: 'Twitch',
  [OAuthProvider.APPLE]: 'Apple',
};

const REQUIRED_ENV_KEYS: Record<OAuthProvider, string[]> = {
  [OAuthProvider.GOOGLE]: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
  [OAuthProvider.MICROSOFT]: ['MICROSOFT_CLIENT_ID', 'MICROSOFT_CLIENT_SECRET'],
  [OAuthProvider.DISCORD]: ['DISCORD_CLIENT_ID', 'DISCORD_CLIENT_SECRET'],
  [OAuthProvider.TWITCH]: ['TWITCH_CLIENT_ID', 'TWITCH_CLIENT_SECRET'],
  [OAuthProvider.STEAM]: [],
  [OAuthProvider.APPLE]: [
    'APPLE_CLIENT_ID',
    'APPLE_TEAM_ID',
    'APPLE_KEY_ID',
    'APPLE_PRIVATE_KEY',
  ],
};

const OAUTH2_SPECS: Partial<Record<OAuthProvider, OAuth2ProviderSpec>> = {
  [OAuthProvider.GOOGLE]: {
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    clientIdEnv: 'GOOGLE_CLIENT_ID',
    clientSecretEnv: 'GOOGLE_CLIENT_SECRET',
    scope: 'openid email profile',
    extraAuthParams: { prompt: 'select_account' },
  },
  [OAuthProvider.MICROSOFT]: {
    authUrl:
      'https://login.microsoftonline.com/consumers/oauth2/v2.0/authorize',
    tokenUrl: 'https://login.microsoftonline.com/consumers/oauth2/v2.0/token',
    clientIdEnv: 'MICROSOFT_CLIENT_ID',
    clientSecretEnv: 'MICROSOFT_CLIENT_SECRET',
    scope: 'openid email profile',
    extraAuthParams: { prompt: 'select_account' },
  },
  [OAuthProvider.DISCORD]: {
    authUrl: 'https://discord.com/api/oauth2/authorize',
    tokenUrl: 'https://discord.com/api/oauth2/token',
    clientIdEnv: 'DISCORD_CLIENT_ID',
    clientSecretEnv: 'DISCORD_CLIENT_SECRET',
    scope: 'identify email',
  },
  [OAuthProvider.TWITCH]: {
    authUrl: 'https://id.twitch.tv/oauth2/authorize',
    tokenUrl: 'https://id.twitch.tv/oauth2/token',
    clientIdEnv: 'TWITCH_CLIENT_ID',
    clientSecretEnv: 'TWITCH_CLIENT_SECRET',
    scope: 'user:read:email',
  },
  [OAuthProvider.APPLE]: {
    authUrl: 'https://appleid.apple.com/auth/authorize',
    tokenUrl: 'https://appleid.apple.com/auth/token',
    clientIdEnv: 'APPLE_CLIENT_ID',
    scope: 'name email',
    extraAuthParams: { response_mode: 'form_post' },
  },
};

const EXCHANGE_TTL_MS = 60_000;
const STATE_TTL_MS = 5 * 60_000;
const MAX_PENDING_ENTRIES = 5_000;
const STEAM_OPENID_ENDPOINT = 'https://steamcommunity.com/openid/login';
const STEAM_CLAIMED_ID_RE =
  /^https:\/\/steamcommunity\.com\/openid\/id\/(\d+)$/;

@Injectable()
export class OAuthService {
  private readonly logger = new Logger(OAuthService.name);
  private readonly exchangeCodes = new Map<
    string,
    { userId: string; expiresAt: number }
  >();
  private readonly usedStateNonces = new Map<string, { expiresAt: number }>();

  constructor(
    @InjectRepository(UserLinkedAccount)
    private readonly linkedRepo: Repository<UserLinkedAccount>,
    private readonly usersService: UsersService,
    private readonly authService: AuthService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  parseProvider(raw: string): OAuthProvider {
    const lower = raw.toLowerCase() as OAuthProvider;
    if (!Object.values(OAuthProvider).includes(lower)) {
      throw new BadRequestException(`Unsupported OAuth provider: ${raw}`);
    }
    return lower;
  }

  getEnabledProviders(): EnabledProviderDto[] {
    return Object.values(OAuthProvider)
      .filter((p) => this.isProviderConfigured(p))
      .map((id) => ({ id, label: PROVIDER_LABELS[id] }));
  }

  isProviderConfigured(provider: OAuthProvider): boolean {
    if (provider === OAuthProvider.STEAM) {
      return Boolean(
        this.env('STEAM_API_KEY') ||
        this.env('STEAM_OPENID_ENABLED') === 'true',
      );
    }
    return REQUIRED_ENV_KEYS[provider].every((key) => Boolean(this.env(key)));
  }

  validateRedirectUri(raw?: string): string {
    const candidate = (raw ?? 'honks://oauth-callback').trim();
    let parsed: URL;
    try {
      parsed = new URL(candidate);
    } catch {
      throw new BadRequestException('Invalid redirect_uri');
    }
    if (parsed.username || parsed.password) {
      throw new BadRequestException('Invalid redirect_uri');
    }
    const isCustomScheme =
      parsed.protocol === 'honks:' || parsed.protocol === 'exp:';
    const isLocalHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (!isCustomScheme && !isLocalHttp) {
      throw new BadRequestException('Invalid redirect_uri');
    }
    return parsed.toString();
  }

  async buildAuthorizationUrl(
    provider: OAuthProvider,
    mode: 'login' | 'link',
    redirectUri?: string,
    userId?: string,
  ): Promise<string> {
    if (!this.isProviderConfigured(provider)) {
      throw new BadRequestException(
        `OAuth provider ${provider} is not configured`,
      );
    }
    const safeRedirect = this.validateRedirectUri(redirectUri);
    const state = await this.signState({
      kind: 'oauth_state',
      mode,
      provider,
      redirectUri: safeRedirect,
      userId,
      nonce: randomUUID(),
    });
    const callbackUrl = this.getCallbackUrl(provider);

    if (provider === OAuthProvider.STEAM) {
      const returnTo = `${callbackUrl}?state=${encodeURIComponent(state)}`;
      const params = new URLSearchParams({
        'openid.ns': 'http://specs.openid.net/auth/2.0',
        'openid.mode': 'checkid_setup',
        'openid.return_to': returnTo,
        'openid.realm': new URL(callbackUrl).origin,
        'openid.identity': 'http://specs.openid.net/auth/2.0/identifier_select',
        'openid.claimed_id':
          'http://specs.openid.net/auth/2.0/identifier_select',
      });
      return `${STEAM_OPENID_ENDPOINT}?${params.toString()}`;
    }

    const spec = OAUTH2_SPECS[provider]!;
    const params = new URLSearchParams({
      client_id: this.env(spec.clientIdEnv)!,
      redirect_uri: callbackUrl,
      response_type: 'code',
      scope: spec.scope,
      state,
      ...(spec.extraAuthParams ?? {}),
    });
    return `${spec.authUrl}?${params.toString()}`;
  }

  async handleCallback(
    provider: OAuthProvider,
    query: Record<string, string | undefined>,
  ): Promise<string> {
    const rawState = query.state;
    if (!rawState) {
      throw new BadRequestException('Missing OAuth state');
    }
    const state = await this.verifyState(rawState, provider);

    if (query.error) {
      return this.appendParams(state.redirectUri, {
        error: query.error_description || query.error,
      });
    }

    try {
      const profile =
        provider === OAuthProvider.STEAM
          ? await this.verifySteamCallback(query)
          : await this.exchangeOAuth2Callback(provider, query.code);

      if (state.mode === 'link') {
        if (!state.userId) {
          throw new UnauthorizedException('Missing user in link state');
        }
        await this.linkToUser(state.userId, provider, profile);
        return this.appendParams(state.redirectUri, { linked: provider });
      }

      const userId = await this.resolveOrCreateUser(provider, profile);
      const code = this.issueExchangeCode(userId);
      return this.appendParams(state.redirectUri, { code, provider });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'OAuth authentication failed';
      this.logger.warn(`OAuth callback failed (${provider}): ${message}`);
      return this.appendParams(state.redirectUri, { error: message });
    }
  }

  async exchangeCode(code: string): Promise<AuthResponseDto> {
    this.pruneMap(this.exchangeCodes);
    const entry = this.exchangeCodes.get(code);
    if (!entry || entry.expiresAt < Date.now()) {
      this.exchangeCodes.delete(code);
      throw new UnauthorizedException('Invalid or expired OAuth code');
    }
    this.exchangeCodes.delete(code);

    const user = await this.usersService.findById(entry.userId);
    if (!user.isActive) {
      throw new UnauthorizedException('Account is disabled');
    }
    return this.authService.login(user);
  }

  async listAccounts(userId: string): Promise<{
    hasPassword: boolean;
    accounts: LinkedAccountDto[];
  }> {
    const [user, accounts] = await Promise.all([
      this.usersService.findWithSecretsById(userId),
      this.linkedRepo.find({
        where: { userId },
        order: { createdAt: 'ASC' },
      }),
    ]);
    if (!user) throw new NotFoundException(`User ${userId} not found`);
    return {
      hasPassword: Boolean(user.password),
      accounts: accounts.map((a) => ({
        provider: a.provider,
        displayName: a.displayName,
        avatarUrl: a.avatarUrl,
        linkedAt: a.createdAt,
      })),
    };
  }

  async unlinkAccount(userId: string, provider: OAuthProvider): Promise<void> {
    const [user, accounts] = await Promise.all([
      this.usersService.findWithSecretsById(userId),
      this.linkedRepo.find({ where: { userId } }),
    ]);
    if (!user) throw new NotFoundException(`User ${userId} not found`);

    const target = accounts.find((a) => a.provider === provider);
    if (!target) {
      throw new NotFoundException(`Provider ${provider} is not linked`);
    }
    const remaining = accounts.filter((a) => a.provider !== provider);
    if (!user.password && remaining.length === 0) {
      throw new BadRequestException(
        'Cannot unlink the last login method without setting a password first',
      );
    }
    await this.linkedRepo.delete({ id: target.id });
  }

  private async linkToUser(
    userId: string,
    provider: OAuthProvider,
    profile: NormalizedOAuthProfile,
  ): Promise<void> {
    const existingByProvider = await this.linkedRepo.findOne({
      where: { provider, providerUserId: profile.providerUserId },
    });
    if (existingByProvider && existingByProvider.userId !== userId) {
      throw new ConflictException(
        `This ${PROVIDER_LABELS[provider]} account is already linked to another user`,
      );
    }

    const existingForUser = await this.linkedRepo.findOne({
      where: { userId, provider },
    });
    if (existingForUser) {
      await this.linkedRepo.update(
        { id: existingForUser.id },
        {
          providerUserId: profile.providerUserId,
          displayName: profile.displayName,
          avatarUrl: profile.avatarUrl,
        },
      );
      return;
    }

    await this.saveLink(userId, provider, profile);
  }

  private async resolveOrCreateUser(
    provider: OAuthProvider,
    profile: NormalizedOAuthProfile,
  ): Promise<string> {
    const existingLink = await this.linkedRepo.findOne({
      where: { provider, providerUserId: profile.providerUserId },
    });
    if (existingLink) {
      return existingLink.userId;
    }

    let user =
      profile.email && profile.emailVerified
        ? await this.usersService.findByEmail(profile.email)
        : null;

    if (!user) {
      const syntheticEmail = `${provider}_${profile.providerUserId}@oauth.honks.local`;
      const emailToUse =
        profile.email && !(await this.usersService.findByEmail(profile.email))
          ? profile.email
          : syntheticEmail;

      user = await this.usersService.createOAuthUser({
        email: emailToUse,
        baseUsername:
          profile.displayName ||
          (profile.email ? profile.email.split('@')[0] : provider),
        firstName: profile.firstName,
        lastName: profile.lastName,
        avatarUrl: profile.avatarUrl,
        emailVerified: Boolean(profile.email && profile.emailVerified),
      });
    }

    await this.saveLink(user.id, provider, profile);
    return user.id;
  }

  private saveLink(
    userId: string,
    provider: OAuthProvider,
    profile: NormalizedOAuthProfile,
  ) {
    return this.linkedRepo.save(
      this.linkedRepo.create({
        userId,
        provider,
        providerUserId: profile.providerUserId,
        displayName: profile.displayName,
        avatarUrl: profile.avatarUrl,
      }),
    );
  }

  private async verifySteamCallback(
    query: Record<string, string | undefined>,
  ): Promise<NormalizedOAuthProfile> {
    const claimedId = query['openid.claimed_id'];
    const match = claimedId ? STEAM_CLAIMED_ID_RE.exec(claimedId) : null;
    if (
      !match ||
      query['openid.mode'] !== 'id_res' ||
      query['openid.op_endpoint'] !== STEAM_OPENID_ENDPOINT ||
      query['openid.identity'] !== claimedId ||
      !query['openid.return_to']?.startsWith(
        this.getCallbackUrl(OAuthProvider.STEAM),
      )
    ) {
      throw new UnauthorizedException('Invalid Steam OpenID response');
    }

    const verifyParams = new URLSearchParams();
    for (const [key, val] of Object.entries(query)) {
      if (key.startsWith('openid.') && val !== undefined) {
        verifyParams.set(key, val);
      }
    }
    verifyParams.set('openid.mode', 'check_authentication');

    const verifyRes = await fetch(STEAM_OPENID_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: verifyParams.toString(),
      signal: AbortSignal.timeout(6000),
    });
    const text = await verifyRes.text();
    if (!verifyRes.ok || !text.includes('is_valid:true')) {
      throw new UnauthorizedException('Steam OpenID verification failed');
    }

    const steamId = match[1];
    let displayName = `steam_${steamId.slice(-6)}`;
    let avatarUrl: string | null = null;

    const apiKey = this.env('STEAM_API_KEY');
    if (apiKey) {
      const summaryRes = await fetch(
        `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/?key=${encodeURIComponent(apiKey)}&steamids=${encodeURIComponent(steamId)}`,
        { signal: AbortSignal.timeout(5000) },
      ).catch(() => null);
      if (summaryRes?.ok) {
        const json = (await summaryRes.json()) as {
          response?: {
            players?: Array<{ personaname?: string; avatarfull?: string }>;
          };
        };
        const p = json.response?.players?.[0];
        if (p?.personaname) displayName = p.personaname;
        if (p?.avatarfull) avatarUrl = p.avatarfull;
      }
    }

    return {
      providerUserId: steamId,
      email: null,
      emailVerified: false,
      displayName,
      firstName: displayName,
      lastName: 'Steam',
      avatarUrl,
    };
  }

  private async exchangeOAuth2Callback(
    provider: OAuthProvider,
    code?: string,
  ): Promise<NormalizedOAuthProfile> {
    if (!code) {
      throw new BadRequestException('Missing authorization code');
    }
    const spec = OAUTH2_SPECS[provider]!;
    const clientId = this.env(spec.clientIdEnv)!;
    const clientSecret =
      provider === OAuthProvider.APPLE
        ? this.buildAppleClientSecret()
        : this.env(spec.clientSecretEnv!)!;

    const tokens = await this.fetchJson<{
      access_token?: string;
      id_token?: string;
    }>(
      spec.tokenUrl,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: this.getCallbackUrl(provider),
          grant_type: 'authorization_code',
        }),
      },
      `${PROVIDER_LABELS[provider]} token exchange failed`,
    );

    if (provider === OAuthProvider.APPLE) {
      return this.parseAppleIdToken(tokens.id_token, clientId);
    }

    const accessToken = tokens.access_token;
    if (!accessToken) {
      throw new UnauthorizedException(
        `${PROVIDER_LABELS[provider]} access_token missing`,
      );
    }

    switch (provider) {
      case OAuthProvider.GOOGLE:
        return this.fetchGoogleProfile(accessToken);
      case OAuthProvider.MICROSOFT:
        return this.fetchMicrosoftProfile(accessToken);
      case OAuthProvider.DISCORD:
        return this.fetchDiscordProfile(accessToken);
      case OAuthProvider.TWITCH:
        return this.fetchTwitchProfile(accessToken, clientId);
      default:
        throw new BadRequestException(
          `Unsupported OAuth2 provider: ${provider}`,
        );
    }
  }

  private async fetchGoogleProfile(
    accessToken: string,
  ): Promise<NormalizedOAuthProfile> {
    const u = await this.fetchJson<{
      sub: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      given_name?: string;
      family_name?: string;
      picture?: string;
    }>(
      'https://www.googleapis.com/oauth2/v3/userinfo',
      { headers: { Authorization: `Bearer ${accessToken}` } },
      'Google userinfo failed',
    );
    return {
      providerUserId: u.sub,
      email: u.email ?? null,
      emailVerified: Boolean(u.email_verified),
      displayName: u.name ?? u.email ?? null,
      firstName: u.given_name ?? u.name ?? 'Player',
      lastName: u.family_name ?? 'Honks',
      avatarUrl: u.picture ?? null,
    };
  }

  private async fetchMicrosoftProfile(
    accessToken: string,
  ): Promise<NormalizedOAuthProfile> {
    const u = await this.fetchJson<{
      sub: string;
      email?: string;
      name?: string;
      given_name?: string;
      family_name?: string;
    }>(
      'https://graph.microsoft.com/oidc/userinfo',
      { headers: { Authorization: `Bearer ${accessToken}` } },
      'Microsoft userinfo failed',
    );
    return {
      providerUserId: u.sub,
      email: u.email ?? null,
      emailVerified: Boolean(u.email),
      displayName: u.name ?? u.email ?? null,
      firstName: u.given_name ?? u.name ?? 'Xbox',
      lastName: u.family_name ?? 'Player',
      avatarUrl: null,
    };
  }

  private async fetchDiscordProfile(
    accessToken: string,
  ): Promise<NormalizedOAuthProfile> {
    const u = await this.fetchJson<{
      id: string;
      username: string;
      global_name?: string | null;
      email?: string | null;
      verified?: boolean;
      avatar?: string | null;
    }>(
      'https://discord.com/api/users/@me',
      { headers: { Authorization: `Bearer ${accessToken}` } },
      'Discord userinfo failed',
    );
    const displayName = u.global_name || u.username;
    return {
      providerUserId: u.id,
      email: u.email ?? null,
      emailVerified: Boolean(u.verified),
      displayName,
      firstName: displayName,
      lastName: 'Discord',
      avatarUrl: u.avatar
        ? `https://cdn.discordapp.com/avatars/${encodeURIComponent(u.id)}/${encodeURIComponent(u.avatar)}.png`
        : null,
    };
  }

  private async fetchTwitchProfile(
    accessToken: string,
    clientId: string,
  ): Promise<NormalizedOAuthProfile> {
    const json = await this.fetchJson<{
      data?: Array<{
        id: string;
        login: string;
        display_name: string;
        email?: string;
        profile_image_url?: string;
      }>;
    }>(
      'https://api.twitch.tv/helix/users',
      {
        headers: {
          'Client-Id': clientId,
          Authorization: `Bearer ${accessToken}`,
        },
      },
      'Twitch userinfo failed',
    );
    const u = json.data?.[0];
    if (!u) {
      throw new UnauthorizedException('Twitch user missing');
    }
    return {
      providerUserId: u.id,
      email: u.email ?? null,
      emailVerified: Boolean(u.email),
      displayName: u.display_name || u.login,
      firstName: u.display_name || u.login,
      lastName: 'Twitch',
      avatarUrl: u.profile_image_url ?? null,
    };
  }

  private parseAppleIdToken(
    idToken: string | undefined,
    expectedClientId: string,
  ): NormalizedOAuthProfile {
    if (!idToken) {
      throw new UnauthorizedException('Missing Apple id_token');
    }
    const payloadPart = idToken.split('.')[1];
    if (!payloadPart) {
      throw new UnauthorizedException('Invalid Apple id_token');
    }
    const claims = JSON.parse(
      Buffer.from(payloadPart, 'base64url').toString('utf8'),
    ) as {
      iss?: string;
      aud?: string;
      exp?: number;
      sub?: string;
      email?: string;
      email_verified?: boolean | string;
    };
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      claims.iss !== 'https://appleid.apple.com' ||
      claims.aud !== expectedClientId ||
      typeof claims.exp !== 'number' ||
      claims.exp <= nowSec ||
      typeof claims.sub !== 'string' ||
      claims.sub.length === 0
    ) {
      throw new UnauthorizedException('Invalid Apple id_token claims');
    }
    const emailVerified =
      claims.email_verified === true || claims.email_verified === 'true';
    const nameFromEmail = claims.email ? claims.email.split('@')[0] : 'Apple';
    return {
      providerUserId: claims.sub,
      email: claims.email ?? null,
      emailVerified,
      displayName: claims.email ?? `apple_${claims.sub.slice(0, 6)}`,
      firstName: nameFromEmail,
      lastName: 'Apple',
      avatarUrl: null,
    };
  }

  private async fetchJson<T>(
    url: string,
    init: RequestInit,
    errorMessage: string,
  ): Promise<T> {
    const res = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      throw new UnauthorizedException(errorMessage);
    }
    return (await res.json()) as T;
  }

  private buildAppleClientSecret(): string {
    const teamId = this.env('APPLE_TEAM_ID')!;
    const clientId = this.env('APPLE_CLIENT_ID')!;
    const keyId = this.env('APPLE_KEY_ID')!;
    const privateKey = this.env('APPLE_PRIVATE_KEY')!.replace(/\\n/g, '\n');
    const now = Math.floor(Date.now() / 1000);

    const header = Buffer.from(
      JSON.stringify({ alg: 'ES256', kid: keyId }),
    ).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({
        iss: teamId,
        iat: now,
        exp: now + 300,
        aud: 'https://appleid.apple.com',
        sub: clientId,
      }),
    ).toString('base64url');

    const signer = createSign('SHA256');
    signer.update(`${header}.${payload}`);
    const sig = signer.sign({ key: privateKey, dsaEncoding: 'ieee-p1363' });
    return `${header}.${payload}.${sig.toString('base64url')}`;
  }

  private async signState(payload: OAuthStatePayload): Promise<string> {
    return this.jwtService.signAsync(payload, {
      secret: this.config.getOrThrow<string>('JWT_SECRET'),
      algorithm: 'HS256',
      expiresIn: '5m',
    });
  }

  private async verifyState(
    token: string,
    provider: OAuthProvider,
  ): Promise<OAuthStatePayload> {
    let payload: OAuthStatePayload;
    try {
      payload = await this.jwtService.verifyAsync<OAuthStatePayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_SECRET'),
        algorithms: ['HS256'],
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired OAuth state');
    }
    if (
      payload.kind !== 'oauth_state' ||
      payload.provider !== provider ||
      typeof payload.nonce !== 'string' ||
      !payload.nonce
    ) {
      throw new UnauthorizedException('OAuth state mismatch');
    }
    this.pruneMap(this.usedStateNonces);
    if (this.usedStateNonces.has(payload.nonce)) {
      throw new UnauthorizedException('OAuth state already used');
    }
    this.usedStateNonces.set(payload.nonce, {
      expiresAt: Date.now() + STATE_TTL_MS,
    });
    return {
      ...payload,
      redirectUri: this.validateRedirectUri(payload.redirectUri),
    };
  }

  private issueExchangeCode(userId: string): string {
    this.pruneMap(this.exchangeCodes);
    const code = randomBytes(24).toString('base64url');
    this.exchangeCodes.set(code, {
      userId,
      expiresAt: Date.now() + EXCHANGE_TTL_MS,
    });
    return code;
  }

  private pruneMap<T extends { expiresAt: number }>(map: Map<string, T>): void {
    const now = Date.now();
    for (const [k, v] of map.entries()) {
      if (v.expiresAt < now) map.delete(k);
    }
    while (map.size >= MAX_PENDING_ENTRIES) {
      const oldest = map.keys().next().value;
      if (oldest === undefined) break;
      map.delete(oldest);
    }
  }

  private getCallbackUrl(provider: OAuthProvider): string {
    const base = (
      this.config.get<string>('API_BASE_URL') || 'http://localhost:3000'
    ).replace(/\/$/, '');
    return `${base}/api/v1/auth/oauth/${provider}/callback`;
  }

  private appendParams(
    baseUri: string,
    params: Record<string, string>,
  ): string {
    const url = new URL(this.validateRedirectUri(baseUri));
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v);
    }
    return url.toString();
  }

  private env(key: string): string | undefined {
    return this.config.get<string>(key)?.trim() || undefined;
  }
}
