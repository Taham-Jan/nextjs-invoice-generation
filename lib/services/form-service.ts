import FormDefinition from "@/lib/db/models/form-definition";
import { DEFAULT_INVOICE_FORM, type InvoiceFormDefinition } from "@/lib/config/forms";
import { bumpVersion, withVersionedCache } from "@/lib/redis/cache";
import { formDefinitionSchema } from "@/lib/validations/form-schema";

export interface ActiveForm {
  id: string | null;
  version: number;
  name: string;
  definition: InvoiceFormDefinition;
  isDefault: boolean;
}

function scope(tenantId: string | null): string {
  return tenantId ? `form:invoice:${tenantId}` : "form:invoice:platform";
}

async function loadActiveForm(tenantId: string | null): Promise<ActiveForm> {
  if (tenantId) {
    const tenantForm = await FormDefinition.findOne({
      tenantId,
      kind: "invoice",
      isActive: true,
    })
      .sort({ version: -1 })
      .lean();
    if (tenantForm) {
      return {
        id: String(tenantForm._id),
        version: tenantForm.version,
        name: tenantForm.name,
        definition: formDefinitionSchema.parse(tenantForm.definition),
        isDefault: false,
      };
    }
  }

  const platformForm = await FormDefinition.findOne({
    tenantId: null,
    kind: "invoice",
    isActive: true,
  })
    .sort({ version: -1 })
    .lean();

  if (platformForm) {
    return {
      id: String(platformForm._id),
      version: platformForm.version,
      name: platformForm.name,
      definition: formDefinitionSchema.parse(platformForm.definition),
      isDefault: false,
    };
  }

  return {
    id: null,
    version: 1,
    name: "Default invoice form",
    definition: DEFAULT_INVOICE_FORM,
    isDefault: true,
  };
}

export async function getActiveInvoiceForm(tenantId: string | null): Promise<ActiveForm> {
  return withVersionedCache({
    scope: scope(tenantId),
    ttlSeconds: 300,
    load: () => loadActiveForm(tenantId),
  });
}

export async function saveInvoiceForm(input: {
  tenantId: string | null;
  name: string;
  definition: InvoiceFormDefinition;
  createdBy: string;
}): Promise<ActiveForm> {
  const validated = formDefinitionSchema.parse(input.definition);

  const latest = await FormDefinition.findOne({
    tenantId: input.tenantId,
    kind: "invoice",
  })
    .sort({ version: -1 })
    .select("version")
    .lean();
  const nextVersion = (latest?.version ?? 0) + 1;

  await FormDefinition.updateMany(
    { tenantId: input.tenantId, kind: "invoice", isActive: true },
    { $set: { isActive: false } }
  );

  const document = await FormDefinition.create({
    tenantId: input.tenantId,
    kind: "invoice",
    version: nextVersion,
    name: input.name,
    definition: validated,
    isActive: true,
    createdBy: input.createdBy,
  });

  await bumpVersion(scope(input.tenantId));

  return {
    id: String(document._id),
    version: document.version,
    name: document.name,
    definition: validated,
    isDefault: false,
  };
}

export async function listInvoiceFormVersions(tenantId: string | null) {
  return FormDefinition.find({ tenantId, kind: "invoice" })
    .sort({ version: -1 })
    .select("_id version name isActive createdAt")
    .lean();
}

export async function seedDefaultInvoiceForm(tenantId: string | null): Promise<void> {
  const existing = await FormDefinition.findOne({ tenantId, kind: "invoice" });
  if (existing) return;
  await FormDefinition.create({
    tenantId,
    kind: "invoice",
    version: 1,
    name: "Default invoice form",
    definition: DEFAULT_INVOICE_FORM,
    isActive: true,
  });
  await bumpVersion(scope(tenantId));
}
