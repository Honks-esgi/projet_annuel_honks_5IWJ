import { io, type Socket } from 'socket.io-client';
import { API_URL, refreshSession } from '../lib/api';
import { useAuthStore } from './auth';
import { useNotifStore } from './notifs';
import type { ApiMessageDto, SessionMessageDto } from '../lib/api-types';

let socket: Socket | null = null;

export function connectSocket() {
  if (socket) return;
  const notifs = useNotifStore.getState();
  let connectedOnce = false;
  let refreshed = false;

  const s = io(API_URL, {
    // read at every attempt, access tokens last 15 minutes
    auth: (cb) => cb({ token: useAuthStore.getState().accessToken }),
    transports: ['websocket'],
    reconnectionDelay: 2000,
    reconnectionDelayMax: 30_000,
  });
  socket = s;

  s.on('connect', () => {
    refreshed = false;
    // events were missed while offline
    if (connectedOnce) notifs.reloadAll();
    connectedOnce = true;
  });

  s.on('connect_error', () => {
    // still active means a network error, socket.io retries by itself
    if (s.active || refreshed) return;
    refreshed = true;
    void refreshSession().then((ok) => {
      if (ok && socket === s) s.connect();
    });
  });

  s.on('honk:received', notifs.honkReceived);
  s.on('honk:cancelled', notifs.honkCancelled);
  s.on('honk:responded', notifs.honkResponded);
  s.on('friend_request:received', notifs.friendRequestReceived);
  s.on('friend_request:accepted', notifs.friendsChanged);
  s.on('friend:status', notifs.friendsChanged);
  s.on('session:updated', notifs.sessionsChanged);
  s.on('session:ended', notifs.sessionsChanged);
  s.on('message:received', (payload: { senderId: string }) => notifs.incMessages(payload.senderId));
  s.on('message:read', (payload: { byUserId: string }) => notifs.clearMessages(payload.byUserId));
  s.on('message:reaction', (msg: ApiMessageDto) => notifs.setReactionUpdate(msg));
  s.on('session:message', (msg: SessionMessageDto) => {
    notifs.addSessionMessage(msg);
    notifs.incSessionMessages(msg.sessionId);
  });
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
  useNotifStore.getState().reset();
}
