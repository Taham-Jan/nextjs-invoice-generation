import { Types } from "mongoose";
import Invoice, { IInvoice, ILineItem, ICompanySnapshot } from "../db/models/invoice";
import Company from "../db/models/company";
import Product from "../db/models/product";
import connectDB from "../db/connection";
import { getNextInvoiceNumber } from "./counter-service";
import { calculateLineItem, calculateInvoiceTotals } from "./calculation-service";
import { convertAmountToWords } from "@/lib/utils/currency";
import { ValidationError, NotFoundError, BusinessLogicError } from "@/lib/errors/api-errors";

export interface CreateLineItemInput {
  productId: string;
  quantity: number;
}

export interface CreateInvoiceInput {
  invoiceDate: Date;
  companyId: string;
  lineItems: CreateLineItemInput[];
}

export async function createInvoice(input: CreateInvoiceInput): Promise<IInvoice> {
  await connectDB();

  if (!input.companyId) {
    throw new ValidationError("Company ID is required");
  }

  if (!input.lineItems || input.lineItems.length === 0) {
    throw new ValidationError("At least one line item is required");
  }

  const invoiceNumber = await getNextInvoiceNumber();

  const company = await Company.findById(input.companyId);
  if (!company) {
    throw new NotFoundError("Company", input.companyId);
  }

  if (!company.isActive) {
    throw new BusinessLogicError("Cannot create invoice for inactive company");
  }

  const companySnapshot: ICompanySnapshot = {
    name: company.name,
    address: company.address,
    salesTaxRegistrationNo: company.salesTaxRegistrationNo,
    ntn: company.ntn,
  };

  const processedLineItems: ILineItem[] = [];

  for (let i = 0; i < input.lineItems.length; i++) {
    const lineItemInput = input.lineItems[i];

    if (!lineItemInput.productId) {
      throw new ValidationError(`Product ID is required for line item ${i + 1}`);
    }

    if (!lineItemInput.quantity || lineItemInput.quantity < 1) {
      throw new ValidationError(`Valid quantity is required for line item ${i + 1}`);
    }

    const product = await Product.findById(lineItemInput.productId);
    if (!product) {
      throw new NotFoundError("Product", lineItemInput.productId);
    }

    if (!product.isActive) {
      throw new BusinessLogicError(`Cannot add inactive product: ${product.name}`);
    }

    const calculations = calculateLineItem(
      lineItemInput.quantity,
      product.rate,
      product.gstPercent
    );

    const lineItem: ILineItem = {
      srNo: i + 1,
      productId: new Types.ObjectId(lineItemInput.productId),
      description: product.description || product.name,
      quantity: lineItemInput.quantity,
      rate: product.rate,
      valueExcludingTax: calculations.valueExcludingTax,
      salesTax: calculations.salesTax,
      valueIncludingTax: calculations.valueIncludingTax,
      gstPercent: product.gstPercent,
    };

    processedLineItems.push(lineItem);
  }

  const totals = calculateInvoiceTotals(processedLineItems);
  const grandTotalInWords = convertAmountToWords(totals.grandTotal) + " Only";

  const invoice = new Invoice({
    invoiceNumber,
    invoiceDate: input.invoiceDate,
    company: new Types.ObjectId(input.companyId),
    companySnapshot,
    lineItems: processedLineItems,
    subtotal: totals.subtotal,
    totalSalesTax: totals.totalSalesTax,
    grandTotal: totals.grandTotal,
    grandTotalInWords,
  });

  await invoice.save();

  return invoice;
}
