export type UserRole = "ADMIN" | "USER";
export type UserStatus = "ONLINE" | "AWAY" | "OFFLINE";

export interface AdminUser {
  id: string;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  status: UserStatus;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AdminGame {
  igdbId: number;
  name: string;
  slug: string;
  coverUrl: string | null;
  genres: string[];
  platforms: string[];
  onlineMax: number;
  offlineMax: number;
  active: boolean;
  updatedAt: string;
}

export interface AdminPlatform {
  id: string;
  key: string;
  label: string;
  active: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminSession {
  id: string;
  honkId: string;
  creatorId: string;
  creatorUsername: string;
  gameName: string;
  gameCoverUrl: string | null;
  status: "ACTIVE" | "ENDED";
  startedAt: string | null;
  endedAt: string | null;
  participants: Array<{
    userId: string;
    username: string;
    role: "HOST" | "MEMBER";
    joinedAt: string;
  }>;
}

export interface AdminHonk {
  id: string;
  creatorId: string;
  creatorUsername: string;
  gameId: number;
  gameName: string;
  message: string | null;
  status: "ACTIVE" | "EXPIRED" | "CANCELLED";
  expiresAt: string;
  createdAt: string;
  recipients: Array<{
    id: string;
    userId: string;
    username: string;
    response: "PENDING" | "ACCEPTED" | "DECLINED";
  }>;
}

export interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  onlineUsers: number;
  totalGames: number;
  activeGames: number;
  totalPlatforms: number;
  activePlatforms: number;
  activeSessions: number;
  activeHonks: number;
}

export interface CreateGamePayload {
  igdbId: number;
  name: string;
  slug: string;
  coverUrl?: string | null;
  genres: string[];
  platforms: string[];
  onlineMax: number;
  offlineMax: number;
  active?: boolean;
}

export interface CreatePlatformPayload {
  key: string;
  label: string;
  active?: boolean;
  sortOrder?: number;
}

export interface GameLookupSuggestion {
  igdbId: number;
  name: string;
  slug: string;
  coverUrl: string | null;
  genres: string[];
  platforms: string[];
  onlineMax: number;
  offlineMax: number;
  source: "igdb" | "steam+wikidata" | "steam" | "wikidata";
}
