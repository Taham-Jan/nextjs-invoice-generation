import { createHmac } from "crypto";
import type { NextRequest, NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { randomToken, safeEqual } from "./crypto";

export const ACCESS_COOKIE = "is_at";
export const REFRESH_COOKIE = "is_rt";
export const CSRF_COOKIE = "is_csrf";
export const CSRF_HEADER = "x-csrf-token";

export interface AuthCookiePayload {
  accessToken: string;
  refreshToken: string;
  accessMaxAge: number;
  refreshMaxAge: number;
}

function isSecure(): boolean {
  const env = getEnv();
  // Production always uses Secure cookies. In development it can be forced on
  // explicitly for HTTPS tunnels, otherwise it defaults off.
  if (env.NODE_ENV === "production") return true;
  return env.COOKIE_SECURE === true;
}

const baseCookie = {
  httpOnly: true,
  secure: isSecure(),
  sameSite: "lax" as const,
  path: "/",
};

export function setAuthCookies(response: NextResponse, payload: AuthCookiePayload): void {
  response.cookies.set({
    name: ACCESS_COOKIE,
    value: payload.accessToken,
    ...baseCookie,
    maxAge: payload.accessMaxAge,
  });
  response.cookies.set({
    name: REFRESH_COOKIE,
    value: payload.refreshToken,
    ...baseCookie,
    maxAge: payload.refreshMaxAge,
  });
}

export function clearAuthCookies(response: NextResponse): void {
  response.cookies.set({ name: ACCESS_COOKIE, value: "", ...baseCookie, maxAge: 0 });
  response.cookies.set({ name: REFRESH_COOKIE, value: "", ...baseCookie, maxAge: 0 });
}

export function setCsrfCookie(response: NextResponse, token: string): void {
  response.cookies.set({
    name: CSRF_COOKIE,
    value: token,
    httpOnly: false,
    secure: isSecure(),
    sameSite: "lax",
    path: "/",
    maxAge: getEnv().REFRESH_TOKEN_TTL_SECONDS,
  });
}

export function clearCsrfCookie(response: NextResponse): void {
  response.cookies.set({
    name: CSRF_COOKIE,
    value: "",
    httpOnly: false,
    secure: isSecure(),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export function parseCookies(request: Request): Record<string, string> {
  const header = request.headers.get("cookie");
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(value);
      } catch {
        result[key] = value;
      }
    }
  }
  return result;
}

export function getAccessToken(request: NextRequest): string | null {
  return parseCookies(request)[ACCESS_COOKIE] ?? null;
}

export function getRefreshToken(request: NextRequest): string | null {
  return parseCookies(request)[REFRESH_COOKIE] ?? null;
}

/* -------------------------------- CSRF ---------------------------------- */

function csrfSecret(): string {
  return `${getEnv().AUTH_SECRET}:csrf`;
}

export function createCsrfToken(): string {
  const value = randomToken(24);
  const signature = createHmac("sha256", csrfSecret()).update(value).digest("base64url");
  return `${value}.${signature}`;
}

export function isValidCsrfToken(token: string | undefined | null): boolean {
  if (!token) return false;
  const [value, signature] = token.split(".");
  if (!value || !signature) return false;
  const expected = createHmac("sha256", csrfSecret()).update(value).digest("base64url");
  return safeEqual(signature, expected);
}

/**
 * Signed double-submit CSRF protection plus Origin/Sec-Fetch-Site checks.
 * Applies to unsafe HTTP methods only.
 */
export function verifyCsrf(request: NextRequest): boolean {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;

  const origin = request.headers.get("origin");
  const appUrl = getEnv().NEXT_PUBLIC_APP_URL;
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      const requestHost = request.headers.get("host") ?? "";
      const appHost = new URL(appUrl).host;
      if (originHost !== requestHost && originHost !== appHost) return false;
    } catch {
      return false;
    }
  }

  const site = request.headers.get("sec-fetch-site");
  if (site && !["same-origin", "same-site", "none"].includes(site)) {
    return false;
  }

  const cookieToken = parseCookies(request)[CSRF_COOKIE];
  const headerToken = request.headers.get(CSRF_HEADER) ?? undefined;
  if (!isValidCsrfToken(cookieToken)) return false;
  if (!headerToken || !safeEqual(headerToken, cookieToken ?? "")) return false;
  return true;
}

export function ensureCsrfCookie(response: NextResponse): string {
  const token = createCsrfToken();
  setCsrfCookie(response, token);
  return token;
}
