import { apiClient } from "@/lib/api-client";
import type {
  AdminGame,
  AdminHonk,
  AdminPlatform,
  AdminSession,
  AdminStats,
  AdminUser,
  CreateGamePayload,
  CreatePlatformPayload,
  GameLookupSuggestion,
} from "@/types/admin";

export const adminService = {
  async login(username: string, password: string): Promise<AdminUser> {
    return apiClient<AdminUser>("/api/admin/auth/login", {
      method: "POST",
      body: { username: username.trim(), password },
    });
  },

  getMe(): Promise<AdminUser> {
    return apiClient<AdminUser>("/users/me");
  },

  async logout(): Promise<void> {
    await apiClient<void>("/api/admin/auth/logout", { method: "POST" });
  },

  getStats(): Promise<AdminStats> {
    return apiClient<AdminStats>("/admin/stats");
  },

  listUsers(q?: string): Promise<AdminUser[]> {
    const query = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
    return apiClient<AdminUser[]>(`/admin/users${query}`);
  },

  updateUser(
    id: string,
    patch: Partial<
      Pick<
        AdminUser,
        "username" | "firstName" | "lastName" | "status" | "role" | "isActive"
      >
    >
  ): Promise<AdminUser> {
    return apiClient<AdminUser>(`/admin/users/${id}`, {
      method: "PATCH",
      body: patch,
    });
  },

  deleteUser(id: string): Promise<void> {
    return apiClient<void>(`/admin/users/${id}`, { method: "DELETE" });
  },

  listGames(): Promise<AdminGame[]> {
    return apiClient<AdminGame[]>("/admin/games");
  },

  lookupGames(q: string): Promise<GameLookupSuggestion[]> {
    return apiClient<GameLookupSuggestion[]>(
      `/admin/games/lookup?q=${encodeURIComponent(q.trim())}`
    );
  },

  createGame(payload: CreateGamePayload): Promise<AdminGame> {
    return apiClient<AdminGame>("/admin/games", {
      method: "POST",
      body: payload,
    });
  },

  updateGame(
    igdbId: number,
    patch: Partial<Omit<AdminGame, "igdbId" | "updatedAt">>
  ): Promise<AdminGame> {
    return apiClient<AdminGame>(`/admin/games/${igdbId}`, {
      method: "PATCH",
      body: patch,
    });
  },

  deleteGame(igdbId: number): Promise<void> {
    return apiClient<void>(`/admin/games/${igdbId}`, { method: "DELETE" });
  },

  listPlatforms(): Promise<AdminPlatform[]> {
    return apiClient<AdminPlatform[]>("/admin/platforms");
  },

  createPlatform(payload: CreatePlatformPayload): Promise<AdminPlatform> {
    return apiClient<AdminPlatform>("/admin/platforms", {
      method: "POST",
      body: payload,
    });
  },

  updatePlatform(
    id: string,
    patch: Partial<CreatePlatformPayload>
  ): Promise<AdminPlatform> {
    return apiClient<AdminPlatform>(`/admin/platforms/${id}`, {
      method: "PATCH",
      body: patch,
    });
  },

  deletePlatform(id: string): Promise<void> {
    return apiClient<void>(`/admin/platforms/${id}`, { method: "DELETE" });
  },

  listSessions(): Promise<AdminSession[]> {
    return apiClient<AdminSession[]>("/admin/sessions");
  },

  disbandSession(id: string): Promise<void> {
    return apiClient<void>(`/admin/sessions/${id}/disband`, {
      method: "DELETE",
    });
  },

  listHonks(): Promise<AdminHonk[]> {
    return apiClient<AdminHonk[]>("/admin/honks");
  },

  cancelHonk(id: string): Promise<void> {
    return apiClient<void>(`/admin/honks/${id}`, { method: "DELETE" });
  },
};
