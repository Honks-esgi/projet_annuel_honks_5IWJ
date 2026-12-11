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

  it('uploads a form without json encoding, and refreshes like any request', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ status: 401 }))
      .mockResolvedValueOnce(json({ status: 200, body: { access_token: 'new-access', refresh_token: 'new-refresh' } }))
      .mockResolvedValueOnce(json({ status: 201, body: user }));
    const form = new FormData();
    await expect(api.upload('/users/me/avatar', form)).resolves.toEqual(user);
    const [, init] = fetchMock.mock.calls[2];
    expect(init.body).toBe(form);
    expect(init.headers).not.toHaveProperty('Content-Type');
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
