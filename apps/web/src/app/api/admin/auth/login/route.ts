import { NextRequest, NextResponse } from "next/server";
import { getApiBaseUrl, setAuthCookies } from "@/lib/auth-cookies";

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid request." },
      { status: 400 }
    );
  }

  const apiBase = getApiBaseUrl();

  let loginRes: Response;
  try {
    loginRes = await fetch(`${apiBase}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return NextResponse.json(
      { message: "Unable to reach the API server." },
      { status: 502 }
    );
  }

  if (!loginRes.ok) {
    const errBody = await loginRes.json().catch(() => ({}));
    return NextResponse.json(
      {
        message:
          (errBody as { message?: string }).message || "Invalid credentials.",
      },
      { status: loginRes.status }
    );
  }

  const tokens = (await loginRes.json()) as {
    access_token: string;
    refresh_token: string;
  };

  let meRes: Response;
  try {
    meRes = await fetch(`${apiBase}/users/me`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return NextResponse.json(
      { message: "Unable to verify user profile." },
      { status: 502 }
    );
  }

  if (!meRes.ok) {
    return NextResponse.json(
      { message: "Unable to verify administrator role." },
      { status: meRes.status }
    );
  }

  const me = (await meRes.json()) as { role?: string };
  if (me.role !== "ADMIN") {
    return NextResponse.json(
      {
        message:
          "Access denied: this back-office is restricted to administrators.",
      },
      { status: 403 }
    );
  }

  const response = NextResponse.json(me);
  setAuthCookies(response, tokens);
  return response;
}
