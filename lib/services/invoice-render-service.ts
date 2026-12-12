import type { IInvoice } from "@/lib/db/models/invoice";
import type { PlatformSettings } from "@/lib/config/settings";
import { formatCalendarDate, formatMoney } from "@/lib/utils/format";
import { escapeHtml } from "@/lib/security/sanitize";
import { DEFAULT_TEMPLATE_THEME } from "@/lib/config/templates";

export function buildInvoiceRenderContext(
  invoice: Pick<
    IInvoice,
    | "invoiceNumber"
    | "formattedNumber"
    | "invoiceDate"
    | "dueDate"
    | "customerSnapshot"
    | "lineItems"
    | "subtotal"
    | "totalSalesTax"
    | "grandTotal"
    | "grandTotalInWords"
    | "notes"
    | "terms"
  >,
  settings: PlatformSettings
): Record<string, unknown> {
  const regional = settings.regional;
  const money = (value: number) => formatMoney(value, regional);

  return {
    theme: {
      primaryColor: settings.branding.primaryColor,
      accentColor: settings.branding.accentColor,
      fontFamily: DEFAULT_TEMPLATE_THEME.fontFamily,
    },
    seller: {
      name: escapeHtml(settings.general.legalName || settings.general.appName),
      address: escapeHtml(settings.general.address),
      email: escapeHtml(settings.general.supportEmail),
      phone: escapeHtml(settings.general.supportPhone),
      website: escapeHtml(settings.general.website),
      taxId: escapeHtml(settings.general.salesTaxRegistrationNo),
      taxIdLabel: escapeHtml(settings.tax.registrationLabel),
      secondaryId: escapeHtml(settings.general.ntn),
      secondaryIdLabel: escapeHtml(settings.tax.secondaryIdLabel),
      logoUrl: settings.branding.logoUrl,
    },
    customer: {
      name: escapeHtml(invoice.customerSnapshot.name),
      address: escapeHtml(invoice.customerSnapshot.address),
      taxId: escapeHtml(invoice.customerSnapshot.salesTaxRegistrationNo),
      secondaryId: escapeHtml(invoice.customerSnapshot.ntn),
      email: escapeHtml(invoice.customerSnapshot.email ?? ""),
      phone: escapeHtml(invoice.customerSnapshot.phone ?? ""),
    },
    invoice: {
      number: escapeHtml(invoice.formattedNumber || String(invoice.invoiceNumber)),
      date: formatCalendarDate(invoice.invoiceDate, regional),
      dueDate: invoice.dueDate ? formatCalendarDate(invoice.dueDate, regional) : "",
      notes: escapeHtml(invoice.notes ?? ""),
      terms: escapeHtml(invoice.terms ?? ""),
      subtotal: money(invoice.subtotal),
      totalTax: money(invoice.totalSalesTax),
      grandTotal: money(invoice.grandTotal),
      grandTotalInWords: escapeHtml(invoice.grandTotalInWords),
    },
    tax: {
      label: escapeHtml(settings.tax.label),
      shortLabel: escapeHtml(settings.tax.shortLabel),
    },
    currency: {
      symbol: escapeHtml(regional.currencySymbol),
      code: escapeHtml(regional.currencyCode),
    },
    branding: {
      footer: escapeHtml(settings.branding.invoiceFooter),
    },
    items: invoice.lineItems.map((item) => ({
      srNo: item.srNo,
      description: escapeHtml(item.description),
      quantity: item.quantity,
      rate: money(item.rate),
      taxPercent: item.gstPercent,
      tax: money(item.salesTax),
      total: money(item.valueIncludingTax),
    })),
  };
}

export function buildSampleInvoiceContext(settings: PlatformSettings): Record<string, unknown> {
  const regional = settings.regional;
  const money = (value: number) => formatMoney(value, regional);
  return {
    theme: {
      primaryColor: settings.branding.primaryColor,
      accentColor: settings.branding.accentColor,
      fontFamily: DEFAULT_TEMPLATE_THEME.fontFamily,
    },
    seller: {
      name: escapeHtml(settings.general.legalName || settings.general.appName),
      address: escapeHtml(settings.general.address || "123 Example Street, City"),
      email: escapeHtml(settings.general.supportEmail),
      phone: escapeHtml(settings.general.supportPhone),
      website: escapeHtml(settings.general.website),
      taxId: escapeHtml(settings.general.salesTaxRegistrationNo),
      taxIdLabel: escapeHtml(settings.tax.registrationLabel),
      secondaryId: escapeHtml(settings.general.ntn),
      secondaryIdLabel: escapeHtml(settings.tax.secondaryIdLabel),
      logoUrl: settings.branding.logoUrl,
    },
    customer: {
      name: "Acme Trading Co.",
      address: "45 Sample Avenue, City",
      taxId: "STRN-1234567",
      secondaryId: "NTN-7654321",
      email: "accounts@acme.example",
      phone: "+92 300 1234567",
    },
    invoice: {
      number: `${settings.invoice.prefix}${"1".padStart(settings.invoice.padding, "0")}`,
      date: formatCalendarDate(new Date(), regional),
      dueDate: formatCalendarDate(
        new Date(Date.now() + settings.invoice.dueDays * 86400000),
        regional
      ),
      notes: settings.invoice.notes,
      terms: settings.invoice.terms,
      subtotal: money(1000),
      totalTax: money(180),
      grandTotal: money(1180),
      grandTotalInWords: "One Thousand One Hundred Eighty Only",
    },
    tax: {
      label: escapeHtml(settings.tax.label),
      shortLabel: escapeHtml(settings.tax.shortLabel),
    },
    currency: {
      symbol: escapeHtml(regional.currencySymbol),
      code: escapeHtml(regional.currencyCode),
    },
    branding: { footer: escapeHtml(settings.branding.invoiceFooter) },
    items: [
      {
        srNo: 1,
        description: "Sample product",
        quantity: 2,
        rate: money(500),
        taxPercent: settings.tax.defaultRate,
        tax: money(180),
        total: money(1180),
      },
    ],
  };
}
