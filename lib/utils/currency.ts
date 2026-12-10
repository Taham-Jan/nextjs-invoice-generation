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

export const convertAmountToWords = (amount: number, currencyUnit = "Rupees", subUnit = "Paisa"): string => {
  if (typeof amount !== "number" || isNaN(amount) || !isFinite(amount)) {
    return `Zero ${currencyUnit}`;
  }

  if (amount < 0) {
    return "Negative " + convertAmountToWords(Math.abs(amount), currencyUnit, subUnit);
  }

  if (amount === 0) {
    return `Zero ${currencyUnit}`;
  }

  const whole = Math.floor(amount);
  const fraction = Math.round((amount - whole) * 100);

  let result = "";

  if (whole > 0) {
    const wholeInWords = toWords(whole);
    result = wholeInWords.charAt(0).toUpperCase() + wholeInWords.slice(1) + ` ${currencyUnit}`;
  }

  if (fraction > 0) {
    const fractionInWords = toWords(fraction);
    result +=
      (result ? " and " : "") +
      fractionInWords.charAt(0).toUpperCase() +
      fractionInWords.slice(1) +
      ` ${subUnit}`;
  }

  return result;
};
