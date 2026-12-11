import { useAuthStore } from './auth';
import { useNotifStore } from './notifs';
import { connectSocket, disconnectSocket } from './socket';

type Handler = (payload?: unknown) => void;
const mockHandlers = new Map<string, Handler>();
const mockSocket = {
  active: true,
  connect: jest.fn(),
  disconnect: jest.fn(),
  on: (event: string, handler: Handler) => mockHandlers.set(event, handler),
};
const mockIo = jest.fn((_url: string, _options: unknown) => mockSocket);
jest.mock('socket.io-client', () => ({ io: (url: string, options: unknown) => mockIo(url, options) }));

const fire = (event: string) => mockHandlers.get(event)?.();
const sentToken = () => {
  const { auth } = mockIo.mock.calls[0][1] as { auth: (cb: (d: { token: string }) => void) => void };
  let token = '';
  auth((d) => { token = d.token; });
  return token;
};
const fetchMock = jest.fn();
global.fetch = fetchMock as unknown as typeof fetch;

const user = { id: 'u1', username: 'alice', email: 'a@b.fr', firstName: 'A', lastName: 'L' };

beforeEach(() => {
  disconnectSocket();
  jest.clearAllMocks();
  mockHandlers.clear();
  mockSocket.active = true;
  useAuthStore.setState({ user, accessToken: 'old', refreshToken: 'r' });
  connectSocket();
});

it('opens a single socket', () => {
  connectSocket();
  expect(mockIo).toHaveBeenCalledTimes(1);
});

it('always sends the current access token', () => {
  expect(sentToken()).toBe('old');
  useAuthStore.getState().setTokens('new', 'r2');
  expect(sentToken()).toBe('new');
});

it('refreshes the session once when the server refuses the token', async () => {
  fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve({ access_token: 'new', refresh_token: 'r2' }) });
  mockSocket.active = false;
  fire('connect_error');
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(sentToken()).toBe('new');
  expect(mockSocket.connect).toHaveBeenCalledTimes(1);
  fire('connect_error');
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('leaves network errors to socket.io', () => {
  fire('connect_error');
  expect(fetchMock).not.toHaveBeenCalled();
});

it('reloads the screens after a reconnection, not after the first connection', () => {
  fire('connect');
  expect(useNotifStore.getState().honksVersion).toBe(0);
  fire('connect');
  expect(useNotifStore.getState().honksVersion).toBe(1);
});

it('forgets everything when the user leaves', () => {
  fire('honk:received');
  expect(useNotifStore.getState().unreadHonks).toBe(1);
  disconnectSocket();
  expect(mockSocket.disconnect).toHaveBeenCalled();
  expect(useNotifStore.getState().unreadHonks).toBe(0);
});
