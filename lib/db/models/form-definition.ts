import mongoose, { Schema, type Document, type Types } from "mongoose";
import { FORM_KINDS, type FormKind } from "@/lib/config/forms";

export interface IFormDefinition extends Document {
  _id: Types.ObjectId;
  tenantId: Types.ObjectId | null;
  kind: FormKind;
  version: number;
  name: string;
  definition: Record<string, unknown>;
  isActive: boolean;
  createdBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const FormDefinitionSchema = new Schema<IFormDefinition>(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", default: null, index: true },
    kind: { type: String, enum: FORM_KINDS, required: true, index: true },
    version: { type: Number, required: true, min: 1 },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    definition: { type: Schema.Types.Mixed, required: true },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

FormDefinitionSchema.index({ tenantId: 1, kind: 1, version: 1 }, { unique: true });
FormDefinitionSchema.index({ tenantId: 1, kind: 1, isActive: 1 });

const FormDefinition =
  mongoose.models.FormDefinition ||
  mongoose.model<IFormDefinition>("FormDefinition", FormDefinitionSchema);

export default FormDefinition;
