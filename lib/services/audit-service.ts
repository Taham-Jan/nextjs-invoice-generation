import AuditLog from "@/lib/db/models/audit-log";
import type { Principal } from "@/lib/auth/session-service";
import { logger } from "@/lib/logger";

export interface AuditInput {
  tenantId?: string | null;
  actor: Pick<Principal, "userId" | "email" | "role"> | null;
  action: string;
  targetType?: string;
  targetId?: string;
  ip?: string;
  userAgent?: string;
  requestId?: string;
  metadata?: Record<string, unknown>;
}

/** Append-only audit log. Logging must never break the main operation. */
export async function writeAudit(input: AuditInput): Promise<void> {
  try {
    await AuditLog.create({
      tenantId: input.tenantId ?? null,
      actorId: input.actor?.userId ?? null,
      actorEmail: input.actor?.email ?? "anonymous",
      actorRole: input.actor?.role ?? "anonymous",
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      ip: input.ip?.slice(0, 100),
      userAgent: input.userAgent?.slice(0, 500),
      requestId: input.requestId?.slice(0, 100),
      metadata: input.metadata,
    });
  } catch (error) {
    logger.error("Failed to write audit log", {
      action: input.action,
      message: error instanceof Error ? error.message : "unknown",
    });
  }
}

export async function listAuditLogs(options: {
  tenantId?: string | null;
  page?: number;
  limit?: number;
  action?: string;
}) {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(1, options.limit ?? 25));
  const filter: Record<string, unknown> = {};
  if (options.tenantId) filter.tenantId = options.tenantId;
  if (options.action) filter.action = options.action;

  const [data, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  return { data, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
}
