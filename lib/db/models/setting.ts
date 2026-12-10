import mongoose, { Schema, type Document, type Types } from "mongoose";
import { SETTING_KEYS, type SettingKey } from "@/lib/config/settings";

export type SettingScope = "platform" | "tenant";

export interface ISetting extends Document {
  _id: Types.ObjectId;
  scope: SettingScope;
  tenantId: Types.ObjectId | null;
  key: SettingKey;
  value: unknown;
  updatedBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const SettingSchema = new Schema<ISetting>(
  {
    scope: { type: String, enum: ["platform", "tenant"], required: true, index: true },
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", default: null, index: true },
    key: { type: String, enum: SETTING_KEYS, required: true },
    value: { type: Schema.Types.Mixed, required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

SettingSchema.index({ scope: 1, tenantId: 1, key: 1 }, { unique: true });

const Setting = mongoose.models.Setting || mongoose.model<ISetting>("Setting", SettingSchema);

export default Setting;
