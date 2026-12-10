import { z } from "zod";

/**
 * Server-side environment validation.
 *
 * Secrets must be provided in production. During `next build` we allow the
 * build to proceed so the project can be built in CI without production
 * secrets mounted; runtime reads will still fail fast if secrets are missing.
 */

const booleanString = z
  .string()
  .optional()
  .transform((value) => value === "true" || value === "1");

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  NEXT_PUBLIC_APP_NAME: z.string().min(1).default("Invoice Studio"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  MONGODB_URI: z
    .string()
    .min(1)
    .default("mongodb://localhost:27017/invoice_generator"),
  REDIS_URL: z.string().min(1).default("redis://localhost:6379"),
  REDIS_PREFIX: z.string().min(1).default("invoice-saas"),
  REDIS_DB: z.coerce.number().int().min(0).max(15).default(0),
  REDIS_RATE_LIMIT_DB: z.coerce.number().int().min(0).max(15).default(1),
  REDIS_TLS: booleanString,
  RATE_LIMIT_SALT: z.string().min(8).optional(),
  TRUST_PROXY_HEADERS: booleanString,
  AUTH_SECRET: z.string().min(32).optional(),
  PASSWORD_PEPPER: z.string().min(16).optional(),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
  REFRESH_TOKEN_TTL_SECONDS: z.coerce
    .number()
    .int()
    .min(300)
    .default(60 * 60 * 24 * 30),
  SESSION_ABSOLUTE_TTL_SECONDS: z.coerce
    .number()
    .int()
    .min(300)
    .default(60 * 60 * 24 * 7),
  COOKIE_SECURE: booleanString,
  SUPER_ADMIN_EMAIL: z.string().email().optional(),
  SUPER_ADMIN_PASSWORD: z.string().min(12).optional(),
  SUPER_ADMIN_NAME: z.string().min(1).optional(),
});

export type ServerEnv = z.infer<typeof envSchema>;

const BUILD_PHASE =
  process.env.NEXT_PHASE === "phase-production-build" ||
  process.env.NEXT_PHASE === "phase-development-build";

let cached: ServerEnv | null = null;

function devFallback(prefix: string): string {
  // Deterministic local-only fallback so `next dev` works without setup.
  // Never used in production because we throw below.
  return `${prefix}-${"0".repeat(64)}`;
}

export function getEnv(): ServerEnv {
  if (cached) return cached;

  const parsed = envSchema.parse(process.env);

  const isProd = parsed.NODE_ENV === "production";

  if (!parsed.AUTH_SECRET) {
    if (isProd && !BUILD_PHASE) {
      throw new Error("AUTH_SECRET is required in production");
    }
    parsed.AUTH_SECRET = devFallback("auth-secret");
  }

  if (!parsed.PASSWORD_PEPPER) {
    if (isProd && !BUILD_PHASE) {
      throw new Error("PASSWORD_PEPPER is required in production");
    }
    parsed.PASSWORD_PEPPER = "dev-only-password-pepper";
  }

  if (!parsed.RATE_LIMIT_SALT) {
    if (isProd && !BUILD_PHASE) {
      throw new Error("RATE_LIMIT_SALT is required in production");
    }
    parsed.RATE_LIMIT_SALT = "dev-only-rate-limit-salt";
  }

  cached = parsed;
  return parsed;
}

/** Reset cached env for tests. */
export function resetEnvCache(): void {
  cached = null;
}

export function isProduction(): boolean {
  return getEnv().NODE_ENV === "production";
}
