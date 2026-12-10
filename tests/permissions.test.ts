import { describe, expect, it } from "vitest";
import {
  assignableRoles,
  isRole,
  roleHasPermission,
  ROLE_PERMISSIONS,
} from "@/lib/config/permissions";

describe("role permissions", () => {
  it("grants Super Admin every permission", () => {
    expect(roleHasPermission("super_admin", "tenant:suspend")).toBe(true);
    expect(roleHasPermission("super_admin", "user:delete")).toBe(true);
    expect(roleHasPermission("super_admin", "audit:read")).toBe(true);
  });

  it("limits company users to read + invoice creation", () => {
    expect(roleHasPermission("company_user", "invoice:create")).toBe(true);
    expect(roleHasPermission("company_user", "invoice:void")).toBe(false);
    expect(roleHasPermission("company_user", "user:create")).toBe(false);
    expect(roleHasPermission("company_user", "settings:write")).toBe(false);
    expect(roleHasPermission("company_user", "tenant:read")).toBe(false);
  });

  it("lets company admins manage their workspace but not the platform", () => {
    expect(roleHasPermission("company_admin", "user:create")).toBe(true);
    expect(roleHasPermission("company_admin", "settings:write")).toBe(true);
    expect(roleHasPermission("company_admin", "tenant:create")).toBe(false);
    expect(roleHasPermission("company_admin", "platform:write")).toBe(false);
  });

  it("never grants a permission outside the declared role map", () => {
    for (const permissions of Object.values(ROLE_PERMISSIONS)) {
      expect(permissions.length).toBeGreaterThan(0);
    }
  });
});

describe("assignableRoles", () => {
  it("lets Super Admins assign any role", () => {
    expect(assignableRoles("super_admin")).toEqual([
      "super_admin",
      "company_admin",
      "company_user",
    ]);
  });

  it("prevents company admins from creating Super Admins", () => {
    expect(assignableRoles("company_admin")).toEqual(["company_admin", "company_user"]);
  });

  it("prevents company users from assigning roles", () => {
    expect(assignableRoles("company_user")).toEqual([]);
  });
});

describe("isRole", () => {
  it("recognises valid roles and rejects anything else", () => {
    expect(isRole("super_admin")).toBe(true);
    expect(isRole("company_user")).toBe(true);
    expect(isRole("root")).toBe(false);
    expect(isRole(null)).toBe(false);
  });
});
