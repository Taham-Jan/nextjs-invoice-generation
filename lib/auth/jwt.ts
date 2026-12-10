import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { getEnv } from "@/lib/env";
import type { Role } from "@/lib/config/permissions";

const ISSUER = "invoice-saas";
const AUDIENCE = "invoice-saas-web";

export interface AccessTokenClaims extends JWTPayload {
  sub: string;
  sid: string;
  tid: string | null;
  role: Role;
  ver: number;
  typ: "access";
}

function secretKey(): Uint8Array {
  return new TextEncoder().encode(getEnv().AUTH_SECRET);
}

export async function signAccessToken(claims: {
  userId: string;
  sessionId: string;
  tenantId: string | null;
  role: Role;
  tokenVersion: number;
  ttlSeconds?: number;
}): Promise<string> {
  const ttl = claims.ttlSeconds ?? getEnv().ACCESS_TOKEN_TTL_SECONDS;
  return new SignJWT({
    sub: claims.userId,
    sid: claims.sessionId,
    tid: claims.tenantId,
    role: claims.role,
    ver: claims.tokenVersion,
    typ: "access",
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setJti(crypto.randomUUID())
    .setExpirationTime(`${ttl}s`)
    .sign(secretKey());
}

export async function verifyAccessToken(token: string): Promise<AccessTokenClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      issuer: ISSUER,
      audience: AUDIENCE,
      algorithms: ["HS256"],
    });
    if (
      payload.typ !== "access" ||
      typeof payload.sub !== "string" ||
      typeof payload.sid !== "string" ||
      typeof payload.role !== "string" ||
      typeof payload.ver !== "number"
    ) {
      return null;
    }
    return payload as AccessTokenClaims;
  } catch {
    return null;
  }
}
