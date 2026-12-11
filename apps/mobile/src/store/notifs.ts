import { create } from 'zustand';

type NotifState = {
  unreadHonks: number;
  pendingFriendRequests: number;
  unreadMessages: Record<string, number>;
  friendStatuses: Record<string, string>;
  lastSessionEvent: unknown;
  honkResponseAt: number;
  friendsReloadKey: number;
  incHonks: () => void;
  incFriendRequests: () => void;
  clearHonks: () => void;
  clearFriendRequests: () => void;
  incMessages: (fromUserId: string) => void;
  clearMessages: (fromUserId: string) => void;
  setFriendStatus: (userId: string, status: string) => void;
  setSessionEvent: (payload: unknown) => void;
  onHonkResponse: () => void;
  incFriendsReload: () => void;
  reset: () => void;
};

export const useNotifStore = create<NotifState>((set) => ({
  unreadHonks: 0,
  pendingFriendRequests: 0,
  unreadMessages: {},
  friendStatuses: {},
  lastSessionEvent: null,
  honkResponseAt: 0,
  friendsReloadKey: 0,
  incHonks: () => set((s) => ({ unreadHonks: s.unreadHonks + 1 })),
  incFriendRequests: () => set((s) => ({ pendingFriendRequests: s.pendingFriendRequests + 1 })),
  clearHonks: () => set({ unreadHonks: 0 }),
  clearFriendRequests: () => set({ pendingFriendRequests: 0 }),
  incMessages: (fromUserId) =>
    set((s) => ({
      unreadMessages: { ...s.unreadMessages, [fromUserId]: (s.unreadMessages[fromUserId] ?? 0) + 1 },
    })),
  clearMessages: (fromUserId) =>
    set((s) => {
      const next = { ...s.unreadMessages };
      delete next[fromUserId];
      return { unreadMessages: next };
    }),
  setFriendStatus: (userId, status) =>
    set((s) => ({ friendStatuses: { ...s.friendStatuses, [userId]: status } })),
  setSessionEvent: (payload) => set({ lastSessionEvent: payload }),
  onHonkResponse: () => set({ honkResponseAt: Date.now() }),
  incFriendsReload: () => set((s) => ({ friendsReloadKey: s.friendsReloadKey + 1 })),
  reset: () => set({ unreadHonks: 0, pendingFriendRequests: 0, unreadMessages: {}, friendStatuses: {}, lastSessionEvent: null, honkResponseAt: 0, friendsReloadKey: 0 }),
}));
