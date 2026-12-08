import { toWords } from "number-to-words";

export const formatCurrency = (value: number, decimals: number = 2): string => {
  return value.toFixed(decimals);
};

export const formatCurrencyWithCommas = (value: number): string => {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

export const roundToDecimals = (value: number, decimals: number = 2): number => {
  const multiplier = Math.pow(10, decimals);
  return Math.round(value * multiplier) / multiplier;
};

export const convertAmountToWords = (amount: number): string => {
  if (typeof amount !== "number" || isNaN(amount) || !isFinite(amount)) {
    return "Zero Rupees";
  }

  if (amount < 0) {
    return "Negative " + convertAmountToWords(Math.abs(amount));
  }

  if (amount === 0) {
    return "Zero Rupees";
  }

  const rupees = Math.floor(amount);
  const paisa = Math.round((amount - rupees) * 100);

  let result = "";

  if (rupees > 0) {
    const rupeesInWords = toWords(rupees);
    result = rupeesInWords.charAt(0).toUpperCase() + rupeesInWords.slice(1) + " Rupees";
  }

  if (paisa > 0) {
    const paisaInWords = toWords(paisa);
    result +=
      (result ? " and " : "") +
      paisaInWords.charAt(0).toUpperCase() +
      paisaInWords.slice(1) +
      " Paisa";
  }

  return result;
};
