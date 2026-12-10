import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE_NAME, verifySessionToken } from "@/lib/jwt";

function getPublicOrigin(request: NextRequest): string {
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const cfVisitor = request.headers.get("cf-visitor") ?? "";
  const isCfHttps = cfVisitor.includes('"https"');

  const resolvedProto =
    forwardedProto === "http" || forwardedProto === "https"
      ? forwardedProto
      : isCfHttps
        ? "https"
        : null;

  if (forwardedHost) {
    return `${resolvedProto ?? "https"}://${forwardedHost}`;
  }

  const host = request.headers.get("host")?.trim();
  if (host) {
    const fallbackProto =
      host.endsWith(".trycloudflare.com")
        ? "https"
        : request.nextUrl.protocol.replace(":", "") || "http";
    return `${resolvedProto ?? fallbackProto}://${host}`;
  }

  return request.nextUrl.origin;
}

function buildSafeRedirectUrl(
  request: NextRequest,
  targetPath: string,
  includeCallbackUrl = false
): URL {
  const origin = getPublicOrigin(request);
  const redirectUrl = new URL(targetPath, origin);

  if (includeCallbackUrl) {
    const relativeCallback = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    if (relativeCallback.startsWith("/") && !relativeCallback.startsWith("//")) {
      redirectUrl.searchParams.set("callbackUrl", relativeCallback);
    }
  }

  return redirectUrl;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  // Protect /api/admin/* (ADMIN only, JSON responses)
  if (pathname.startsWith("/api/admin")) {
    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized: Autentikasi diperlukan" },
        { status: 401 }
      );
    }
    if (session.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: Akses khusus administrator" },
        { status: 403 }
      );
    }
    return NextResponse.next();
  }

  // Protect /admin/* (ADMIN only, proxy-safe redirects)
  if (pathname.startsWith("/admin")) {
    if (!session) {
      return NextResponse.redirect(
        buildSafeRedirectUrl(request, "/login", true)
      );
    }
    if (session.role !== "ADMIN") {
      return NextResponse.redirect(buildSafeRedirectUrl(request, "/dashboard"));
    }
    return NextResponse.next();
  }

  // Protect /dashboard/* (STUDENT only; ADMIN redirects to /admin)
  if (pathname.startsWith("/dashboard")) {
    if (!session) {
      return NextResponse.redirect(
        buildSafeRedirectUrl(request, "/login", true)
      );
    }
    if (session.role === "ADMIN") {
      return NextResponse.redirect(buildSafeRedirectUrl(request, "/admin"));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*", "/dashboard/:path*"],
};
