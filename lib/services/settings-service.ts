import Setting from "@/lib/db/models/setting";
import {
  SETTING_KEYS,
  isSettingKey,
  isTenantOverridableKey,
  resolvePlatformSettings,
  resolveTenantSettings,
  schemaForSettingKey,
  type PlatformSettings,
  type SettingKey,
} from "@/lib/config/settings";
import { bumpVersion, withVersionedCache } from "@/lib/redis/cache";
import { ValidationError } from "@/lib/errors/api-errors";

const PLATFORM_CACHE = "settings:platform";
const TENANT_TTL = 300;
const PLATFORM_TTL = 300;

function tenantScope(tenantId: string): string {
  return `settings:tenant:${tenantId}`;
}

async function loadPlatformOverrides(): Promise<Partial<Record<SettingKey, unknown>>> {
  const rows = await Setting.find({ scope: "platform", tenantId: null }).lean();
  const overrides: Partial<Record<SettingKey, unknown>> = {};
  for (const row of rows) {
    const key = row.key as unknown;
    if (isSettingKey(key)) overrides[key] = row.value;
  }
  return overrides;
}

export async function getPlatformSettings(): Promise<PlatformSettings> {
  return withVersionedCache({
    scope: PLATFORM_CACHE,
    ttlSeconds: PLATFORM_TTL,
    load: async () => resolvePlatformSettings(await loadPlatformOverrides()),
  });
}

async function loadTenantOverrides(
  tenantId: string
): Promise<Partial<Record<SettingKey, unknown>>> {
  return withVersionedCache({
    scope: tenantScope(tenantId),
    ttlSeconds: TENANT_TTL,
    load: async () => {
      const rows = await Setting.find({ scope: "tenant", tenantId }).lean();
      const overrides: Partial<Record<SettingKey, unknown>> = {};
      for (const row of rows) {
        const key = row.key as unknown;
        if (isSettingKey(key)) overrides[key] = row.value;
      }
      return overrides;
    },
  });
}

export async function getTenantSettings(tenantId: string): Promise<PlatformSettings> {
  const [platform, overrides] = await Promise.all([
    getPlatformSettings(),
    loadTenantOverrides(tenantId),
  ]);
  return resolveTenantSettings(platform, overrides);
}

export async function getTenantSettingsOverrides(
  tenantId: string
): Promise<Partial<Record<SettingKey, unknown>>> {
  return loadTenantOverrides(tenantId);
}

export async function updatePlatformSection(
  key: SettingKey,
  patch: Record<string, unknown>,
  userId: string
): Promise<PlatformSettings> {
  const current = await getPlatformSettings();
  const merged = { ...current[key], ...patch };
  const validated = schemaForSettingKey(key).parse(merged);

  await Setting.findOneAndUpdate(
    { scope: "platform", tenantId: null, key },
    { $set: { value: validated, updatedBy: userId, scope: "platform", tenantId: null, key } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  );

  await bumpVersion(PLATFORM_CACHE);
  return getPlatformSettings();
}

export async function updateTenantSection(
  tenantId: string,
  key: SettingKey,
  patch: Record<string, unknown>,
  userId: string
): Promise<PlatformSettings> {
  if (!isTenantOverridableKey(key)) {
    throw new ValidationError(`Setting section "${key}" cannot be overridden by a company`);
  }

  const [platform, overrides] = await Promise.all([
    getPlatformSettings(),
    loadTenantOverrides(tenantId),
  ]);

  const currentSection = {
    ...platform[key],
    ...((overrides[key] as Record<string, unknown> | undefined) ?? {}),
  };
  const merged = { ...currentSection, ...patch };
  const validated = schemaForSettingKey(key).parse(merged);

  await Setting.findOneAndUpdate(
    { scope: "tenant", tenantId, key },
    { $set: { value: validated, updatedBy: userId, scope: "tenant", tenantId, key } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  );

  await bumpVersion(tenantScope(tenantId));
  return getTenantSettings(tenantId);
}

export async function resetTenantSection(
  tenantId: string,
  key: SettingKey,
  _userId: string
): Promise<PlatformSettings> {
  if (!isTenantOverridableKey(key)) {
    throw new ValidationError(`Setting section "${key}" cannot be overridden by a company`);
  }
  await Setting.deleteOne({ scope: "tenant", tenantId, key });
  await bumpVersion(tenantScope(tenantId));
  return getTenantSettings(tenantId);
}

/** Seed the default platform settings if absent. */
export async function seedPlatformSettings(): Promise<void> {
  const existing = await Setting.countDocuments({ scope: "platform" });
  if (existing > 0) return;

  const defaults = resolvePlatformSettings({});
  const docs = SETTING_KEYS.map((key) => ({
    scope: "platform" as const,
    tenantId: null,
    key,
    value: defaults[key],
  }));
  await Setting.insertMany(docs);
  await bumpVersion(PLATFORM_CACHE);
}
