import { z } from "zod";

const hexColor = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex color");

export const templateThemeSchema = z.object({
  primaryColor: hexColor,
  accentColor: hexColor,
  fontFamily: z.string().trim().min(1).max(200),
});

export const saveTemplateSchema = z.object({
  key: z.literal("invoice").default("invoice"),
  name: z.string().trim().min(1).max(120),
  html: z.string().min(1).max(200000),
  css: z.string().max(100000).default(""),
  theme: templateThemeSchema,
});

export const previewTemplateSchema = z.object({
  html: z.string().min(1).max(200000),
  css: z.string().max(100000).default(""),
  theme: templateThemeSchema,
});
