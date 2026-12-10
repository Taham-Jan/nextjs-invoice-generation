import Product, { type IProduct } from "@/lib/db/models/product";
import { Types } from "mongoose";
import type { ListOptions, Paginated } from "./customer-repository";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function findAllProducts(
  tenantId: string,
  options: ListOptions = {}
): Promise<Paginated<IProduct>> {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(200, Math.max(1, options.limit ?? 50));
  const filter: Record<string, unknown> = { tenantId };
  if (options.activeOnly) filter.isActive = true;
  if (options.search) {
    filter.$or = [
      { name: { $regex: escapeRegex(options.search), $options: "i" } },
      { description: { $regex: escapeRegex(options.search), $options: "i" } },
    ];
  }

  const [data, total] = await Promise.all([
    Product.find(filter).sort({ name: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);

  return { data, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function findProductById(
  tenantId: string,
  id: string
): Promise<IProduct | null> {
  if (!Types.ObjectId.isValid(id)) return null;
  return Product.findOne({ _id: id, tenantId }).lean();
}

export async function createProduct(
  tenantId: string,
  data: Partial<IProduct>
): Promise<IProduct> {
  const document = await Product.create({
    ...data,
    tenantId,
    priceHistory: [{ rate: data.rate ?? 0, effectiveDate: new Date() }],
  });
  return document.toObject();
}

export async function updateProduct(
  tenantId: string,
  id: string,
  data: Partial<IProduct>
): Promise<IProduct | null> {
  if (!Types.ObjectId.isValid(id)) return null;

  const update: Record<string, unknown> = { ...data };
  if (typeof data.rate === "number") {
    const existing = await Product.findOne({ _id: id, tenantId }).select("rate").lean();
    if (existing && existing.rate !== data.rate) {
      update.$push = { priceHistory: { rate: data.rate, effectiveDate: new Date() } };
    }
  }

  return Product.findOneAndUpdate({ _id: id, tenantId }, update, {
    returnDocument: "after",
    runValidators: true,
  }).lean();
}

export async function deactivateProduct(
  tenantId: string,
  id: string
): Promise<IProduct | null> {
  if (!Types.ObjectId.isValid(id)) return null;
  return Product.findOneAndUpdate(
    { _id: id, tenantId },
    { $set: { isActive: false } },
    { returnDocument: "after" }
  ).lean();
}

export async function findProductsByIds(
  tenantId: string,
  ids: string[]
): Promise<IProduct[]> {
  const valid = ids.filter((id) => Types.ObjectId.isValid(id));
  return Product.find({ _id: { $in: valid }, tenantId }).lean();
}
