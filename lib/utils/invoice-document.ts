import type { RenderedDocument } from "@/lib/services/template-service";

const INVOICE_TYPOGRAPHY_STYLES = `<style data-invoice-typography>
@font-face {
  font-family: "Manrope";
  font-style: normal;
  font-weight: 200 800;
  font-display: swap;
  src: url("/fonts/manrope-latin-ext.woff2") format("woff2");
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF;
}
@font-face {
  font-family: "Manrope";
  font-style: normal;
  font-weight: 200 800;
  font-display: swap;
  src: url("/fonts/manrope-latin.woff2") format("woff2");
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
}
@font-face {
  font-family: "Instrument Serif";
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url("/fonts/instrument-serif-latin-ext.woff2") format("woff2");
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF;
}
@font-face {
  font-family: "Instrument Serif";
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url("/fonts/instrument-serif-latin.woff2") format("woff2");
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
}
html, body {
  font-family: "Manrope", Arial, Helvetica, sans-serif !important;
  font-variant-numeric: lining-nums tabular-nums;
}
h1, h2, .invoice-title {
  font-family: "Instrument Serif", Georgia, "Times New Roman", serif !important;
  font-weight: 400 !important;
  letter-spacing: -0.025em;
}
.invoice-number { font-family: "Manrope", Arial, Helvetica, sans-serif; font-weight: 500; font-variant-numeric: lining-nums tabular-nums; }
.invoice-items th { font-weight: 500; }
.invoice-items { width: 100%; table-layout: fixed; }
.invoice-items th, .invoice-items td { white-space: nowrap; overflow-wrap: normal; word-break: normal; }
.invoice-items th, .invoice-items td { padding: 6px !important; }
.invoice-items th { white-space: normal; }
.invoice-items th:nth-child(1), .invoice-items td:nth-child(1) { width: 5%; }
.invoice-items th:nth-child(2), .invoice-items td:nth-child(2) { width: 38%; white-space: normal; overflow-wrap: break-word; }
.invoice-items th:nth-child(3), .invoice-items td:nth-child(3) { width: 8%; }
.invoice-items th:nth-child(4), .invoice-items td:nth-child(4) { width: 15%; }
.invoice-items th:nth-child(5), .invoice-items td:nth-child(5) { width: 14%; }
.invoice-items th:nth-child(6), .invoice-items td:nth-child(6) { width: 20%; }
.invoice-amount { font-weight: 500; font-variant-numeric: lining-nums tabular-nums; }
.invoice-total { font-family: "Manrope", Arial, Helvetica, sans-serif; font-weight: 700; font-variant-numeric: lining-nums tabular-nums; }
</style>`;

const PRINT_STYLES = `<style data-invoice-print-styles>
@page { size: A4; margin: 14mm; }
@media print {
  html, body { margin: 0 !important; background: #fff !important; }
  body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  table { max-width: 100%; }
  thead { display: table-header-group; }
  tfoot { display: table-footer-group; }
  tr, img { break-inside: avoid; page-break-inside: avoid; }
  img { max-width: 100% !important; height: auto !important; object-fit: contain; }
  .invoice-items th, .invoice-items td { overflow-wrap: normal; word-break: normal; }
  .invoice-items td:nth-child(2) { overflow-wrap: break-word; }
  .no-print { display: none !important; }
}
</style>`;

/**
 * Wrap a rendered invoice document fragment in a complete HTML page and inject
 * the template stylesheet once. Used by the print view and the invoice viewer.
 */
export function composeInvoiceDocument(document: RenderedDocument): string {
  const style = `<style>${document.css}</style>${INVOICE_TYPOGRAPHY_STYLES}${PRINT_STYLES}`;
  if (/<html[\s>]/i.test(document.html)) {
    if (/<\/head>/i.test(document.html)) {
      const withStyles = document.html.replace(/<\/head>/i, `${style}</head>`);
      return /<meta\s+[^>]*charset=/i.test(withStyles)
        ? withStyles
        : withStyles.replace(/<head\b[^>]*>/i, '$&<meta charset="utf-8" />');
    }
    return document.html.replace(
      /<html\b[^>]*>/i,
      `$&<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />${style}</head>`
    );
  }
  return `<!doctype html><html><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />${style}</head><body>${document.html}</body></html>`;
}
