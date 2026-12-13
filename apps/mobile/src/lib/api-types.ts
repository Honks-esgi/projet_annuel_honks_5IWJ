export type ApiGameDto = {
  igdbId: number;
  name: string;
  coverUrl: string | null;
  platforms: string[];
  isFavorite: boolean;
};

export type ApiFriendDto = {
  friendshipId: string;
  userId: string;
  username: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  status: string;
};

export type ApiHonkDto = {
  id: string;
  creatorId: string;
  gameId: number;
  gameName?: string;
  message: string | null;
  status: string;
  expiresAt: string;
  createdAt: string;
  recipients: { id: string; userId: string; response: string }[];
};

export type ApiSessionDto = {
  id: string;
  honkId: string;
  gameId: number;
  gameName: string;
  gameCoverUrl: string | null;
  creatorId: string;
  status: string;
  startedAt: string | null;
  participants: { userId: string; role: string; avatarUrl: string | null; username: string }[];
};

export type ApiFriendRequestDto = {
  id: string;
  requesterId: string;
  status: string;
  requester: {
    id: string;
    username: string;
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
    status: string;
  };
};

export type ApiFlockMemberDto = {
  userId: string;
  name: string;
  avatarUrl: string | null;
};

export type ApiFlockDto = {
  id: string;
  name: string;
  ownerId: string;
  members: ApiFlockMemberDto[];
  createdAt: string;
};

export type ApiReactionDto = { emoji: string; count: number; mine: boolean };

export type ApiMessageDto = {
  id: string;
  senderId: string;
  recipientId: string;
  content: string;
  createdAt: string;
  readAt: string | null;
  reactions: ApiReactionDto[];
};

export type SessionMessageDto = {
  id: string;
  sessionId: string;
  senderId: string;
  senderUsername: string;
  senderAvatarUrl: string | null;
  content: string;
  createdAt: string;
};

export type ApiConversationDto = {
  userId: string;
  username: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
};

export type ApiPublicUserDto = {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  status: string;
};
