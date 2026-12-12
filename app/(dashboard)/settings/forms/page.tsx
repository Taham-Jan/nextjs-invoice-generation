"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { FormDesigner } from "@/components/settings/form-designer";
import { LoadingPanel, QueryError } from "@/components/shared/query-state";
import { useSession } from "@/components/providers/session-provider";
import { apiClient } from "@/lib/api/client";
import type { InvoiceFormDefinition } from "@/lib/config/forms";
import { useToast } from "@/hooks/use-toast";

interface FormResponse {
  form: {
    id: string | null;
    version: number;
    name: string;
    definition: InvoiceFormDefinition;
    isDefault: boolean;
  };
  versions: Array<{ _id: string; version: number; name: string; isActive: boolean; createdAt: string }>;
}

export default function InvoiceFormSettingsPage() {
  const { can } = useSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["form", "invoice"],
    queryFn: () => apiClient.get<FormResponse>("/forms/invoice"),
  });

  async function save(input: { name: string; definition: InvoiceFormDefinition }) {
    await apiClient.put("/forms/invoice", { kind: "invoice", ...input });
    toast({ title: "Form saved", description: "A new active version is now in use." });
    await queryClient.invalidateQueries({ queryKey: ["form", "invoice"] });
  }

  const data = query.data;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Invoice configuration"
        title="Invoice form"
        description="Control which fields appear on new invoices, their labels, sections, and safe validation rules."
      />

      {query.isLoading ? (
        <LoadingPanel label="Loading form definition…" rows={4} />
      ) : query.isError && !data ? (
        <QueryError
          title="Couldn't load the invoice form"
          error={query.error}
          onRetry={() => void query.refetch()}
          isRetrying={query.isFetching}
        />
      ) : data ? (
        <FormDesigner
          key={data.form.id ?? "default"}
          initial={data.form.definition}
          initialName={data.form.name}
          onSave={save}
          readOnly={!can("form:write")}
        />
      ) : (
        <QueryError title="No form definition returned" />
      )}
    </div>
  );
}
