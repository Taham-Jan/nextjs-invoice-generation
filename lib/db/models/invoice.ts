import mongoose, { Schema, type Document, type Types } from "mongoose";

export type InvoiceStatus = "issued" | "void";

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

export interface ICustomerSnapshot {
  name: string;
  address: string;
  salesTaxRegistrationNo: string;
  ntn: string;
  email?: string;
  phone?: string;
}

export interface IInvoice extends Document {
  _id: Types.ObjectId;
  tenantId: Types.ObjectId;
  invoiceNumber: number;
  numberPeriod: string;
  formattedNumber: string;
  invoiceDate: Date;
  dueDate?: Date | null;
  customer: Types.ObjectId;
  customerSnapshot: ICustomerSnapshot;
  lineItems: ILineItem[];
  subtotal: number;
  totalSalesTax: number;
  grandTotal: number;
  grandTotalInWords: string;
  status: InvoiceStatus;
  reference?: string;
  notes?: string;
  terms?: string;
  customFields: Record<string, unknown>;
  publicToken?: string | null;
  templateSnapshot?: Record<string, unknown> | null;
  formSnapshot?: Record<string, unknown> | null;
  settingsSnapshot?: Record<string, unknown> | null;
  voidedAt?: Date | null;
  voidReason?: string;
  createdBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const InvoiceSchema = new Schema<IInvoice>(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    invoiceNumber: { type: Number, required: true },
    numberPeriod: { type: String, required: true, default: "all", maxlength: 20 },
    formattedNumber: { type: String, required: true, trim: true },
    invoiceDate: { type: Date, required: true },
    dueDate: { type: Date, default: null },
    customer: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
    customerSnapshot: {
      name: { type: String, required: true },
      address: { type: String, required: true },
      salesTaxRegistrationNo: { type: String, default: "" },
      ntn: { type: String, default: "" },
      email: { type: String },
      phone: { type: String },
    },
    lineItems: [
      {
        srNo: { type: Number, required: true },
        productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
        description: { type: String, required: true, maxlength: 1000 },
        quantity: { type: Number, required: true, min: 1 },
        rate: { type: Number, required: true, min: 0 },
        valueExcludingTax: { type: Number, required: true },
        salesTax: { type: Number, required: true },
        valueIncludingTax: { type: Number, required: true },
        gstPercent: { type: Number, required: true },
      },
    ],
    subtotal: { type: Number, required: true },
    totalSalesTax: { type: Number, required: true },
    grandTotal: { type: Number, required: true },
    grandTotalInWords: { type: String, required: true },
    status: {
      type: String,
      enum: ["issued", "void"],
      default: "issued",
      index: true,
    },
    reference: { type: String, maxlength: 100 },
    notes: { type: String, maxlength: 2000 },
    terms: { type: String, maxlength: 2000 },
    customFields: { type: Schema.Types.Mixed, default: {} },
    publicToken: { type: String, default: null },
    templateSnapshot: { type: Schema.Types.Mixed, default: null },
    formSnapshot: { type: Schema.Types.Mixed, default: null },
    settingsSnapshot: { type: Schema.Types.Mixed, default: null },
    voidedAt: { type: Date, default: null },
    voidReason: { type: String, maxlength: 500 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

InvoiceSchema.index(
  { tenantId: 1, numberPeriod: 1, invoiceNumber: 1 },
  { unique: true }
);
InvoiceSchema.index({ tenantId: 1, invoiceDate: -1, invoiceNumber: -1 });
InvoiceSchema.index({ tenantId: 1, customer: 1 });
InvoiceSchema.index({ publicToken: 1 }, { sparse: true });
InvoiceSchema.index({ tenantId: 1, createdAt: -1 });

const Invoice = mongoose.models.Invoice || mongoose.model<IInvoice>("Invoice", InvoiceSchema);

export default Invoice;
