import { create } from 'zustand';

type NotifState = {
  unreadHonks: number;
  pendingFriendRequests: number;
  friendStatuses: Record<string, string>;
  lastSessionEvent: unknown;
  incHonks: () => void;
  incFriendRequests: () => void;
  clearHonks: () => void;
  clearFriendRequests: () => void;
  setFriendStatus: (userId: string, status: string) => void;
  setSessionEvent: (payload: unknown) => void;
  reset: () => void;
};

export const useNotifStore = create<NotifState>((set) => ({
  unreadHonks: 0,
  pendingFriendRequests: 0,
  friendStatuses: {},
  lastSessionEvent: null,
  incHonks: () => set((s) => ({ unreadHonks: s.unreadHonks + 1 })),
  incFriendRequests: () => set((s) => ({ pendingFriendRequests: s.pendingFriendRequests + 1 })),
  clearHonks: () => set({ unreadHonks: 0 }),
  clearFriendRequests: () => set({ pendingFriendRequests: 0 }),
  setFriendStatus: (userId, status) =>
    set((s) => ({ friendStatuses: { ...s.friendStatuses, [userId]: status } })),
  setSessionEvent: (payload) => set({ lastSessionEvent: payload }),
  reset: () => set({ unreadHonks: 0, pendingFriendRequests: 0, friendStatuses: {}, lastSessionEvent: null }),
}));
