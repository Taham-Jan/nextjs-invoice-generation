import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { getAccessToken } from "./cookies";
import { verifyAccessToken } from "./jwt";
import { resolvePrincipal, type Principal } from "./session-service";
import type { Permission } from "@/lib/config/permissions";
import { roleHasPermission } from "@/lib/config/permissions";
import {
  ForbiddenError,
  UnauthorizedError,
} from "@/lib/errors/api-errors";

async function principalFromToken(token: string | null): Promise<Principal | null> {
  if (!token) return null;
  const claims = await verifyAccessToken(token);
  if (!claims) return null;

  const principal = await resolvePrincipal(claims.sid);
  if (!principal) return null;

  // Ensure the token was issued for the same subject/role/tenant/version.
  if (
    principal.userId !== claims.sub ||
    principal.role !== claims.role ||
    principal.tokenVersion !== claims.ver ||
    (principal.tenantId ?? null) !== (claims.tid ?? null)
  ) {
    return null;
  }

  return principal;
}

export async function getPrincipal(request: NextRequest): Promise<Principal | null> {
  return principalFromToken(getAccessToken(request));
}

export async function getPrincipalFromCookies(): Promise<Principal | null> {
  const store = await cookies();
  return principalFromToken(store.get("is_at")?.value ?? null);
}

export async function requirePrincipal(request: NextRequest): Promise<Principal> {
  const principal = await getPrincipal(request);
  if (!principal) throw new UnauthorizedError();
  return principal;
}

export function assertPermission(principal: Principal, permission: Permission): void {
  if (!roleHasPermission(principal.role, permission)) {
    throw new ForbiddenError();
  }
}

export function requireTenantId(principal: Principal): string {
  if (!principal.tenantId) {
    throw new ForbiddenError("This operation requires a company workspace");
  }
  return principal.tenantId;
}

export function isSuperAdmin(principal: Principal): boolean {
  return principal.role === "super_admin";
}

export async function requireSuperAdmin(request: NextRequest): Promise<Principal> {
  const principal = await requirePrincipal(request);
  if (!isSuperAdmin(principal)) throw new ForbiddenError();
  return principal;
}
