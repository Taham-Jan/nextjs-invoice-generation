"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { FormDesigner } from "@/components/settings/form-designer";
import { LoadingPanel, QueryError } from "@/components/shared/query-state";
import { useSession } from "@/components/providers/session-provider";
import { ApiClientError, apiClient } from "@/lib/api/client";
import type { InvoiceFormDefinition } from "@/lib/config/forms";
import { useToast } from "@/hooks/use-toast";
import { queryKeys } from "@/lib/query-keys";
import { invoiceFormSettingsResponseSchema } from "@/lib/validations/form-response-schema";

export default function InvoiceFormSettingsPage() {
  const { can } = useSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: queryKeys.invoiceForm.tenantSettingsResponse,
    queryFn: async () => {
      const response = await apiClient.get<unknown>("/forms/invoice");
      const parsed = invoiceFormSettingsResponseSchema.safeParse(response);
      if (!parsed.success) {
        throw new ApiClientError(
          "The invoice form response was incomplete. Please retry or contact support.",
          "INVALID_RESPONSE"
        );
      }
      return parsed.data;
    },
  });

  async function save(input: { name: string; definition: InvoiceFormDefinition }) {
    await apiClient.put("/forms/invoice", { kind: "invoice", ...input });
    toast({ title: "Form saved", description: "A new active version is now in use." });
    await queryClient.invalidateQueries({ queryKey: queryKeys.invoiceForm.root });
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
