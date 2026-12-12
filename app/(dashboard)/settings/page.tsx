"use client";

import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { SettingsPanel } from "@/components/settings/settings-panel";
import { LoadingPanel, QueryError } from "@/components/shared/query-state";
import { useSession } from "@/components/providers/session-provider";
import apiClient from "@/lib/api/client";
import type { PlatformSettings } from "@/lib/config/settings";
import { queryKeys } from "@/lib/query-keys";

export default function SettingsPage() {
  const { can, session } = useSession();

  const query = useQuery({
    queryKey: queryKeys.settings.tenant.workspaceResponse,
    queryFn: () =>
      apiClient.get<{ settings: PlatformSettings; overriddenSections: string[] }>("/settings"),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Configuration"
        title="Workspace settings"
        description={`Resolve company details, branding, tax, and invoice rules. Sections you do not override inherit from the ${session?.app.name ?? "platform"} defaults.`}
      />

      {query.isLoading ? (
        <LoadingPanel label="Loading settings…" rows={4} />
      ) : query.isError && !query.data ? (
        <QueryError
          title="Couldn't load workspace settings"
          error={query.error}
          onRetry={() => void query.refetch()}
          isRetrying={query.isFetching}
        />
      ) : query.data ? (
        <SettingsPanel
          settings={query.data.settings}
          overriddenSections={query.data.overriddenSections}
          scope="tenant"
          readOnly={!can("settings:write")}
        />
      ) : (
        <QueryError title="No settings returned" />
      )}
    </div>
  );
}
