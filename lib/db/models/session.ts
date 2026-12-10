import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface ISession extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  tenantId: Types.ObjectId | null;
  familyId: string;
  refreshTokenHash: string;
  userAgent?: string;
  ip?: string;
  expiresAt: Date;
  absoluteExpiresAt: Date;
  revokedAt?: Date | null;
  revokedReason?: string;
  replacedBy?: Types.ObjectId | null;
  lastUsedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const SessionSchema = new Schema<ISession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", default: null, index: true },
    familyId: { type: String, required: true, index: true },
    refreshTokenHash: { type: String, required: true },
    userAgent: { type: String, maxlength: 500 },
    ip: { type: String, maxlength: 100 },
    expiresAt: { type: Date, required: true },
    absoluteExpiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null, index: true },
    revokedReason: { type: String, maxlength: 200 },
    replacedBy: { type: Schema.Types.ObjectId, ref: "Session", default: null },
    lastUsedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

SessionSchema.index({ refreshTokenHash: 1 }, { unique: true });
SessionSchema.index({ userId: 1, revokedAt: 1 });
SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const Session = mongoose.models.Session || mongoose.model<ISession>("Session", SessionSchema);

export default Session;
