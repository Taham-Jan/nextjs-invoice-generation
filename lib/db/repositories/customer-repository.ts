import Customer, { type ICustomer } from "@/lib/db/models/customer";
import { Types } from "mongoose";

export interface ListOptions {
  activeOnly?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}

export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function findAllCustomers(
  tenantId: string,
  options: ListOptions = {}
): Promise<Paginated<ICustomer>> {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(200, Math.max(1, options.limit ?? 50));
  const filter: Record<string, unknown> = { tenantId };
  if (options.activeOnly) filter.isActive = true;
  if (options.search) {
    filter.$or = [
      { name: { $regex: escapeRegex(options.search), $options: "i" } },
      { address: { $regex: escapeRegex(options.search), $options: "i" } },
    ];
  }

  const [data, total] = await Promise.all([
    Customer.find(filter).sort({ name: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    Customer.countDocuments(filter),
  ]);

  return { data, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function findCustomerById(
  tenantId: string,
  id: string
): Promise<ICustomer | null> {
  if (!Types.ObjectId.isValid(id)) return null;
  return Customer.findOne({ _id: id, tenantId }).lean();
}

export async function createCustomer(
  tenantId: string,
  data: Partial<ICustomer>
): Promise<ICustomer> {
  const document = await Customer.create({ ...data, tenantId });
  return document.toObject();
}

export async function updateCustomer(
  tenantId: string,
  id: string,
  data: Partial<ICustomer>
): Promise<ICustomer | null> {
  if (!Types.ObjectId.isValid(id)) return null;
  return Customer.findOneAndUpdate(
    { _id: id, tenantId },
    { $set: data },
    { returnDocument: "after", runValidators: true }
  ).lean();
}

export async function deactivateCustomer(
  tenantId: string,
  id: string
): Promise<ICustomer | null> {
  if (!Types.ObjectId.isValid(id)) return null;
  return Customer.findOneAndUpdate(
    { _id: id, tenantId },
    { $set: { isActive: false } },
    { returnDocument: "after" }
  ).lean();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
