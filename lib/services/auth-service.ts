import User, { type IUser } from "@/lib/db/models/user";
import Tenant from "@/lib/db/models/tenant";
import { getDummyHash, hashPassword, validatePasswordStrength, verifyPassword } from "@/lib/auth/password";
import { getPlatformSettings } from "@/lib/services/settings-service";
import { BusinessLogicError, ValidationError } from "@/lib/errors/api-errors";

export type CredentialResult =
  | { status: "ok"; user: IUser }
  | { status: "invalid" }
  | { status: "locked"; until: Date }
  | { status: "tenant_inactive" };

function isLocked(user: IUser): boolean {
  return Boolean(user.lockedUntil && user.lockedUntil.getTime() > Date.now());
}

/**
 * Verify credentials with enumeration-safe behavior, lockout and audit-safe
 * error responses. Unknown emails still perform an Argon2 verification.
 */
export async function verifyCredentials(
  email: string,
  password: string
): Promise<CredentialResult> {
  const settings = await getPlatformSettings();
  const maxAttempts = settings.security.maxLoginAttempts;
  const lockoutMs = settings.security.lockoutMinutes * 60 * 1000;

  const user = await User.findOne({ email }).select("+passwordHash");

  if (!user) {
    await verifyPassword(await getDummyHash(), password);
    return { status: "invalid" };
  }

  if (isLocked(user)) {
    return { status: "locked", until: user.lockedUntil as Date };
  }

  if (user.status !== "active") {
    await verifyPassword(user.passwordHash, password);
    return { status: "invalid" };
  }

  const valid = await verifyPassword(user.passwordHash, password);

  if (!valid) {
    const attempts = user.failedLoginAttempts + 1;
    const update: Record<string, unknown> = { failedLoginAttempts: attempts };
    if (attempts >= maxAttempts) {
      update.lockedUntil = new Date(Date.now() + lockoutMs);
      update.failedLoginAttempts = 0;
    }
    await User.updateOne({ _id: user._id }, { $set: update });
    if (attempts >= maxAttempts) {
      return { status: "locked", until: new Date(Date.now() + lockoutMs) };
    }
    return { status: "invalid" };
  }

  if (user.tenantId) {
    const tenant = await Tenant.findById(user.tenantId).select("status").lean();
    if (!tenant || tenant.status !== "active") {
      return { status: "tenant_inactive" };
    }
  }

  await User.updateOne(
    { _id: user._id },
    { $set: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() } }
  );

  return { status: "ok", user };
}

export async function changeOwnPassword(input: {
  userId: string;
  currentPassword: string;
  newPassword: string;
  passwordMinLength: number;
}): Promise<void> {
  const user = await User.findById(input.userId).select("+passwordHash");
  if (!user) throw new BusinessLogicError("User not found");

  const valid = await verifyPassword(user.passwordHash, input.currentPassword);
  if (!valid) throw new ValidationError("Current password is incorrect");

  const errors = validatePasswordStrength(input.newPassword, {
    minLength: input.passwordMinLength,
  });
  if (errors.length) throw new ValidationError("Password does not meet requirements", errors);

  const same = await verifyPassword(user.passwordHash, input.newPassword);
  if (same) throw new ValidationError("New password must be different from the current password");

  user.passwordHash = await hashPassword(input.newPassword);
  user.mustChangePassword = false;
  user.passwordChangedAt = new Date();
  user.tokenVersion += 1;
  await user.save();
}
