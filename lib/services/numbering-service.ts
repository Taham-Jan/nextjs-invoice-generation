import Counter from "@/lib/db/models/counter";
import type { PlatformSettings } from "@/lib/config/settings";
import { formatInvoiceNumber } from "@/lib/utils/format";

export function periodForResetPolicy(
  date: Date,
  policy: PlatformSettings["invoice"]["resetPolicy"]
): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  switch (policy) {
    case "monthly":
      return `${year}-${month}`;
    case "yearly":
      return String(year);
    default:
      return "all";
  }
}

async function incrementCounter(
  tenantId: string,
  key: string,
  period: string
): Promise<number> {
  // Retry once for the rare upsert race on the unique compound index.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const counter = await Counter.findOneAndUpdate(
        { tenantId, key, period },
        { $inc: { sequence: 1 } },
        { returnDocument: "after", upsert: true, setDefaultsOnInsert: true }
      ).lean();
      if (counter) return counter.sequence;
    } catch (error) {
      const code = (error as { code?: number }).code;
      if (code !== 11000 || attempt === 1) throw error;
    }
  }
  throw new Error("Failed to allocate invoice number");
}

export interface AllocatedInvoiceNumber {
  invoiceNumber: number;
  numberPeriod: string;
  formattedNumber: string;
}

/**
 * Allocate the next invoice number atomically per tenant and numbering period.
 * This must be called only after the invoice payload has been validated.
 */
export async function allocateInvoiceNumber(
  tenantId: string,
  invoiceDate: Date,
  settings: PlatformSettings
): Promise<AllocatedInvoiceNumber> {
  const numberPeriod = periodForResetPolicy(invoiceDate, settings.invoice.resetPolicy);
  const sequence = await incrementCounter(tenantId, "invoice", numberPeriod);
  return {
    invoiceNumber: sequence,
    numberPeriod,
    formattedNumber: formatInvoiceNumber({
      prefix: settings.invoice.prefix,
      padding: settings.invoice.padding,
      sequence,
      period: numberPeriod,
      resetPolicy: settings.invoice.resetPolicy,
    }),
  };
}
