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

export default function AdminFormSettingsPage() {
  const { can } = useSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: queryKeys.invoiceForm.platformSettingsResponse,
    queryFn: async () => {
      const response = await apiClient.get<unknown>("/admin/forms/invoice");
      const parsed = invoiceFormSettingsResponseSchema.safeParse(response);
      if (!parsed.success) {
        throw new ApiClientError(
          "The platform form response was incomplete. Please retry or contact support.",
          "INVALID_RESPONSE"
        );
      }
      return parsed.data;
    },
  });

  async function save(input: { name: string; definition: InvoiceFormDefinition }) {
    await apiClient.put("/admin/forms/invoice", { kind: "invoice", ...input });
    toast({
      title: "Platform form saved",
      description: "Workspaces without an override now use this form.",
    });
    await queryClient.invalidateQueries({ queryKey: queryKeys.invoiceForm.root });
  }

  const data = query.data;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Platform"
        title="Default invoice form"
        description="This form definition is the baseline for all workspaces. Companies may override it unless you lock fields via policy later."
      />

      {query.isLoading ? (
        <LoadingPanel label="Loading platform form…" rows={4} />
      ) : query.isError ? (
        <QueryError
          title="Couldn't load the platform form"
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
          readOnly={!can("platform:write")}
        />
      ) : (
        <QueryError title="No form definition returned" />
      )}
    </div>
  );
}
