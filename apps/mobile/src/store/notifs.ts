import { create } from 'zustand';
import type { ApiMessageDto, SessionMessageDto } from '../lib/api-types';

// screens reload when a version changes
type NotifState = {
  unreadHonks: number;
  pendingFriendRequests: number;
  unreadMessages: Record<string, number>;
  unreadSessionMessages: Record<string, number>;
  honksVersion: number;
  friendsVersion: number;
  sessionsVersion: number;
  messagesVersion: number;
  reactionUpdatedMsg: ApiMessageDto | null;
  latestSessionMessage: SessionMessageDto | null;
  honkReceived: () => void;
  honkCancelled: () => void;
  honkResponded: () => void;
  friendRequestReceived: () => void;
  friendsChanged: () => void;
  sessionsChanged: () => void;
  reloadAll: () => void;
  clearHonks: () => void;
  clearFriendRequests: () => void;
  incMessages: (senderId: string) => void;
  clearMessages: (senderId: string) => void;
  setReactionUpdate: (msg: ApiMessageDto) => void;
  addSessionMessage: (msg: SessionMessageDto) => void;
  incSessionMessages: (sessionId: string) => void;
  clearSessionMessages: (sessionId: string) => void;
  reset: () => void;
};

const INITIAL = {
  unreadHonks: 0,
  pendingFriendRequests: 0,
  unreadMessages: {} as Record<string, number>,
  unreadSessionMessages: {} as Record<string, number>,
  honksVersion: 0,
  friendsVersion: 0,
  sessionsVersion: 0,
  messagesVersion: 0,
  reactionUpdatedMsg: null as ApiMessageDto | null,
  latestSessionMessage: null as SessionMessageDto | null,
};

export const useNotifStore = create<NotifState>((set) => ({
  ...INITIAL,
  honkReceived: () =>
    set((s) => ({ unreadHonks: s.unreadHonks + 1, honksVersion: s.honksVersion + 1 })),
  honkCancelled: () =>
    set((s) => ({ unreadHonks: Math.max(0, s.unreadHonks - 1), honksVersion: s.honksVersion + 1 })),
  honkResponded: () =>
    set((s) => ({ honksVersion: s.honksVersion + 1 })),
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
      messagesVersion: s.messagesVersion + 1,
    })),
  clearHonks: () => set({ unreadHonks: 0 }),
  clearFriendRequests: () => set({ pendingFriendRequests: 0 }),
  incMessages: (senderId: string) =>
    set((s) => ({
      unreadMessages: { ...s.unreadMessages, [senderId]: (s.unreadMessages[senderId] ?? 0) + 1 },
      messagesVersion: s.messagesVersion + 1,
    })),
  clearMessages: (senderId: string) =>
    set((s) => {
      const next = { ...s.unreadMessages };
      delete next[senderId];
      return { unreadMessages: next };
    }),
  setReactionUpdate: (msg: ApiMessageDto) => set({ reactionUpdatedMsg: msg }),
  addSessionMessage: (msg: SessionMessageDto) => set({ latestSessionMessage: msg }),
  incSessionMessages: (sessionId: string) =>
    set((s) => ({
      unreadSessionMessages: {
        ...s.unreadSessionMessages,
        [sessionId]: (s.unreadSessionMessages[sessionId] ?? 0) + 1,
      },
    })),
  clearSessionMessages: (sessionId: string) =>
    set((s) => {
      const next = { ...s.unreadSessionMessages };
      delete next[sessionId];
      return { unreadSessionMessages: next };
    }),
  reset: () => set(INITIAL),
}));
