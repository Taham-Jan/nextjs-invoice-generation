import type { Permission, Role } from "@/lib/config/permissions";
import type { RegionalSettings, TaxSettings } from "@/lib/config/settings";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  roleLabel: string;
  tenantId: string | null;
  tenantName: string | null;
  tenantSlug: string | null;
  mustChangePassword: boolean;
  permissions: Permission[];
}

export interface SessionPayload {
  user: SessionUser;
  app: {
    name: string;
    primaryColor: string;
    accentColor: string;
    logoUrl: string;
  };
  regional: RegionalSettings;
  tax: TaxSettings;
}
