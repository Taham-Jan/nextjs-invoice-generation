import User from "@/lib/db/models/user";
import { hashPassword, validatePasswordStrength } from "@/lib/auth/password";
import { getEnv } from "@/lib/env";
import { seedPlatformSettings } from "@/lib/services/settings-service";
import { seedDefaultInvoiceForm } from "@/lib/services/form-service";
import { seedDefaultTemplate } from "@/lib/services/template-service";

export interface SeedSuperAdminResult {
  created: boolean;
  email: string;
  skippedReason?: string;
}

/**
 * Idempotent Super Admin seeder.
 *
 * Credentials are read exclusively from the environment. The seeder never
 * overwrites an existing account's password: re-running it is a no-op once the
 * account exists. If the email belongs to a non-Super-Admin account the seed
 * fails loudly rather than silently escalating privileges.
 */
export async function seedSuperAdmin(): Promise<SeedSuperAdminResult> {
  const env = getEnv();
  const email = env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const password = env.SUPER_ADMIN_PASSWORD;
  const name = env.SUPER_ADMIN_NAME?.trim() || "Platform Administrator";

  if (!email || !password) {
    throw new Error(
      "SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD must be set to seed a Super Admin"
    );
  }

  const errors = validatePasswordStrength(password);
  if (errors.length > 0) {
    throw new Error(`SUPER_ADMIN_PASSWORD is too weak: ${errors.join("; ")}`);
  }

  const existing = await User.findOne({ email }).select("+passwordHash");
  if (existing) {
    if (existing.role !== "super_admin") {
      throw new Error(
        `A non-Super-Admin account already exists for ${email}; refusing to escalate it`
      );
    }
    return {
      created: false,
      email,
      skippedReason: "Super Admin already exists; password left unchanged",
    };
  }

  await User.create({
    email,
    name,
    passwordHash: await hashPassword(password),
    role: "super_admin",
    tenantId: null,
    status: "active",
    mustChangePassword: false,
    passwordChangedAt: new Date(),
    createdBy: null,
  });

  return { created: true, email };
}

/** Seed platform defaults: settings, the default invoice form, and the default template. */
export async function seedPlatformDefaults(): Promise<void> {
  await seedPlatformSettings();
  await seedDefaultInvoiceForm(null);
  await seedDefaultTemplate(null);
}
