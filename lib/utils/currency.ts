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

/**
 * Round a monetary amount half away from zero without binary drift.
 *
 * `Math.round(value * 100) / 100` under-rounds values such as `1.005`
 * (which is stored as `1.00499999...`), losing a cent. Shifting through a
 * decimal string first (`1.005e2` -> `100.5`) restores the intended value.
 */
export const roundToDecimals = (value: number, decimals: number = 2): number => {
  if (!Number.isFinite(value)) return value;

  const shifted = Number(`${value}e${decimals}`);
  const scaled = Number.isFinite(shifted) ? shifted : value * 10 ** decimals;
  const rounded = Math.sign(scaled) * Math.round(Math.abs(scaled));

  return rounded / 10 ** decimals;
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

  const minorUnits = Math.round(amount * 100);
  const whole = Math.floor(minorUnits / 100);
  const fraction = minorUnits % 100;

  if (whole === 0 && fraction === 0) {
    return `Zero ${currencyUnit}`;
  }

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
