import Docxtemplater from "docxtemplater";
import PizZip from "pizzip";
import fs from "node:fs";
import path from "node:path";
import { formatDate } from "@/lib/utils/date";

interface LineItem {
  srNo: number;
  description: string;
  quantity: number;
  rate: number;
  valueExcludingTax: number;
  salesTax: number;
  valueIncludingTax: number;
  gstPercent: number;
}

interface CompanySnapshot {
  name: string;
  address: string;
  salesTaxRegistrationNo: string;
  ntn: string;
}

export interface InvoiceDocumentData {
  invoiceNumber: number;
  invoiceDate: Date;
  companySnapshot: CompanySnapshot;
  lineItems: LineItem[];
  subtotal: number;
  totalSalesTax: number;
  grandTotal: number;
  grandTotalInWords: string;
}

const formatAmount = (amount: number) => Math.round(amount).toLocaleString("en-PK");

export const generateInvoiceDocx = async (invoice: InvoiceDocumentData): Promise<Buffer> => {
  const templatePath = path.join(process.cwd(), "public", "templates", "invoice_template.docx");
  const template = fs.readFileSync(templatePath);
  const document = new Docxtemplater(new PizZip(template), {
    paragraphLoop: true,
    linebreaks: true,
  });

  document.render({
    companyHeader: "CHEM EXPERT INDUSTRIES",
    companyAddress: "Office no. 215, 2nd Floor Panorama center. Fatima Jinnah Road Saddar, Karachi",
    companyEmail: "chemexpertindustry92@gmail.com",
    companySalesTax: "32-77-8762-917-79",
    companyNTN: "9361436-5",
    invoiceNumber: invoice.invoiceNumber,
    invoiceDate: formatDate(invoice.invoiceDate),
    billToName: invoice.companySnapshot.name,
    billToAddress: invoice.companySnapshot.address,
    billToSalesTax: invoice.companySnapshot.salesTaxRegistrationNo,
    billToNTN: invoice.companySnapshot.ntn,
    gstPercent: invoice.lineItems[0]?.gstPercent ?? 18,
    lineItems: invoice.lineItems.map((item) => ({
      srNo: item.srNo,
      description: item.description,
      quantity: item.quantity,
      rate: formatAmount(item.rate),
      valueExcludingTax: formatAmount(item.valueExcludingTax),
      salesTax: formatAmount(item.salesTax),
      valueIncludingTax: formatAmount(item.valueIncludingTax),
    })),
    subtotal: formatAmount(invoice.subtotal),
    totalSalesTax: formatAmount(invoice.totalSalesTax),
    grandTotal: formatAmount(invoice.grandTotal),
    grandTotalInWords: invoice.grandTotalInWords.toLocaleUpperCase(),
  });

  return document.getZip().generate({ type: "nodebuffer", compression: "DEFLATE" });
};
