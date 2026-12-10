/**
 * Role and permission definitions.
 *
 * Permissions are enforced on the server. Client-side hiding is cosmetic only.
 */

export const ROLES = ["super_admin", "company_admin", "company_user"] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  // Platform / tenant control plane
  "tenant:read",
  "tenant:create",
  "tenant:update",
  "tenant:suspend",
  "tenant:delete",
  "platform:read",
  "platform:write",
  // Users
  "user:read",
  "user:create",
  "user:update",
  "user:delete",
  // Business data
  "customer:read",
  "customer:write",
  "customer:delete",
  "product:read",
  "product:write",
  "product:delete",
  "invoice:read",
  "invoice:create",
  "invoice:void",
  "invoice:delete",
  // Configuration
  "settings:read",
  "settings:write",
  "form:read",
  "form:write",
  "template:read",
  "template:write",
  // Observability
  "audit:read",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const COMPANY_USER: Permission[] = [
  "customer:read",
  "product:read",
  "invoice:read",
  "invoice:create",
  "settings:read",
  "form:read",
  "template:read",
];

const COMPANY_ADMIN: Permission[] = [
  ...COMPANY_USER,
  "customer:write",
  "customer:delete",
  "product:write",
  "product:delete",
  "invoice:void",
  "invoice:delete",
  "user:read",
  "user:create",
  "user:update",
  "user:delete",
  "settings:write",
  "form:write",
  "template:write",
  "audit:read",
];

const SUPER_ADMIN: Permission[] = [...PERMISSIONS];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  super_admin: SUPER_ADMIN,
  company_admin: COMPANY_ADMIN,
  company_user: COMPANY_USER,
};

export function roleHasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin",
  company_admin: "Company Admin",
  company_user: "Company User",
};

/** Roles a given actor is allowed to assign. */
export function assignableRoles(actorRole: Role): Role[] {
  if (actorRole === "super_admin") {
    return ["super_admin", "company_admin", "company_user"];
  }
  if (actorRole === "company_admin") {
    return ["company_admin", "company_user"];
  }
  return [];
}
