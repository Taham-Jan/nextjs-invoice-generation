"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { FormDesigner } from "@/components/settings/form-designer";
import { LoadingPanel, QueryError } from "@/components/shared/query-state";
import { useSession } from "@/components/providers/session-provider";
import { ApiClientError, apiClient } from "@/lib/api/client";
import type { InvoiceFormDefinition } from "@/lib/config/forms";
import { formDefinitionSchema } from "@/lib/validations/form-schema";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";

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

const formResponseSchema = z.object({
  form: z.object({
    id: z.string().nullable(),
    version: z.number().int().positive(),
    name: z.string().min(1),
    definition: formDefinitionSchema,
    isDefault: z.boolean(),
  }),
  versions: z.array(
    z.object({
      _id: z.string(),
      version: z.number().int().positive(),
      name: z.string(),
      isActive: z.boolean(),
      createdAt: z.string(),
    })
  ),
});

export default function AdminFormSettingsPage() {
  const { can } = useSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["form", "invoice", "platform"],
    queryFn: async () => {
      const response = await apiClient.get<unknown>("/admin/forms/invoice");
      const parsed = formResponseSchema.safeParse(response);
      if (!parsed.success) {
        throw new ApiClientError(
          "The platform form response was incomplete. Please retry or contact support.",
          "INVALID_RESPONSE"
        );
      }
      return parsed.data satisfies FormResponse;
    },
  });

  async function save(input: { name: string; definition: InvoiceFormDefinition }) {
    await apiClient.put("/admin/forms/invoice", { kind: "invoice", ...input });
    toast({
      title: "Platform form saved",
      description: "Workspaces without an override now use this form.",
    });
    await queryClient.invalidateQueries({ queryKey: ["form", "invoice", "platform"] });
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
