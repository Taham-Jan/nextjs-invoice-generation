import { NextResponse, type NextRequest } from "next/server";
import { verifyAccessToken } from "@/lib/auth/jwt";
import { ACCESS_COOKIE, CSRF_COOKIE, createCsrfToken, parseCookies } from "@/lib/auth/cookies";

const PUBLIC_PATHS = ["/login"];
const TENANT_PREFIXES = [
  "/invoices",
  "/customers",
  "/products",
  "/users",
  "/audit",
  "/settings",
];
const STATIC_PREFIXES = ["/_next", "/favicon.ico", "/robots.txt", "/sitemap.xml"];

function isTenantPath(pathname: string): boolean {
  return TENANT_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function isStatic(pathname: string): boolean {
  return (
    STATIC_PREFIXES.some((prefix) => pathname.startsWith(prefix)) ||
    /\.[a-zA-Z0-9]+$/.test(pathname)
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV === "development";

  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data: https:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "frame-src 'self'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });

  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(), usb=()"
  );
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  response.headers.set("Cross-Origin-Resource-Policy", "same-origin");
  if (!isDev) {
    response.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  }

  // Ensure a signed CSRF token cookie is available to the client.
  const cookies = parseCookies(request);
  if (!cookies[CSRF_COOKIE]) {
    response.cookies.set({
      name: CSRF_COOKIE,
      value: createCsrfToken(),
      httpOnly: false,
      secure: !isDev,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
  }

  // API routes enforce their own authentication and CSRF checks.
  if (pathname.startsWith("/api/") || isStatic(pathname)) {
    return response;
  }

  const accessToken = cookies[ACCESS_COOKIE] ?? null;
  const refreshToken = cookies["is_rt"] ?? null;
  const claims = accessToken ? await verifyAccessToken(accessToken) : null;

  const isPublic = PUBLIC_PATHS.includes(pathname) || pathname.startsWith("/i/");

  if (claims && pathname === "/login") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (!isPublic) {
    // Optimistic check only. Real authorization happens in the server data layer.
    if (!claims && !refreshToken) {
      const login = new URL("/login", request.url);
      login.searchParams.set("next", pathname);
      return NextResponse.redirect(login);
    }
    if (claims && pathname.startsWith("/admin") && claims.role !== "super_admin") {
      return NextResponse.redirect(new URL("/", request.url));
    }
    // A platform-only admin has no workspace, so tenant pages cannot load data.
    if (claims && !claims.tid && isTenantPath(pathname)) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
  }

  response.headers.set("x-user-id", claims?.sub ?? "");
  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except Next internals and common static files.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|woff|woff2|ttf)$).*)",
  ],
};
