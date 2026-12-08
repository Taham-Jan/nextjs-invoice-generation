import mongoose, { Schema, Document, Types } from "mongoose";

/**
 * Price history entry interface
 */
export interface IPriceHistory {
  rate: number;
  effectiveDate: Date;
}

/**
 * Product interface for TypeScript
 */
export interface IProduct extends Document {
  _id: Types.ObjectId;
  name: string;
  description?: string;
  rate: number;
  gstPercent: number;
  isActive: boolean;
  priceHistory: IPriceHistory[];
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Product schema with validation, price history, and indexes
 */
const ProductSchema = new Schema<IProduct>(
  {
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
      minlength: [1, "Product name cannot be empty"],
    },
    description: {
      type: String,
      trim: true,
    },
    rate: {
      type: Number,
      required: [true, "Rate is required"],
      min: [0.01, "Rate must be at least 0.01"],
    },
    gstPercent: {
      type: Number,
      default: 18,
      min: [0, "GST percent cannot be negative"],
      max: [100, "GST percent cannot exceed 100"],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    priceHistory: [
      {
        rate: {
          type: Number,
          required: true,
        },
        effectiveDate: {
          type: Date,
          required: true,
        },
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Indexes for efficient querying
ProductSchema.index({ name: 1 }, { unique: true });
ProductSchema.index({ isActive: 1 });

// Prevent model recompilation in development (Next.js hot reload)
const Product = mongoose.models.Product || mongoose.model<IProduct>("Product", ProductSchema);

export default Product;
