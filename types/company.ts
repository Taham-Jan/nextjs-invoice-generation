import { Types } from 'mongoose';

/**
 * Company type for client-side use
 * Represents a company entity with all its properties
 */
export interface Company {
  _id: string;
  name: string;
  address: string;
  salesTaxRegistrationNo: string;
  ntn: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Company creation input type
 * Used when creating a new company
 */
export interface CreateCompanyInput {
  name: string;
  address: string;
  salesTaxRegistrationNo: string;
  ntn: string;
}

/**
 * Company update input type
 * All fields are optional for partial updates
 */
export interface UpdateCompanyInput {
  name?: string;
  address?: string;
  salesTaxRegistrationNo?: string;
  ntn?: string;
  isActive?: boolean;
}

/**
 * Company database document type
 * Used internally with MongoDB ObjectId
 */
export interface CompanyDocument {
  _id: Types.ObjectId;
  name: string;
  address: string;
  salesTaxRegistrationNo: string;
  ntn: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
