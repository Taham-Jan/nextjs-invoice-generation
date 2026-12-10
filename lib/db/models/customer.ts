import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface ICustomer extends Document {
  _id: Types.ObjectId;
  tenantId: Types.ObjectId;
  name: string;
  address: string;
  salesTaxRegistrationNo: string;
  ntn: string;
  email?: string;
  phone?: string;
  customFields: Record<string, unknown>;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CustomerSchema = new Schema<ICustomer>(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    name: {
      type: String,
      required: [true, "Customer name is required"],
      trim: true,
      minlength: [1, "Customer name cannot be empty"],
      maxlength: 200,
    },
    address: {
      type: String,
      required: [true, "Address is required"],
      trim: true,
      minlength: [1, "Address cannot be empty"],
      maxlength: 500,
    },
    salesTaxRegistrationNo: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },
    ntn: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 40 },
    customFields: { type: Schema.Types.Mixed, default: {} },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

CustomerSchema.index({ tenantId: 1, name: 1 }, { unique: true });
CustomerSchema.index({ tenantId: 1, isActive: 1, name: 1 });

const Customer = mongoose.models.Customer || mongoose.model<ICustomer>("Customer", CustomerSchema);

export default Customer;
