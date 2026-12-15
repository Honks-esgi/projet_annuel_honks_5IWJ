import { useAuthStore } from '../store/auth';

export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000'
).replace(/\/$/, '');
const BASE = `${API_URL}/api/v1`;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type ApiOptions = Omit<RequestInit, 'body'> & { body?: unknown };
export type TokensResponse = { access_token: string; refresh_token: string };

const AUTH_ROUTES = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/forgot-password', '/auth/reset-password'];

const jsonBody = (body: unknown) => (body === undefined ? undefined : JSON.stringify(body));

// single refresh tokens rotate
let refreshing: Promise<boolean> | null = null;

async function request<T>(path: string, options: ApiOptions = {}, retried = false): Promise<T> {
  const { accessToken } = useAuthStore.getState();
  // fetch sets the multipart boundary itself
  const isForm = options.body instanceof FormData;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers as Record<string, string> | undefined),
  };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...options,
      headers,
      body: isForm ? (options.body as FormData) : jsonBody(options.body),
    });
  } catch {
    throw new ApiError(0, 'Serveur injoignable, vérifie ta connexion');
  }

  if (res.status === 401 && !AUTH_ROUTES.includes(path)) {
    if (!retried && (await refreshSession())) {
      return request<T>(path, options, true);
    }
    useAuthStore.getState().logout();
    throw new ApiError(401, 'Session expirée, reconnecte-toi');
  }

  if (!res.ok) throw new ApiError(res.status, await errorMessage(res, path));
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export function refreshSession(): Promise<boolean> {
  refreshing ??= doRefresh().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function doRefresh(): Promise<boolean> {
  const { refreshToken, setTokens } = useAuthStore.getState();
  if (!refreshToken) return false;
  try {
    const res = await fetch(`${BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as TokensResponse;
    setTokens(data.access_token, data.refresh_token);
    return true;
  } catch {
    return false;
  }
}

async function errorMessage(res: Response, path: string): Promise<string> {
  if (res.status === 401 && path === '/auth/login') return 'Identifiants incorrects';
  if (res.status === 429) return 'Trop de tentatives, réessaie dans une minute';
  if (res.status >= 500) return 'Erreur du serveur, réessaie plus tard';
  const body = (await res.json().catch(() => ({}))) as { message?: string | string[] };
  if (Array.isArray(body.message)) return body.message.join('\n');
  return body.message ?? `Erreur ${res.status}`;
}

// XHR is used for multipart uploads because React Native's fetch (esp. with
// the New Architecture / Hermes) does not reliably stream local file:// URIs.
function uploadXHR<T>(path: string, form: FormData, retried = false): Promise<T> {
  return new Promise((resolve, reject) => {
    const { accessToken } = useAuthStore.getState();
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${BASE}${path}`);
    xhr.setRequestHeader('Accept', 'application/json');
    if (accessToken) xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    xhr.onload = () => {
      if (xhr.status === 401 && !retried) {
        refreshSession().then((ok) => {
          if (ok) uploadXHR<T>(path, form, true).then(resolve).catch(reject);
          else {
            useAuthStore.getState().logout();
            reject(new ApiError(401, 'Session expirée, reconnecte-toi'));
          }
        }).catch(() => reject(new ApiError(401, 'Session expirée, reconnecte-toi')));
        return;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        try { resolve(JSON.parse(xhr.responseText) as T); }
        catch { reject(new ApiError(xhr.status, 'Réponse invalide')); }
        return;
      }
      const status = xhr.status;
      try {
        const body = JSON.parse(xhr.responseText) as { message?: string | string[] };
        const msg = Array.isArray(body.message) ? body.message.join('\n') : (body.message ?? `Erreur ${status}`);
        reject(new ApiError(status, msg));
      } catch { reject(new ApiError(status, `Erreur ${status}`)); }
    };
    xhr.onerror = () => reject(new ApiError(0, 'Serveur injoignable, vérifie ta connexion'));
    xhr.send(form);
  });
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body }),
  patch: <T>(path: string, body: unknown) => request<T>(path, { method: 'PATCH', body }),
  delete: <T>(path: string, body?: unknown) => request<T>(path, { method: 'DELETE', body }),
  upload: <T>(path: string, form: FormData) => uploadXHR<T>(path, form),
};
