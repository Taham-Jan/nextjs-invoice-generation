import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IPriceHistory {
  rate: number;
  effectiveDate: Date;
}

export interface IProduct extends Document {
  _id: Types.ObjectId;
  tenantId: Types.ObjectId;
  name: string;
  description?: string;
  rate: number;
  gstPercent: number;
  priceHistory: IPriceHistory[];
  customFields: Record<string, unknown>;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ProductSchema = new Schema<IProduct>(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
      minlength: [1, "Product name cannot be empty"],
      maxlength: 200,
    },
    description: { type: String, trim: true, maxlength: 1000 },
    rate: {
      type: Number,
      required: [true, "Rate is required"],
      min: [0, "Rate cannot be negative"],
    },
    gstPercent: {
      type: Number,
      default: 0,
      min: [0, "Tax percent cannot be negative"],
      max: [100, "Tax percent cannot exceed 100"],
    },
    isActive: { type: Boolean, default: true, index: true },
    priceHistory: [
      {
        rate: { type: Number, required: true, min: 0 },
        effectiveDate: { type: Date, required: true },
      },
    ],
    customFields: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

ProductSchema.index({ tenantId: 1, name: 1 }, { unique: true });
ProductSchema.index({ tenantId: 1, isActive: 1, name: 1 });

const Product = mongoose.models.Product || mongoose.model<IProduct>("Product", ProductSchema);

export default Product;
