export const formatDate = (
  date: Date | string,
  format: "DD/MM/YYYY" | "YYYY-MM-DD" = "DD/MM/YYYY"
): string => {
  const d = typeof date === "string" ? new Date(date) : date;

  if (isNaN(d.getTime())) {
    throw new Error("Invalid date");
  }

  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();

  return format === "DD/MM/YYYY" ? `${day}/${month}/${year}` : `${year}-${month}-${day}`;
};

export const parseDate = (
  dateString: string,
  format: "DD/MM/YYYY" | "YYYY-MM-DD" = "DD/MM/YYYY"
): Date => {
  if (format === "DD/MM/YYYY") {
    const [day, month, year] = dateString.split("/").map(Number);
    return new Date(year, month - 1, day);
  }

  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day);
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
  return new Date(value);
};
