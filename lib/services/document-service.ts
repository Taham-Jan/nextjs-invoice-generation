import PDFDocument from "pdfkit";
import { formatDate } from "@/lib/utils/date";

interface LineItem {
  srNo: number;
  description: string;
  quantity: number;
  rate: number;
  valueIncludingTax: number;
  gstPercent: number;
}

interface CompanySnapshot {
  name: string;
  address: string;
  salesTaxRegistrationNo: string;
  ntn: string;
}

interface Invoice {
  invoiceNumber: number;
  invoiceDate: Date;
  companySnapshot: CompanySnapshot;
  lineItems: LineItem[];
  subtotal: number;
  totalSalesTax: number;
  grandTotal: number;
  grandTotalInWords: string;
}

const formatCurrency = (amount: number) => `PKR ${amount.toLocaleString("en-PK", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})}`;

export const generateInvoicePdf = async (invoice: Invoice): Promise<Buffer> => {
  const document = new PDFDocument({ size: "A4", margin: 48, bufferPages: true });
  const chunks: Buffer[] = [];

  const output = new Promise<Buffer>((resolve, reject) => {
    document.on("data", (chunk: Buffer) => chunks.push(chunk));
    document.on("end", () => resolve(Buffer.concat(chunks)));
    document.on("error", reject);
  });

  const left = document.page.margins.left;
  const right = document.page.width - document.page.margins.right;
  const width = right - left;
  const columns = {
    number: left,
    description: left + 34,
    quantity: right - 218,
    rate: right - 164,
    tax: right - 105,
    total: right - 58,
  };

  document.info.Title = `Invoice ${invoice.invoiceNumber}`;
  document.info.Subject = "Invoice";
  document.font("Helvetica-Bold").fontSize(18).text("CHEM EXPERT INDUSTRIES", left, 48);
  document.font("Helvetica").fontSize(9).text(
    "Office no. 215, 2nd Floor Panorama center, Fatima Jinnah Road, Saddar, Karachi",
    left,
    74,
    { width }
  );
  document.text("chemexpertindustry92@gmail.com | NTN: 9361436-5", left, 88);
  document.moveTo(left, 108).lineTo(right, 108).strokeColor("#cbd5e1").stroke();

  document.font("Helvetica-Bold").fontSize(16).text(`INVOICE #${invoice.invoiceNumber}`, left, 124);
  document.font("Helvetica").fontSize(10);
  document.text(`Invoice date: ${formatDate(invoice.invoiceDate)}`, left, 150);
  document.text(`Bill to: ${invoice.companySnapshot.name}`, left, 168);
  document.text(invoice.companySnapshot.address, left, 184, { width });
  document.text(`Sales Tax Reg. No.: ${invoice.companySnapshot.salesTaxRegistrationNo}`, left, document.y + 2);
  document.text(`NTN: ${invoice.companySnapshot.ntn}`, left, document.y + 2);

  let y = document.y + 18;
  const drawTableHeader = () => {
    document.rect(left, y, width, 24).fill("#f1f5f9");
    document.fillColor("#0f172a").font("Helvetica-Bold").fontSize(8);
    document.text("#", columns.number + 4, y + 8, { width: 24 });
    document.text("DESCRIPTION", columns.description, y + 8, {
      width: columns.quantity - columns.description - 8,
    });
    document.text("QTY", columns.quantity, y + 8, { width: 45, align: "right" });
    document.text("RATE", columns.rate, y + 8, { width: 55, align: "right" });
    document.text("GST", columns.tax, y + 8, { width: 45, align: "right" });
    document.text("TOTAL", columns.total, y + 8, { width: right - columns.total, align: "right" });
    y += 24;
  };

  drawTableHeader();
  for (const item of invoice.lineItems) {
    const descriptionWidth = columns.quantity - columns.description - 8;
    const descriptionHeight = document.font("Helvetica").fontSize(8).heightOfString(item.description, {
      width: descriptionWidth,
    });
    const rowHeight = Math.max(26, descriptionHeight + 14);

    if (y + rowHeight > document.page.height - document.page.margins.bottom - 120) {
      document.addPage();
      y = document.page.margins.top;
      drawTableHeader();
    }

    document.font("Helvetica").fontSize(8).fillColor("#334155");
    document.text(String(item.srNo), columns.number + 4, y + 8, { width: 24 });
    document.text(item.description, columns.description, y + 7, { width: descriptionWidth });
    document.text(String(item.quantity), columns.quantity, y + 8, { width: 45, align: "right" });
    document.text(item.rate.toLocaleString("en-PK", { maximumFractionDigits: 2 }), columns.rate, y + 8, {
      width: 55,
      align: "right",
    });
    document.text(`${item.gstPercent}%`, columns.tax, y + 8, { width: 45, align: "right" });
    document.text(item.valueIncludingTax.toLocaleString("en-PK", { maximumFractionDigits: 2 }), columns.total, y + 8, {
      width: right - columns.total,
      align: "right",
    });
    y += rowHeight;
    document.moveTo(left, y).lineTo(right, y).strokeColor("#e2e8f0").stroke();
  }

  y += 18;
  const totals = [
    ["Subtotal", invoice.subtotal],
    ["Sales tax", invoice.totalSalesTax],
    ["Grand total", invoice.grandTotal],
  ] as const;
  for (const [label, amount] of totals) {
    document.font(label === "Grand total" ? "Helvetica-Bold" : "Helvetica").fontSize(10);
    document.text(label, right - 190, y, { width: 90 });
    document.text(formatCurrency(amount), right - 100, y, { width: 100, align: "right" });
    y += 18;
  }
  document.font("Helvetica").fontSize(9).text(
    `Amount in words: ${invoice.grandTotalInWords}`,
    left,
    y + 6,
    { width }
  );

  const pages = document.bufferedPageRange();
  for (let pageIndex = pages.start; pageIndex < pages.start + pages.count; pageIndex += 1) {
    document.switchToPage(pageIndex);
    document.font("Helvetica").fontSize(8).fillColor("#64748b").text(
      `Page ${pageIndex + 1} of ${pages.count}`,
      left,
      document.page.height - 34,
      { width, align: "right" }
    );
  }

  document.end();
  return output;
};