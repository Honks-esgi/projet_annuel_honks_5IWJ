import { useAuthStore } from '../store/auth';
import { api, ApiError } from './api';

type MockResponse = { status: number; body?: unknown };
const json = ({ status, body }: MockResponse) =>
  ({
    status,
    ok: status >= 200 && status < 300,
    json: () => Promise.resolve(body ?? {}),
  }) as Response;

const fetchMock = jest.fn<Promise<Response>, [string, RequestInit]>();
global.fetch = fetchMock as unknown as typeof fetch;

const user = { id: 'u1', username: 'alice', email: 'a@b.fr', firstName: 'A', lastName: 'L' };

beforeEach(() => {
  fetchMock.mockReset();
  useAuthStore.setState({ user, accessToken: 'old-access', refreshToken: 'old-refresh' });
});

describe('api client', () => {
  it('sends the bearer token', async () => {
    fetchMock.mockResolvedValueOnce(json({ status: 200, body: user }));
    await api.get('/users/me');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/v1\/users\/me$/);
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer old-access');
  });

  it('refreshes with { refreshToken } (the field the API validates) and retries once', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ status: 401 }))
      .mockResolvedValueOnce(json({ status: 200, body: { access_token: 'new-access', refresh_token: 'new-refresh' } }))
      .mockResolvedValueOnce(json({ status: 200, body: user }));

    await expect(api.get('/users/me')).resolves.toEqual(user);

    const refreshCall = fetchMock.mock.calls[1];
    expect(refreshCall[0]).toMatch(/\/auth\/refresh$/);
    expect(JSON.parse(refreshCall[1].body as string)).toEqual({ refreshToken: 'old-refresh' });
    expect(useAuthStore.getState().accessToken).toBe('new-access');
    expect((fetchMock.mock.calls[2][1].headers as Record<string, string>).Authorization).toBe('Bearer new-access');
  });

  it('shares ONE refresh between concurrent requests (tokens rotate)', async () => {
    fetchMock.mockImplementation((url: string, init: RequestInit) => {
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(json({ status: 200, body: { access_token: 'new-access', refresh_token: 'new-refresh' } }));
      }
      const auth = (init.headers as Record<string, string>).Authorization;
      return Promise.resolve(json(auth === 'Bearer new-access' ? { status: 200, body: [] } : { status: 401 }));
    });

    await Promise.all([api.get('/honks/received'), api.get('/sessions'), api.get('/friends')]);
    const refreshes = fetchMock.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'));
    expect(refreshes).toHaveLength(1);
  });

  it('uploads a form via XHR (bypasses fetch for New Architecture compatibility)', async () => {
    // XHR mock: first call → 401, triggers fetch refresh, second XHR call → 201
    let xhrCallCount = 0;
    const xhrInstances: MockXHR[] = [];
    class MockXHR {
      status = 0;
      responseText = '';
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      headers: Record<string, string> = {};
      open(_method: string, _url: string) {}
      setRequestHeader(k: string, v: string) { this.headers[k] = v; }
      send(_form: FormData) {
        xhrCallCount++;
        xhrInstances.push(this);
        const self = this;
        setTimeout(() => {
          if (xhrCallCount === 1) {
            self.status = 401; self.responseText = '{}';
          } else {
            self.status = 201; self.responseText = JSON.stringify(user);
          }
          self.onload?.();
        }, 0);
      }
    }
    (global as any).XMLHttpRequest = MockXHR;
    fetchMock
      .mockResolvedValueOnce(json({ status: 200, body: { access_token: 'new-access', refresh_token: 'new-refresh' } }));
    const form = new FormData();
    await expect(api.upload('/users/me/avatar', form)).resolves.toEqual(user);
    expect(xhrInstances[1].headers.Authorization).toBe('Bearer new-access');
    delete (global as any).XMLHttpRequest;
  });

  it('logs out when the refresh fails', async () => {
    fetchMock.mockResolvedValueOnce(json({ status: 401 })).mockResolvedValueOnce(json({ status: 401 }));
    await expect(api.get('/users/me')).rejects.toMatchObject({ status: 401 });
    expect(useAuthStore.getState().user).toBeNull();
  });

  it('never tries to refresh on a failed login: shows "Identifiants incorrects"', async () => {
    fetchMock.mockResolvedValueOnce(json({ status: 401, body: { message: 'Invalid credentials' } }));
    await expect(api.post('/auth/login', { username: 'a', password: 'b' })).rejects.toThrow('Identifiants incorrects');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().user).not.toBeNull();
  });

  it('joins class-validator messages and handles rate limiting', async () => {
    fetchMock.mockResolvedValueOnce(json({ status: 400, body: { message: ['email must be an email', 'password too weak'] } }));
    await expect(api.post('/auth/register', {})).rejects.toThrow('email must be an email\npassword too weak');
    fetchMock.mockResolvedValueOnce(json({ status: 429 }));
    await expect(api.post('/auth/login', {})).rejects.toThrow(/Trop de tentatives/);
  });

  it('reports network failures clearly', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    const error = await api.get('/users/me').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(0);
  });
});
