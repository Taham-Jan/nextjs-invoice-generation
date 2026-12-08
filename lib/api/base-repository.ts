import { Model, Document, Types, UpdateQuery } from "mongoose";

export interface BaseDocument extends Document {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export interface SoftDeletable {
  isActive: boolean;
}

export class BaseRepository<T extends BaseDocument> {
  constructor(protected model: Model<T>) {}

  async findAll(activeOnly?: boolean): Promise<T[]> {
    const filter: any = activeOnly ? { isActive: true } : {};
    return this.model.find(filter).sort({ name: 1 }).lean().exec() as Promise<T[]>;
  }

  async findById(id: string | Types.ObjectId): Promise<T | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return this.model.findById(id).lean().exec() as Promise<T | null>;
  }

  async findOne(filter: any): Promise<T | null> {
    return this.model.findOne(filter).lean().exec() as Promise<T | null>;
  }

  async create(data: Partial<T>): Promise<T> {
    const document = new this.model(data);
    return document.save() as Promise<T>;
  }

  async update(id: string | Types.ObjectId, data: UpdateQuery<T>): Promise<T | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return this.model
      .findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true })
      .lean()
      .exec() as Promise<T | null>;
  }

  async softDelete(id: string | Types.ObjectId): Promise<T | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return this.model
      .findByIdAndUpdate(id, { $set: { isActive: false } as UpdateQuery<T> }, { new: true })
      .lean()
      .exec() as Promise<T | null>;
  }

  async hardDelete(id: string | Types.ObjectId): Promise<boolean> {
    if (!Types.ObjectId.isValid(id)) return false;
    const result = await this.model.findByIdAndDelete(id).exec();
    return result !== null;
  }

  async count(filter: any = {}): Promise<number> {
    return this.model.countDocuments(filter).exec();
  }
}
