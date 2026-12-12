"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { History, LayoutTemplate } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { TemplateEditor, type TemplateEditorValue } from "@/components/settings/template-editor";
import { LoadingPanel, QueryError } from "@/components/shared/query-state";
import { useSession } from "@/components/providers/session-provider";
import { apiClient } from "@/lib/api/client";
import type { ActiveTemplate } from "@/lib/services/template-service";
import { useToast } from "@/hooks/use-toast";
import { useFormat } from "@/lib/hooks/use-format";

interface TemplateVersion {
  _id: string;
  version: number;
  name: string;
  isActive: boolean;
  createdAt: string;
}

interface TemplateResponse {
  template: ActiveTemplate;
  versions: TemplateVersion[];
}

export default function AdminTemplatePage() {
  const { can } = useSession();
  const { date } = useFormat();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["template", "invoice", "platform"],
    queryFn: () => apiClient.get<TemplateResponse>("/admin/templates/invoice"),
  });

  async function save(value: TemplateEditorValue) {
    await apiClient.put("/admin/templates/invoice", { key: "invoice", ...value });
    toast({
      title: "Platform template saved",
      description: "Workspaces without an override now use this version.",
    });
    await queryClient.invalidateQueries({ queryKey: ["template", "invoice", "platform"] });
  }

  const data = query.data;
  const readOnly = !can("platform:write");

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Platform"
        title="Default invoice template"
        description="This template applies to every workspace that has not published its own. Saving creates a new platform version."
      />

      {query.isLoading ? (
        <LoadingPanel label="Loading platform template…" rows={4} />
      ) : query.isError && !data ? (
        <QueryError
          title="Couldn't load the platform template"
          error={query.error}
          onRetry={() => void query.refetch()}
          isRetrying={query.isFetching}
        />
      ) : data ? (
        <>
          <TemplateEditor
            key={data.template.id ?? data.template.version}
            initial={{
              name: data.template.name,
              html: data.template.html,
              css: data.template.css,
              theme: data.template.theme,
            }}
            previewEndpoint="/admin/templates/invoice/preview"
            onSave={save}
            readOnly={readOnly}
          />

          <section className="rounded-xl border bg-card p-5">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <h2 className="text-sm font-semibold">Version history</h2>
            </div>
            <div className="mt-3 space-y-1.5">
              {data.versions.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No platform versions saved yet — the built-in default is in use.
                </p>
              ) : (
                data.versions.map((version) => (
                  <div
                    key={version._id}
                    className="flex items-center justify-between gap-3 rounded-lg border bg-background/50 px-3 py-2 text-sm"
                  >
                    <span className="flex items-center gap-2">
                      <LayoutTemplate className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                      <span className="font-medium">{version.name}</span>
                      <span className="text-xs text-muted-foreground">v{version.version}</span>
                    </span>
                    <span className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span>{date(version.createdAt)}</span>
                      {version.isActive ? (
                        <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 font-semibold text-emerald-700 dark:text-emerald-400">
                          Active
                        </span>
                      ) : null}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </>
      ) : (
        <QueryError title="No template returned" />
      )}
    </div>
  );
}
