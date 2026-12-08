import Product, { IProduct, IPriceHistory } from "../models/product";
import { BaseRepository } from "@/lib/api/base-repository";
import { Types } from "mongoose";

class ProductRepository extends BaseRepository<IProduct> {
  constructor() {
    super(Product);
  }

  async findByName(name: string): Promise<IProduct | null> {
    return this.findOne({ name } as any);
  }

  async createProduct(data: {
    name: string;
    description?: string;
    rate: number;
    gstPercent?: number;
  }): Promise<IProduct> {
    const priceHistory: IPriceHistory[] = [
      {
        rate: data.rate,
        effectiveDate: new Date(),
      },
    ];

    return this.create({ ...data, priceHistory } as any);
  }

  async updateProduct(
    id: string | Types.ObjectId,
    data: Partial<{
      name: string;
      description: string;
      rate: number;
      gstPercent: number;
      isActive: boolean;
    }>
  ): Promise<IProduct | null> {
    if (!Types.ObjectId.isValid(id)) return null;

    const updateData: any = { ...data };
    if (data.rate !== undefined) {
      const product = await Product.findById(id).exec();
      if (product && product.rate !== data.rate) {
        updateData.$push = {
          priceHistory: {
            rate: data.rate,
            effectiveDate: new Date(),
          },
        };
      }
    }

    return Product.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    })
      .lean()
      .exec() as Promise<IProduct | null>;
  }
}

export const productRepository = new ProductRepository();

export const findAllProducts = (activeOnly?: boolean) => productRepository.findAll(activeOnly);
export const findProductById = (id: string) => productRepository.findById(id);
export const findProductByName = (name: string) => productRepository.findByName(name);
export const createProduct = (data: any) => productRepository.createProduct(data);
export const updateProduct = (id: string, data: any) => productRepository.updateProduct(id, data);
export const deleteProduct = (id: string) => productRepository.softDelete(id);
export const hardDeleteProduct = (id: string) => productRepository.hardDelete(id);
