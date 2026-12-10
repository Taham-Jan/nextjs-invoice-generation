import { PageHeader } from "@/components/shared/page-header";
import { AuditLogTable } from "@/components/shared/audit-log-table";

export default function AdminAuditPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Platform"
        title="Platform audit"
        description="Cross-workspace security events, including tenant lifecycle changes and administrative actions."
      />
      <AuditLogTable endpoint="/admin/audit" showTenant />
    </div>
  );
}
