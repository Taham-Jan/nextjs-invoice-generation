import mongoose, { Schema, type Document, type Types } from "mongoose";

export type TenantStatus = "active" | "suspended" | "archived";

export interface ITenant extends Document {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  status: TenantStatus;
  suspendedAt?: Date | null;
  suspendedReason?: string;
  createdBy?: Types.ObjectId | null;
  lastActivityAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const TenantSchema = new Schema<ITenant>(
  {
    name: {
      type: String,
      required: [true, "Tenant name is required"],
      trim: true,
      minlength: [2, "Tenant name is too short"],
      maxlength: [120, "Tenant name is too long"],
    },
    slug: {
      type: String,
      required: [true, "Tenant slug is required"],
      trim: true,
      lowercase: true,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase letters, numbers and dashes"],
    },
    status: {
      type: String,
      enum: ["active", "suspended", "archived"],
      default: "active",
      index: true,
    },
    suspendedAt: { type: Date, default: null },
    suspendedReason: { type: String, trim: true, maxlength: 500 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    lastActivityAt: { type: Date, default: null },
  },
  { timestamps: true }
);

TenantSchema.index({ slug: 1 }, { unique: true });
TenantSchema.index({ status: 1, createdAt: -1 });

const Tenant = mongoose.models.Tenant || mongoose.model<ITenant>("Tenant", TenantSchema);

export default Tenant;
