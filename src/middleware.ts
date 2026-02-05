import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const publicPaths = ["/login", "/register", "/"];
const authPaths = ["/login", "/register"];

export function middleware(request: NextRequest) {
  const token = request.cookies.get("flawlessme_token")?.value;
  const { pathname } = request.nextUrl;
  const isPublic = publicPaths.some((p) => p === pathname || pathname.startsWith("/api/auth/login") || pathname.startsWith("/api/auth/register"));
  const isAuthPage = authPaths.some((p) => pathname === p);

  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }
  if (!token && !isPublic) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (token && isAuthPage && pathname !== "/") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
