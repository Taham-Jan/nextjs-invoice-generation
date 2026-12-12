import { describe, expect, it } from "vitest";
import { composeInvoiceDocument } from "@/lib/utils/invoice-document";
import type { RenderedDocument } from "@/lib/services/template-service";

function document(html: string): RenderedDocument {
  return {
    html,
    css: ".invoice { color: #123456; }",
    theme: { primaryColor: "#123456", accentColor: "#abcdef", fontFamily: "Arial, sans-serif" },
  };
}

describe("composeInvoiceDocument", () => {
  it("adds screen and print styles inside a complete document head", () => {
    const result = composeInvoiceDocument(
      document(
        '<!doctype html><html><head><meta charset="utf-8"></head><body><table><thead></thead></table></body></html>'
      )
    );

    expect(result).toContain(".invoice { color: #123456; }");
    expect(result).toContain("@page { size: A4; margin: 14mm; }");
    expect(result).toContain("thead { display: table-header-group; }");
    expect(result).toContain("</style></head>");
  });

  it("adds a UTF-8 head to a full template that has no head", () => {
    const result = composeInvoiceDocument(document("<html><body>فاتورة</body></html>"));

    expect(result).toContain('<head><meta charset="utf-8" />');
    expect(result).toContain("فاتورة");
    expect(result).toContain("break-inside: avoid");
  });

  it("wraps fragments in a complete printable HTML document", () => {
    const result = composeInvoiceDocument(document("<main>Invoice</main>"));

    expect(result).toMatch(/^<!doctype html><html><head>/i);
    expect(result).toContain("<main>Invoice</main>");
    expect(result).toContain("@media print {");
    expect(result).toContain("</body></html>");
  });

  it("self-hosts the invoice typefaces and aligns invoice figures for print", () => {
    const result = composeInvoiceDocument(
      document('<html><head></head><body><h1 class="invoice-title">INVOICE</h1></body></html>')
    );

    expect(result).toContain("/fonts/manrope-latin.woff2");
    expect(result).toContain("/fonts/instrument-serif-latin.woff2");
    expect(result).toContain('font-family: "Instrument Serif"');
    expect(result).toContain("font-variant-numeric: lining-nums tabular-nums");
    expect(result).toContain('<h1 class="invoice-title">INVOICE</h1>');
  });

  it("keeps item columns readable at print width", () => {
    const result = composeInvoiceDocument(document("<table class=\"invoice-items\"></table>"));

    expect(result).toContain(".invoice-items { width: 100%; table-layout: fixed; }");
    expect(result).toContain(".invoice-items th, .invoice-items td { padding: 6px !important; }");
    expect(result).toContain(".invoice-items th { white-space: normal; }");
    expect(result).toContain(".invoice-items th:nth-child(6), .invoice-items td:nth-child(6) { width: 20%; }");
    expect(result).not.toContain("th, td { overflow-wrap: anywhere; }");
  });
});
