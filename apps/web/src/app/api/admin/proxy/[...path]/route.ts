import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  clearAuthCookies,
  getApiBaseUrl,
  setAuthCookies,
} from "@/lib/auth-cookies";

function isAllowedAdminPath(path: string): boolean {
  return path === "users/me" || path.startsWith("admin/");
}

async function refreshTokens(
  apiBase: string,
  refreshToken: string
): Promise<{ access_token: string; refresh_token: string } | null> {
  try {
    const res = await fetch(`${apiBase}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    return (await res.json()) as {
      access_token: string;
      refresh_token: string;
    };
  } catch {
    return null;
  }
}

async function handleProxy(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const targetPath = path.join("/");
  if (!isAllowedAdminPath(targetPath)) {
    return NextResponse.json({ message: "Forbidden route." }, { status: 403 });
  }

  let accessToken = req.cookies.get(ACCESS_COOKIE)?.value;
  const refreshToken = req.cookies.get(REFRESH_COOKIE)?.value;

  if (!accessToken && !refreshToken) {
    return NextResponse.json(
      { message: "Authentication required." },
      { status: 401 }
    );
  }

  const apiBase = getApiBaseUrl();
  const search = req.nextUrl.search;
  const url = `${apiBase}/${targetPath}${search}`;
  const hasBody = !["GET", "HEAD"].includes(req.method);
  const rawBody = hasBody ? await req.text() : undefined;

  const forward = (token: string) =>
    fetch(url, {
      method: req.method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: rawBody,
      signal: AbortSignal.timeout(10000),
    });

  let refreshed: { access_token: string; refresh_token: string } | null = null;
  if (!accessToken && refreshToken) {
    refreshed = await refreshTokens(apiBase, refreshToken);
    if (!refreshed) {
      const res = NextResponse.json(
        { message: "Session expired." },
        { status: 401 }
      );
      clearAuthCookies(res);
      return res;
    }
    accessToken = refreshed.access_token;
  }

  let upstream = await forward(accessToken!);
  if (upstream.status === 401 && refreshToken && !refreshed) {
    refreshed = await refreshTokens(apiBase, refreshToken);
    if (refreshed) {
      upstream = await forward(refreshed.access_token);
    }
  }

  if (upstream.status === 204) {
    const res = new NextResponse(null, { status: 204 });
    if (refreshed) setAuthCookies(res, refreshed);
    return res;
  }

  const data = await upstream.json().catch(() => ({}));
  const res = NextResponse.json(data, { status: upstream.status });

  if (upstream.status === 401 || upstream.status === 403) {
    clearAuthCookies(res);
  } else if (refreshed) {
    setAuthCookies(res, refreshed);
  }

  return res;
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PATCH = handleProxy;
export const PUT = handleProxy;
export const DELETE = handleProxy;
