import mongoose, { Schema, Document, Types } from "mongoose";

/**
 * Line item interface
 */
export interface ILineItem {
  srNo: number;
  productId: Types.ObjectId;
  description: string;
  quantity: number;
  rate: number;
  valueExcludingTax: number;
  salesTax: number;
  valueIncludingTax: number;
  gstPercent: number;
}

/**
 * Company snapshot interface for historical data
 */
export interface ICompanySnapshot {
  name: string;
  address: string;
  salesTaxRegistrationNo: string;
  ntn: string;
}

/**
 * Invoice interface for TypeScript
 */
export interface IInvoice extends Document {
  _id: Types.ObjectId;
  invoiceNumber: number;
  invoiceDate: Date;
  company: Types.ObjectId;
  companySnapshot: ICompanySnapshot;
  lineItems: ILineItem[];
  subtotal: number;
  totalSalesTax: number;
  grandTotal: number;
  grandTotalInWords: string;
  generatedFilePath?: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Invoice schema with line items, company snapshot, and indexes
 */
const InvoiceSchema = new Schema<IInvoice>(
  {
    invoiceNumber: {
      type: Number,
      required: [true, "Invoice number is required"],
    },
    invoiceDate: {
      type: Date,
      required: [true, "Invoice date is required"],
    },
    company: {
      type: Schema.Types.ObjectId,
      ref: "Company",
      required: [true, "Company is required"],
    },
    companySnapshot: {
      name: {
        type: String,
        required: [true, "Company name is required in snapshot"],
      },
      address: {
        type: String,
        required: [true, "Company address is required in snapshot"],
      },
      salesTaxRegistrationNo: {
        type: String,
        required: [true, "Sales tax registration number is required in snapshot"],
      },
      ntn: {
        type: String,
        required: [true, "NTN is required in snapshot"],
      },
    },
    lineItems: [
      {
        srNo: {
          type: Number,
          required: [true, "Serial number is required"],
        },
        productId: {
          type: Schema.Types.ObjectId,
          ref: "Product",
          required: [true, "Product ID is required"],
        },
        description: {
          type: String,
          required: [true, "Description is required"],
        },
        quantity: {
          type: Number,
          required: [true, "Quantity is required"],
          min: [1, "Quantity must be at least 1"],
        },
        rate: {
          type: Number,
          required: [true, "Rate is required"],
          min: [0, "Rate cannot be negative"],
        },
        valueExcludingTax: {
          type: Number,
          required: [true, "Value excluding tax is required"],
        },
        salesTax: {
          type: Number,
          required: [true, "Sales tax is required"],
        },
        valueIncludingTax: {
          type: Number,
          required: [true, "Value including tax is required"],
        },
        gstPercent: {
          type: Number,
          required: [true, "GST percent is required"],
        },
      },
    ],
    subtotal: {
      type: Number,
      required: [true, "Subtotal is required"],
    },
    totalSalesTax: {
      type: Number,
      required: [true, "Total sales tax is required"],
    },
    grandTotal: {
      type: Number,
      required: [true, "Grand total is required"],
    },
    grandTotalInWords: {
      type: String,
      required: [true, "Grand total in words is required"],
    },
    generatedFilePath: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for efficient querying
InvoiceSchema.index({ invoiceNumber: 1 }, { unique: true });
InvoiceSchema.index({ invoiceDate: -1 });
InvoiceSchema.index({ company: 1 });
InvoiceSchema.index({ createdAt: -1 });

// Prevent model recompilation in development (Next.js hot reload)
const Invoice = mongoose.models.Invoice || mongoose.model<IInvoice>("Invoice", InvoiceSchema);

export default Invoice;
