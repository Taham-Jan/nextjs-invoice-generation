import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface ICounter extends Document {
  _id: Types.ObjectId;
  tenantId: Types.ObjectId;
  key: string;
  period: string;
  sequence: number;
  createdAt: Date;
  updatedAt: Date;
}

const CounterSchema = new Schema<ICounter>(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    key: { type: String, required: true, maxlength: 60 },
    period: { type: String, required: true, maxlength: 20, default: "all" },
    sequence: { type: Number, required: true, default: 0, min: 0 },
  },
  { timestamps: true }
);

CounterSchema.index({ tenantId: 1, key: 1, period: 1 }, { unique: true });

const Counter = mongoose.models.Counter || mongoose.model<ICounter>("Counter", CounterSchema);

export default Counter;
