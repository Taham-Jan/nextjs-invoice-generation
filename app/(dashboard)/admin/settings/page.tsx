"use client";

import { useQuery } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { SettingsPanel } from "@/components/settings/settings-panel";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { useSession } from "@/components/providers/session-provider";
import apiClient from "@/lib/api/client";
import type { PlatformSettings } from "@/lib/config/settings";

export default function AdminSettingsPage() {
  const { can } = useSession();

  const query = useQuery({
    queryKey: ["settings", "platform"],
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

      {query.isLoading || !query.data ? (
        <div className="rounded-xl border bg-card py-16">
          <LoadingSpinner text="Loading platform settings…" />
        </div>
      ) : (
        <>
          <SettingsPanel
            settings={query.data}
            scope="platform"
            readOnly={!can("platform:write")}
          />

          {security ? (
            <section className="rounded-xl border border-dashed bg-card/60 p-5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="text-sm font-semibold">Security policy</h2>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Platform-controlled and not overridable by companies.
              </p>
              <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-3 lg:grid-cols-6">
                {[
                  ["Password min length", `${security.passwordMinLength}`],
                  ["Access token", `${security.accessTokenTtlSeconds}s`],
                  ["Refresh token", `${Math.round(security.refreshTokenTtlSeconds / 86400)}d`],
                  ["Absolute session", `${Math.round(security.sessionAbsoluteTtlSeconds / 86400)}d`],
                  ["Max login attempts", `${security.maxLoginAttempts}`],
                  ["Lockout", `${security.lockoutMinutes}m`],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg border bg-background/60 p-3">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="mono-numeric mt-1 font-semibold text-foreground">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
