import { NextRequest, NextResponse } from "next/server";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "@/lib/auth-cookies";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname === "/admin/login") {
    return NextResponse.next();
  }

  const hasAccess = Boolean(req.cookies.get(ACCESS_COOKIE)?.value);
  const hasRefresh = Boolean(req.cookies.get(REFRESH_COOKIE)?.value);

  if (!hasAccess && !hasRefresh) {
    const loginUrl = new URL("/admin/login", req.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
