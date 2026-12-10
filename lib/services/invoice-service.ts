import { Types } from "mongoose";
import Invoice, { type IInvoice, type ILineItem } from "@/lib/db/models/invoice";
import Customer from "@/lib/db/models/customer";
import Product from "@/lib/db/models/product";
import Tenant from "@/lib/db/models/tenant";
import connectDB from "@/lib/db/connection";
import { getTenantSettings } from "./settings-service";
import { getActiveInvoiceForm } from "./form-service";
import { getActiveInvoiceTemplate, formSnapshot } from "./template-service";
import { allocateInvoiceNumber } from "./numbering-service";
import { calculateInvoiceTotals, calculateLineItem } from "./calculation-service";
import { convertAmountToWords } from "@/lib/utils/currency";
import { currencyWordNames } from "@/lib/utils/format";
import { validateCustomFields } from "@/lib/validation/custom-fields";
import {
  BusinessLogicError,
  NotFoundError,
  ValidationError,
} from "@/lib/errors/api-errors";
import { randomToken } from "@/lib/auth/crypto";
import type { PlatformSettings } from "@/lib/config/settings";

export interface CreateInvoiceInput {
  tenantId: string;
  userId: string;
  invoiceDate: Date;
  dueDate?: Date | null;
  customerId: string;
  lineItems: Array<{ productId: string; quantity: number }>;
  reference?: string;
  notes?: string;
  terms?: string;
  customFields?: Record<string, unknown>;
  requestId?: string;
}

function snapshotSettings(settings: PlatformSettings): Record<string, unknown> {
  return {
    general: settings.general,
    branding: settings.branding,
    regional: settings.regional,
    tax: settings.tax,
    invoice: settings.invoice,
  };
}

export async function createInvoice(input: CreateInvoiceInput): Promise<IInvoice> {
  await connectDB();

  if (!Types.ObjectId.isValid(input.tenantId)) {
    throw new ValidationError("Invalid tenant");
  }

  const tenant = await Tenant.findById(input.tenantId).select("status").lean();
  if (!tenant || tenant.status !== "active") {
    throw new BusinessLogicError("This company workspace is not active");
  }

  if (!input.lineItems || input.lineItems.length === 0) {
    throw new ValidationError("At least one line item is required");
  }

  if (Number.isNaN(input.invoiceDate.getTime())) {
    throw new ValidationError("Invalid invoice date");
  }

  const settings = await getTenantSettings(input.tenantId);
  const form = await getActiveInvoiceForm(input.tenantId);
  const template = await getActiveInvoiceTemplate(input.tenantId);

  const customFields = validateCustomFields(form.definition.customFields, input.customFields);

  const customer = await Customer.findOne({
    _id: input.customerId,
    tenantId: input.tenantId,
  }).lean();

  if (!customer) throw new NotFoundError("Customer", input.customerId);
  if (!customer.isActive) throw new BusinessLogicError("Cannot create an invoice for an inactive customer");

  const productIds = [...new Set(input.lineItems.map((item) => item.productId))];
  const products = await Product.find({
    _id: { $in: productIds.filter((id) => Types.ObjectId.isValid(id)) },
    tenantId: input.tenantId,
  }).lean();
  const productMap = new Map(products.map((product) => [String(product._id), product]));

  const processedLineItems: ILineItem[] = [];
  for (let index = 0; index < input.lineItems.length; index += 1) {
    const item = input.lineItems[index];
    const product = productMap.get(item.productId);
    if (!product) throw new NotFoundError("Product", item.productId);
    if (!product.isActive) {
      throw new BusinessLogicError(`Cannot add inactive product: ${product.name}`);
    }
    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new ValidationError(`Quantity must be a positive integer on line ${index + 1}`);
    }

    const calculated = calculateLineItem(item.quantity, product.rate, product.gstPercent);
    processedLineItems.push({
      srNo: index + 1,
      productId: product._id,
      description: product.description || product.name,
      quantity: item.quantity,
      rate: product.rate,
      valueExcludingTax: calculated.valueExcludingTax,
      salesTax: calculated.salesTax,
      valueIncludingTax: calculated.valueIncludingTax,
      gstPercent: product.gstPercent,
    });
  }

  const totals = calculateInvoiceTotals(processedLineItems);
  const words = currencyWordNames(settings.regional.currencyCode);
  const grandTotalInWords = `${convertAmountToWords(totals.grandTotal, words.unit, words.sub)} Only`;

  const dueDate =
    input.dueDate && !Number.isNaN(input.dueDate.getTime())
      ? input.dueDate
      : new Date(input.invoiceDate.getTime() + settings.invoice.dueDays * 86_400_000);

  // Number allocation happens only after the whole payload is validated.
  const number = await allocateInvoiceNumber(input.tenantId, input.invoiceDate, settings);

  const invoice = await Invoice.create({
    tenantId: input.tenantId,
    invoiceNumber: number.invoiceNumber,
    numberPeriod: number.numberPeriod,
    formattedNumber: number.formattedNumber,
    invoiceDate: input.invoiceDate,
    dueDate,
    customer: customer._id,
    customerSnapshot: {
      name: customer.name,
      address: customer.address,
      salesTaxRegistrationNo: customer.salesTaxRegistrationNo,
      ntn: customer.ntn,
      email: customer.email,
      phone: customer.phone,
    },
    lineItems: processedLineItems,
    subtotal: totals.subtotal,
    totalSalesTax: totals.totalSalesTax,
    grandTotal: totals.grandTotal,
    grandTotalInWords,
    status: "issued",
    reference: input.reference,
    notes: input.notes ?? settings.invoice.notes,
    terms: input.terms ?? settings.invoice.terms,
    customFields,
    publicToken: settings.invoice.publicLinksEnabled ? randomToken(24) : null,
    templateSnapshot: {
      id: template.id,
      version: template.version,
      name: template.name,
      html: template.html,
      css: template.css,
      theme: template.theme,
    },
    formSnapshot: formSnapshot({ version: form.version, name: form.name, definition: form.definition }),
    settingsSnapshot: snapshotSettings(settings),
    createdBy: input.userId,
  });

  return invoice.toObject();
}

export async function voidInvoice(input: {
  tenantId: string;
  invoiceId: string;
  reason: string;
}): Promise<IInvoice> {
  const invoice = await Invoice.findOne({ _id: input.invoiceId, tenantId: input.tenantId });
  if (!invoice) throw new NotFoundError("Invoice", input.invoiceId);
  if (invoice.status === "void") throw new BusinessLogicError("Invoice is already void");

  invoice.status = "void";
  invoice.voidedAt = new Date();
  invoice.voidReason = input.reason;
  invoice.publicToken = null;
  await invoice.save();
  return invoice.toObject();
}
