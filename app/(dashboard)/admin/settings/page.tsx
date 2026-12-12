"use client";

import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { SettingsPanel } from "@/components/settings/settings-panel";
import { SecuritySettingsPanel } from "@/components/settings/security-settings-panel";
import { LoadingPanel, QueryError } from "@/components/shared/query-state";
import { useSession } from "@/components/providers/session-provider";
import apiClient from "@/lib/api/client";
import type { PlatformSettings } from "@/lib/config/settings";
import { queryKeys } from "@/lib/query-keys";

export default function AdminSettingsPage() {
  const { can } = useSession();

  const query = useQuery({
    queryKey: queryKeys.settings.platform,
    queryFn: () =>
      apiClient
        .get<{ settings: PlatformSettings }>("/admin/settings")
        .then((result) => result.settings),
  });

  const security = query.data?.security;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Platform"
        title="Platform settings"
        description="These values are the defaults for every company workspace. Companies may override the business, branding, regional, tax, and invoice sections."
      />

      {query.isLoading ? (
        <LoadingPanel label="Loading platform settings…" rows={4} />
      ) : query.isError && !query.data ? (
        <QueryError
          title="Couldn't load platform settings"
          error={query.error}
          onRetry={() => void query.refetch()}
          isRetrying={query.isFetching}
        />
      ) : query.data ? (
        <>
          <SettingsPanel
            settings={query.data}
            scope="platform"
            readOnly={!can("platform:write")}
          />

          {security ? (
            <SecuritySettingsPanel security={security} readOnly={!can("platform:write")} />
          ) : null}
        </>
      ) : (
        <QueryError title="No settings returned" />
      )}
    </div>
  );
}
