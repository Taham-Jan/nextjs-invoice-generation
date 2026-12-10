import { z } from "zod";
import { SETTING_KEYS, TENANT_OVERRIDABLE_KEYS } from "@/lib/config/settings";

export const platformSettingUpdateSchema = z.object({
  key: z.enum(SETTING_KEYS),
  value: z.record(z.string(), z.unknown()),
});

export const tenantSettingUpdateSchema = z.object({
  key: z.enum(TENANT_OVERRIDABLE_KEYS),
  value: z.record(z.string(), z.unknown()),
});

export const resetSettingSchema = z.object({
  key: z.enum(TENANT_OVERRIDABLE_KEYS),
});
