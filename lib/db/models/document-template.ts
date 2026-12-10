import mongoose, { Schema, type Document, type Types } from "mongoose";
import { DEFAULT_TEMPLATE_THEME, type TemplateTheme } from "@/lib/config/templates";

export interface IDocumentTemplate extends Document {
  _id: Types.ObjectId;
  tenantId: Types.ObjectId | null;
  key: string;
  version: number;
  name: string;
  html: string;
  css: string;
  theme: TemplateTheme;
  isActive: boolean;
  createdBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const DocumentTemplateSchema = new Schema<IDocumentTemplate>(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", default: null, index: true },
    key: { type: String, required: true, trim: true, maxlength: 60, default: "invoice" },
    version: { type: Number, required: true, min: 1 },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    html: { type: String, required: true, maxlength: 200000 },
    css: { type: String, default: "", maxlength: 100000 },
    theme: {
      primaryColor: { type: String, default: DEFAULT_TEMPLATE_THEME.primaryColor },
      accentColor: { type: String, default: DEFAULT_TEMPLATE_THEME.accentColor },
      fontFamily: { type: String, default: DEFAULT_TEMPLATE_THEME.fontFamily },
    },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

DocumentTemplateSchema.index({ tenantId: 1, key: 1, version: 1 }, { unique: true });
DocumentTemplateSchema.index({ tenantId: 1, key: 1, isActive: 1 });

const DocumentTemplate =
  mongoose.models.DocumentTemplate ||
  mongoose.model<IDocumentTemplate>("DocumentTemplate", DocumentTemplateSchema);

export default DocumentTemplate;
