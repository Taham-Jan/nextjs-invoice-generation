import { PageHeader } from "@/components/shared/page-header";
import { AuditLogTable } from "@/components/shared/audit-log-table";

export default function AuditPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Security"
        title="Audit log"
        description="An append-only record of security-relevant activity in this workspace. Entries are never editable."
      />
      <AuditLogTable endpoint="/audit" />
    </div>
  );
}
