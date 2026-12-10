"use client";

import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { SettingsPanel } from "@/components/settings/settings-panel";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { useSession } from "@/components/providers/session-provider";
import apiClient from "@/lib/api/client";
import type { PlatformSettings } from "@/lib/config/settings";

export default function SettingsPage() {
  const { can, session } = useSession();

  const query = useQuery({
    queryKey: ["settings", "tenant"],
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

      {query.isLoading || !query.data ? (
        <div className="rounded-xl border bg-card py-16">
          <LoadingSpinner text="Loading settings…" />
        </div>
      ) : (
        <SettingsPanel
          settings={query.data.settings}
          overriddenSections={query.data.overriddenSections}
          scope="tenant"
          readOnly={!can("settings:write")}
        />
      )}
    </div>
  );
}
