import type { NextRequest, NextResponse } from "next/server";
import type { IUser } from "@/lib/db/models/user";
import {
  ACCESS_COOKIE,
  CSRF_COOKIE,
  REFRESH_COOKIE,
  createCsrfToken,
  setAuthCookies,
  setCsrfCookie,
} from "./cookies";
import { createSession } from "./session-service";
import { signAccessToken } from "./jwt";
import { getEnv } from "@/lib/env";
import { clientIp } from "@/lib/redis/rate-limit";

export interface EstablishedSession {
  sessionId: string;
  accessToken: string;
  refreshToken: string;
}

/**
 * Create a server-side session and a matching access token. The caller is
 * responsible for setting the returned tokens as cookies on the response.
 */
export async function establishSession(
  user: Pick<IUser, "_id" | "tenantId" | "role" | "tokenVersion">,
  request: NextRequest
): Promise<EstablishedSession> {
  const meta = {
    userAgent: request.headers.get("user-agent") ?? undefined,
    ip: clientIp(request),
  };

  const { session, refreshToken } = await createSession({
    userId: String(user._id),
    tenantId: user.tenantId ? String(user.tenantId) : null,
    ...meta,
  });

  const accessToken = await signAccessToken({
    userId: String(user._id),
    sessionId: String(session._id),
    tenantId: user.tenantId ? String(user.tenantId) : null,
    role: user.role,
    tokenVersion: user.tokenVersion,
  });

  return { sessionId: String(session._id), accessToken, refreshToken };
}

export function applySessionCookies(
  response: NextResponse,
  tokens: { accessToken: string; refreshToken: string }
): void {
  const env = getEnv();
  setAuthCookies(response, {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    accessMaxAge: env.ACCESS_TOKEN_TTL_SECONDS,
    refreshMaxAge: env.SESSION_ABSOLUTE_TTL_SECONDS,
  });
  setCsrfCookie(response, createCsrfToken());
}

export function clearSessionCookies(response: NextResponse): void {
  response.cookies.set({ name: ACCESS_COOKIE, value: "", httpOnly: true, maxAge: 0, path: "/" });
  response.cookies.set({ name: REFRESH_COOKIE, value: "", httpOnly: true, maxAge: 0, path: "/" });
  response.cookies.set({ name: CSRF_COOKIE, value: "", httpOnly: false, maxAge: 0, path: "/" });
}
