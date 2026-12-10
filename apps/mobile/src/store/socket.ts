import { io, type Socket } from 'socket.io-client';
import { create } from 'zustand';
import { API_URL } from '../lib/api';
import { useAuthStore } from './auth';
import { useNotifStore } from './notifs';

type SocketState = {
  socket: Socket | null;
  connect: (token: string) => void;
  disconnect: () => void;
};

export const useSocketStore = create<SocketState>((set, get) => ({
  socket: null,

  connect(token: string) {
    const existing = get().socket;
    if (existing?.connected) return;

    const socket = io(API_URL, {
      auth: { token },
      transports: ['websocket'],
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
    });

    socket.on('honk:received', () => {
      useNotifStore.getState().incHonks();
    });

    socket.on('friend_request:received', () => {
      useNotifStore.getState().incFriendRequests();
    });

    socket.on('friend:status', ({ userId, status }: { userId: string; status: string }) => {
      useNotifStore.getState().setFriendStatus(userId, status);
    });

    socket.on('session:updated', (payload: unknown) => {
      useNotifStore.getState().setSessionEvent(payload);
    });

    socket.on('session:ended', (payload: unknown) => {
      useNotifStore.getState().setSessionEvent(payload);
    });

    set({ socket });
  },

  disconnect() {
    get().socket?.disconnect();
    set({ socket: null });
  },
}));

export function connectSocket() {
  const token = useAuthStore.getState().accessToken;
  if (token) useSocketStore.getState().connect(token);
}

export function disconnectSocket() {
  useSocketStore.getState().disconnect();
}
