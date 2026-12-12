import { roundToDecimals } from "@/lib/utils/currency";
import type { PlatformSettings, RegionalSettings } from "@/lib/config/settings";

export function formatMoney(value: number, regional: RegionalSettings): string {
  const fractionDigits = 2;
  try {
    return new Intl.NumberFormat(regional.locale, {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(roundToDecimals(value, fractionDigits));
  } catch {
    return roundToDecimals(value, fractionDigits).toFixed(fractionDigits);
  }
}

export function formatMoneyWithSymbol(value: number, regional: RegionalSettings): string {
  return `${regional.currencySymbol} ${formatMoney(value, regional)}`;
}

export function formatDateForSettings(date: Date | string, regional: RegionalSettings): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  try {
    const parts = new Intl.DateTimeFormat(regional.locale, {
      timeZone: regional.timezone,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).formatToParts(d);
    const day = parts.find((part) => part.type === "day")?.value;
    const month = parts.find((part) => part.type === "month")?.value;
    const year = Number(parts.find((part) => part.type === "year")?.value);
    if (!day || !month || !Number.isFinite(year)) return "";
    return joinDateParts(day, month, year, regional);
  } catch {
    // Invalid locale or timezone settings should not make a page fail to render.
    const day = String(d.getUTCDate()).padStart(2, "0");
    const month = String(d.getUTCMonth() + 1).padStart(2, "0");
    return joinDateParts(day, month, d.getUTCFullYear(), regional);
  }
}

/**
 * Format a calendar date (invoice date, due date). These are stored at UTC
 * midnight, so UTC getters keep the rendered day stable across timezones.
 */
export function formatCalendarDate(date: Date | string, regional: RegionalSettings): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const year = d.getUTCFullYear();
  return joinDateParts(day, month, year, regional);
}

function joinDateParts(
  day: string,
  month: string,
  year: number,
  regional: RegionalSettings
): string {
  switch (regional.dateFormat) {
    case "MM/DD/YYYY":
      return `${month}/${day}/${year}`;
    case "YYYY-MM-DD":
      return `${year}-${month}-${day}`;
    default:
      return `${day}/${month}/${year}`;
  }
}

export function formatDateForInput(date: Date | string, regional: RegionalSettings): string {
  return formatCalendarDate(date, regional);
}

export function brandColor(settings: PlatformSettings): string {
  return settings.branding.primaryColor || "#047857";
}

const CURRENCY_NAMES: Record<string, { unit: string; sub: string }> = {
  PKR: { unit: "Rupees", sub: "Paisa" },
  INR: { unit: "Rupees", sub: "Paise" },
  USD: { unit: "Dollars", sub: "Cents" },
  EUR: { unit: "Euros", sub: "Cents" },
  GBP: { unit: "Pounds", sub: "Pence" },
  AED: { unit: "Dirhams", sub: "Fils" },
  SAR: { unit: "Riyals", sub: "Halalas" },
  CAD: { unit: "Dollars", sub: "Cents" },
  AUD: { unit: "Dollars", sub: "Cents" },
};

export function currencyWordNames(code: string): { unit: string; sub: string } {
  return CURRENCY_NAMES[code] ?? { unit: code, sub: "Cents" };
}

/** Format number for invoice display: prefix + optional period + padded sequence. */
export function formatInvoiceNumber(options: {
  prefix: string;
  padding: number;
  sequence: number;
  period: string;
  resetPolicy: "never" | "monthly" | "yearly";
}): string {
  const padded = String(options.sequence).padStart(options.padding, "0");
  if (options.resetPolicy === "never") {
    return `${options.prefix}${padded}`;
  }
  return `${options.prefix}${options.period}-${padded}`;
}
