import DocumentTemplate from "@/lib/db/models/document-template";
import {
  DEFAULT_INVOICE_TEMPLATE,
  DEFAULT_TEMPLATE_THEME,
  type TemplateTheme,
} from "@/lib/config/templates";
import { bumpVersion, withVersionedCache } from "@/lib/redis/cache";
import { escapeHtml, sanitizeCss, sanitizeHtml } from "@/lib/security/sanitize";
import type { InvoiceFormDefinition } from "@/lib/config/forms";

export interface ActiveTemplate {
  id: string | null;
  version: number;
  name: string;
  html: string;
  css: string;
  theme: TemplateTheme;
  isDefault: boolean;
}

function scope(tenantId: string | null): string {
  return tenantId ? `template:invoice:${tenantId}` : "template:invoice:platform";
}

async function loadActiveTemplate(tenantId: string | null): Promise<ActiveTemplate> {
  const query = (tid: string | null) =>
    DocumentTemplate.findOne({ tenantId: tid, key: "invoice", isActive: true })
      .sort({ version: -1 })
      .lean();

  const row = (tenantId ? await query(tenantId) : null) ?? (await query(null));

  if (row) {
    return {
      id: String(row._id),
      version: row.version,
      name: row.name,
      html: row.html,
      css: row.css,
      theme: row.theme,
      isDefault: false,
    };
  }

  return {
    id: null,
    version: 1,
    name: "Default invoice template",
    html: DEFAULT_INVOICE_TEMPLATE,
    css: "",
    theme: DEFAULT_TEMPLATE_THEME,
    isDefault: true,
  };
}

export async function getActiveInvoiceTemplate(tenantId: string | null): Promise<ActiveTemplate> {
  return withVersionedCache({
    scope: scope(tenantId),
    ttlSeconds: 300,
    load: () => loadActiveTemplate(tenantId),
  });
}

export async function saveInvoiceTemplate(input: {
  tenantId: string | null;
  name: string;
  html: string;
  css: string;
  theme: TemplateTheme;
  createdBy: string;
}): Promise<ActiveTemplate> {
  const theme = {
    ...input.theme,
    fontFamily: DEFAULT_TEMPLATE_THEME.fontFamily,
  };
  const latest = await DocumentTemplate.findOne({ tenantId: input.tenantId, key: "invoice" })
    .sort({ version: -1 })
    .select("version")
    .lean();
  const nextVersion = (latest?.version ?? 0) + 1;

  await DocumentTemplate.updateMany(
    { tenantId: input.tenantId, key: "invoice", isActive: true },
    { $set: { isActive: false } }
  );

  const document = await DocumentTemplate.create({
    tenantId: input.tenantId,
    key: "invoice",
    version: nextVersion,
    name: input.name,
    html: input.html,
    css: input.css,
    theme,
    isActive: true,
    createdBy: input.createdBy,
  });

  await bumpVersion(scope(input.tenantId));

  return {
    id: String(document._id),
    version: document.version,
    name: document.name,
    html: document.html,
    css: document.css,
    theme,
    isDefault: false,
  };
}

export async function listTemplateVersions(tenantId: string | null) {
  return DocumentTemplate.find({ tenantId, key: "invoice" })
    .sort({ version: -1 })
    .select("_id version name isActive createdAt")
    .lean();
}

export async function seedDefaultTemplate(tenantId: string | null): Promise<void> {
  const existing = await DocumentTemplate.findOne({ tenantId, key: "invoice" });
  if (existing) return;
  await DocumentTemplate.create({
    tenantId,
    key: "invoice",
    version: 1,
    name: "Default invoice template",
    html: DEFAULT_INVOICE_TEMPLATE,
    css: "",
    theme: DEFAULT_TEMPLATE_THEME,
    isActive: true,
  });
  await bumpVersion(scope(tenantId));
}

/* ------------------------------ Rendering -------------------------------- */

export type RenderContext = Record<string, unknown>;

function lookup(context: RenderContext, path: string): unknown {
  return path.split(".").reduce<unknown>((current, part) => {
    if (current && typeof current === "object" && part in (current as Record<string, unknown>)) {
      return (current as Record<string, unknown>)[part];
    }
    return undefined;
  }, context);
}

function stringify(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return escapeHtml(String(value));
}

/**
 * Render an admin-authored template with escaped values.
 * Supports `{{path}}`, `{{#if path}}...{{/if}}` and `{{#items}}...{{/items}}`.
 * The rendered result is still sanitized afterwards as defence in depth.
 */
export function renderTemplate(template: string, context: RenderContext): string {
  let output = template;

  // Loops
  output = output.replace(
    /\{\{#items\}\}([\s\S]*?)\{\{\/items\}\}/g,
    (_match, fragment: string) => {
      const items = lookup(context, "items");
      if (!Array.isArray(items) || items.length === 0) return "";
      return items
        .map((item) => {
          let rendered = fragment;
          rendered = rendered.replace(/\{\{item\.([a-zA-Z0-9_.]+)\}\}/g, (_m, path: string) =>
            stringify(lookup({ item }, `item.${path}`))
          );
          rendered = rendered.replace(
            /\{\{#if item\.([a-zA-Z0-9_.]+)\}\}([\s\S]*?)\{\{\/if\}\}/g,
            (_m, path: string, content: string) => {
              const value = lookup({ item }, `item.${path}`);
              return value ? content : "";
            }
          );
          return rendered;
        })
        .join("");
    }
  );

  // Conditionals (repeat a few times to handle nesting in authored markup)
  for (let i = 0; i < 5; i += 1) {
    const next = output.replace(
      /\{\{#if ([a-zA-Z0-9_.]+)\}\}([\s\S]*?)\{\{\/if\}\}/g,
      (_m, path: string, content: string) => {
        const value = lookup(context, path);
        const truthy = Array.isArray(value)
          ? value.length > 0
          : value !== null && value !== undefined && value !== "" && value !== false;
        return truthy ? content : "";
      }
    );
    if (next === output) break;
    output = next;
  }

  // Values
  output = output.replace(/\{\{([a-zA-Z0-9_.]+)\}\}/g, (_m, path: string) =>
    stringify(lookup(context, path))
  );

  return output;
}

export interface RenderedDocument {
  html: string;
  css: string;
  theme: TemplateTheme;
}

export function renderDocument(template: ActiveTemplate, context: RenderContext): RenderedDocument {
  const rendered = renderTemplate(template.html, context);
  return {
    html: sanitizeHtml(rendered),
    css: sanitizeCss(template.css),
    theme: template.theme,
  };
}

export function formSnapshot(form: {
  version: number;
  name: string;
  definition: InvoiceFormDefinition;
}) {
  return {
    version: form.version,
    name: form.name,
    definition: form.definition,
  };
}
