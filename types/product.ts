import { Types } from 'mongoose';

/**
 * Price history entry type
 * Tracks historical price changes for a product
 */
export interface PriceHistory {
  rate: number;
  effectiveDate: string;
}

/**
 * Product type for client-side use
 * Represents a product entity with all its properties
 */
export interface Product {
  _id: string;
  name: string;
  description?: string;
  rate: number;
  gstPercent: number;
  isActive: boolean;
  priceHistory: PriceHistory[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Product creation input type
 * Used when creating a new product
 */
export interface CreateProductInput {
  name: string;
  description?: string;
  rate: number;
  gstPercent?: number;
}

/**
 * Product update input type
 * All fields are optional for partial updates
 */
export interface UpdateProductInput {
  name?: string;
  description?: string;
  rate?: number;
  gstPercent?: number;
  isActive?: boolean;
}

/**
 * Price history entry for database
 */
export interface PriceHistoryDocument {
  rate: number;
  effectiveDate: Date;
}

/**
 * Product database document type
 * Used internally with MongoDB ObjectId
 */
export interface ProductDocument {
  _id: Types.ObjectId;
  name: string;
  description?: string;
  rate: number;
  gstPercent: number;
  isActive: boolean;
  priceHistory: PriceHistoryDocument[];
  createdAt: Date;
  updatedAt: Date;
}
