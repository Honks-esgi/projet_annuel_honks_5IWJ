const RAW_API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"
).replace(/\/$/, "");

const API_BASE_URL = `${RAW_API_URL}/api/v1`;

export class ApiClientError extends Error {
  statusCode?: number;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = "ApiClientError";
    this.statusCode = statusCode;
  }
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  token?: string | null;
  skipRefresh?: boolean;
}

async function tryRefreshToken(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  const refreshToken = window.localStorage.getItem("honks_refresh_token");
  if (!refreshToken) return null;

  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      access_token: string;
      refresh_token: string;
    };
    window.localStorage.setItem("honks_access_token", data.access_token);
    window.localStorage.setItem("honks_refresh_token", data.refresh_token);
    return data.access_token;
  } catch {
    return null;
  }
}

export async function apiClient<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { body, token, headers, skipRefresh = false, ...rest } = options;

  const authToken =
    token ??
    (typeof window !== "undefined"
      ? window.localStorage.getItem("honks_access_token")
      : null);

  if (
    typeof window !== "undefined" &&
    !authToken &&
    !endpoint.startsWith("/auth/login") &&
    !endpoint.startsWith("/auth/refresh")
  ) {
    if (window.location.pathname !== "/admin/login") {
      window.location.replace("/admin/login");
    }
    throw new ApiClientError("Authentification requise.", 401);
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (
    response.status === 401 &&
    !skipRefresh &&
    !endpoint.startsWith("/auth/login") &&
    !endpoint.startsWith("/auth/refresh")
  ) {
    const newToken = await tryRefreshToken();
    if (newToken) {
      return apiClient<T>(endpoint, {
        ...options,
        token: newToken,
        skipRefresh: true,
      });
    }
  }

  if (!response.ok) {
    if (
      (response.status === 401 || response.status === 403) &&
      typeof window !== "undefined" &&
      !endpoint.startsWith("/auth/login")
    ) {
      window.localStorage.removeItem("honks_access_token");
      window.localStorage.removeItem("honks_refresh_token");
      if (window.location.pathname !== "/admin/login") {
        window.location.replace("/admin/login");
      }
    }

    let message = "Erreur serveur lors de la requête.";
    try {
      const parsed = (await response.json()) as {
        message?: string | string[];
      };
      if (Array.isArray(parsed.message)) {
        message = parsed.message[0] ?? message;
      } else if (parsed.message) {
        message = parsed.message;
      }
    } catch {
      // ignore non-json error body
    }

    throw new ApiClientError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
