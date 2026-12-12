/**
 * Date helpers.
 *
 * Invoice dates are calendar dates, not instants. They are stored as UTC
 * midnight and formatted with UTC getters so the same invoice shows the same
 * day in every timezone and on every server. Only `parseDateInput` accepts
 * free-form timestamps for backwards compatibility.
 */

function makeUtcDate(year: number, month: number, day: number): Date {
  const date = new Date(Date.UTC(year, month - 1, day));
  const valid =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  return valid ? date : new Date(Number.NaN);
}

export const formatDate = (
  date: Date | string,
  format: "DD/MM/YYYY" | "YYYY-MM-DD" = "DD/MM/YYYY"
): string => {
  const d = typeof date === "string" ? new Date(date) : date;

  if (isNaN(d.getTime())) {
    throw new Error("Invalid date");
  }

  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const year = d.getUTCFullYear();

  return format === "DD/MM/YYYY" ? `${day}/${month}/${year}` : `${year}-${month}-${day}`;
};

/**
 * Parse a date-only string into a UTC-midnight Date. Invalid calendar dates
 * (for example `31/02/2026`) return an Invalid Date instead of silently
 * rolling over into the next month.
 */
export const parseDate = (
  dateString: string,
  format: "DD/MM/YYYY" | "YYYY-MM-DD" = "DD/MM/YYYY"
): Date => {
  if (format === "DD/MM/YYYY") {
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dateString.trim());
    if (!match) return new Date(Number.NaN);
    return makeUtcDate(Number(match[3]), Number(match[2]), Number(match[1]));
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString.trim());
  if (!match) return new Date(Number.NaN);
  return makeUtcDate(Number(match[1]), Number(match[2]), Number(match[3]));
};

export const isValidDate = (date: Date): boolean => {
  return date instanceof Date && !isNaN(date.getTime());
};

/** Parse either DD/MM/YYYY or an ISO date string into a Date. */
export const parseDateInput = (input: string): Date => {
  const value = input.trim();
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(value)) {
    return parseDate(value, "DD/MM/YYYY");
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return parseDate(value, "YYYY-MM-DD");
  }
  return new Date(value);
};

/** Extend a calendar day to its final millisecond (UTC) for inclusive filters. */
export const endOfDayUtc = (date: Date): Date => {
  const end = new Date(date.getTime());
  end.setUTCHours(23, 59, 59, 999);
  return end;
};
