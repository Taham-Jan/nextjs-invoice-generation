import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IAuditLog extends Document {
  _id: Types.ObjectId;
  tenantId: Types.ObjectId | null;
  actorId: Types.ObjectId | null;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetType?: string;
  targetId?: string;
  ip?: string;
  userAgent?: string;
  requestId?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", default: null, index: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    actorEmail: { type: String, required: true, maxlength: 254 },
    actorRole: { type: String, required: true, maxlength: 40 },
    action: { type: String, required: true, maxlength: 80, index: true },
    targetType: { type: String, maxlength: 60 },
    targetId: { type: String, maxlength: 120 },
    ip: { type: String, maxlength: 100 },
    userAgent: { type: String, maxlength: 500 },
    requestId: { type: String, maxlength: 100 },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

AuditLogSchema.index({ tenantId: 1, createdAt: -1 });
AuditLogSchema.index({ action: 1, createdAt: -1 });

const AuditLog = mongoose.models.AuditLog || mongoose.model<IAuditLog>("AuditLog", AuditLogSchema);

export default AuditLog;
