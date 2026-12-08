import mongoose, { Schema, Document, Types } from "mongoose";

/**
 * Company interface for TypeScript
 */
export interface ICompany extends Document {
  _id: Types.ObjectId;
  name: string;
  address: string;
  salesTaxRegistrationNo: string;
  ntn: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Company schema with validation and indexes
 */
const CompanySchema = new Schema<ICompany>(
  {
    name: {
      type: String,
      required: [true, "Company name is required"],
      trim: true,
      minlength: [1, "Company name cannot be empty"],
    },
    address: {
      type: String,
      required: [true, "Address is required"],
      trim: true,
      minlength: [1, "Address cannot be empty"],
    },
    salesTaxRegistrationNo: {
      type: String,
      required: [true, "Sales tax registration number is required"],
      trim: true,
      minlength: [1, "Sales tax registration number cannot be empty"],
    },
    ntn: {
      type: String,
      required: [true, "NTN is required"],
      trim: true,
      minlength: [1, "NTN cannot be empty"],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for efficient querying
CompanySchema.index({ name: 1 }, { unique: true });
CompanySchema.index({ isActive: 1 });

// Prevent model recompilation in development (Next.js hot reload)
const Company = mongoose.models.Company || mongoose.model<ICompany>("Company", CompanySchema);

export default Company;
