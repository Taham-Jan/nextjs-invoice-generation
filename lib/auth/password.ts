import { createHmac } from "crypto";
import { hash as argonHash, verify as argonVerify } from "@node-rs/argon2";
import { getEnv } from "@/lib/env";

/**
 * Argon2id password hashing with an application-wide pepper.
 *
 * The pepper is applied with HMAC-SHA256 before hashing, so a database leak
 * alone is not enough to mount an offline attack without the server secret.
 */

const ARGON_OPTIONS = {
  // Argon2id is the library default, and the recommended OWASP variant.
  memoryCost: 19456, // 19 MiB, OWASP minimum
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
};

function pepper(password: string): string {
  return createHmac("sha256", getEnv().PASSWORD_PEPPER as string)
    .update(password)
    .digest("base64");
}

export async function hashPassword(password: string): Promise<string> {
  return argonHash(pepper(password), ARGON_OPTIONS);
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argonVerify(hash, pepper(password), ARGON_OPTIONS);
  } catch {
    return false;
  }
}

/** A fixed hash used to equalize timing for unknown accounts. */
let dummyHash: string | null = null;
export async function getDummyHash(): Promise<string> {
  if (!dummyHash) {
    dummyHash = await hashPassword("dummy-password-for-timing-equalization");
  }
  return dummyHash;
}

export interface PasswordPolicy {
  minLength: number;
}

export function validatePasswordStrength(
  password: string,
  policy: PasswordPolicy = { minLength: 12 }
): string[] {
  const errors: string[] = [];
  if (password.length < policy.minLength) {
    errors.push(`Password must be at least ${policy.minLength} characters`);
  }
  if (password.length > 256) {
    errors.push("Password must be at most 256 characters");
  }
  if (!/[a-z]/.test(password)) errors.push("Password must include a lowercase letter");
  if (!/[A-Z]/.test(password)) errors.push("Password must include an uppercase letter");
  if (!/[0-9]/.test(password)) errors.push("Password must include a number");
  if (!/[^A-Za-z0-9]/.test(password)) errors.push("Password must include a symbol");
  return errors;
}
