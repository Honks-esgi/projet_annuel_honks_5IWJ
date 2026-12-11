import { create } from 'zustand';

// screens reload when a version changes
type NotifState = {
  unreadHonks: number;
  pendingFriendRequests: number;
  honksVersion: number;
  friendsVersion: number;
  sessionsVersion: number;
  honkReceived: () => void;
  honkCancelled: () => void;
  friendRequestReceived: () => void;
  friendsChanged: () => void;
  sessionsChanged: () => void;
  reloadAll: () => void;
  clearHonks: () => void;
  clearFriendRequests: () => void;
  reset: () => void;
};

const INITIAL = {
  unreadHonks: 0,
  pendingFriendRequests: 0,
  honksVersion: 0,
  friendsVersion: 0,
  sessionsVersion: 0,
};

export const useNotifStore = create<NotifState>((set) => ({
  ...INITIAL,
  honkReceived: () =>
    set((s) => ({ unreadHonks: s.unreadHonks + 1, honksVersion: s.honksVersion + 1 })),
  honkCancelled: () =>
    set((s) => ({ unreadHonks: Math.max(0, s.unreadHonks - 1), honksVersion: s.honksVersion + 1 })),
  friendRequestReceived: () =>
    set((s) => ({
      pendingFriendRequests: s.pendingFriendRequests + 1,
      friendsVersion: s.friendsVersion + 1,
    })),
  friendsChanged: () => set((s) => ({ friendsVersion: s.friendsVersion + 1 })),
  sessionsChanged: () => set((s) => ({ sessionsVersion: s.sessionsVersion + 1 })),
  reloadAll: () =>
    set((s) => ({
      honksVersion: s.honksVersion + 1,
      friendsVersion: s.friendsVersion + 1,
      sessionsVersion: s.sessionsVersion + 1,
    })),
  clearHonks: () => set({ unreadHonks: 0 }),
  clearFriendRequests: () => set({ pendingFriendRequests: 0 }),
  reset: () => set(INITIAL),
}));
