class ApiClientError extends Error {
  statusCode?: number;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = "ApiClientError";
    this.statusCode = statusCode;
  }
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
}

export async function apiClient<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { body, headers, ...rest } = options;

  const targetUrl = endpoint.startsWith("/api/")
    ? endpoint
    : `/api/admin/proxy${endpoint}`;

  const response = await fetch(targetUrl, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    if (
      (response.status === 401 || response.status === 403) &&
      typeof window !== "undefined" &&
      !endpoint.startsWith("/api/admin/auth/login") &&
      window.location.pathname !== "/admin/login"
    ) {
      window.location.replace("/admin/login");
    }

    let message = "Server error while processing the request.";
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
