"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { FormDesigner } from "@/components/settings/form-designer";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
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

export default function AdminFormSettingsPage() {
  const { can } = useSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["form", "invoice", "platform"],
    queryFn: () => apiClient.get<FormResponse>("/admin/forms/invoice"),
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

      {query.isLoading || !data ? (
        <div className="rounded-xl border bg-card py-16">
          <LoadingSpinner text="Loading platform form…" />
        </div>
      ) : (
        <FormDesigner
          key={data.form.id ?? "default"}
          initial={data.form.definition}
          initialName={data.form.name}
          onSave={save}
          readOnly={!can("platform:write")}
        />
      )}
    </div>
  );
}
