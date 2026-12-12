"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Field, FormError } from "@/components/shared/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiClient, ApiClientError } from "@/lib/api/client";
import { queryKeys } from "@/lib/query-keys";
import type { PlatformSettings, SecuritySettings } from "@/lib/config/settings";
import { useToast } from "@/hooks/use-toast";

interface SecurityDraft {
  passwordMinLength: string;
  maxLoginAttempts: string;
  lockoutMinutes: string;
}

function toDraft(security: SecuritySettings): SecurityDraft {
  return {
    passwordMinLength: String(security.passwordMinLength),
    maxLoginAttempts: String(security.maxLoginAttempts),
    lockoutMinutes: String(security.lockoutMinutes),
  };
}

export function SecuritySettingsPanel({
  security,
  readOnly,
}: {
  security: SecuritySettings;
  readOnly: boolean;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [draft, setDraft] = useState<SecurityDraft>(() => toDraft(security));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(toDraft(security));
    setError(null);
  }, [security]);

  const save = useMutation({
    mutationFn: () => {
      const value: SecuritySettings = {
        ...security,
        passwordMinLength: Number(draft.passwordMinLength),
        maxLoginAttempts: Number(draft.maxLoginAttempts),
        lockoutMinutes: Number(draft.lockoutMinutes),
      };

      return apiClient.put<{ settings: PlatformSettings }>("/admin/settings", {
        key: "security",
        value,
      });
    },
    onSuccess: ({ settings }) => {
      queryClient.setQueryData(queryKeys.settings.platform, settings);
      void queryClient.invalidateQueries({ queryKey: ["settings"] });
      toast({ title: "Security policy saved" });
      setError(null);
    },
    onError: (cause) => {
      setError(cause instanceof ApiClientError ? cause.message : "Could not save security policy.");
    },
  });

  function update(name: keyof SecurityDraft, value: string) {
    setDraft((current) => ({ ...current, [name]: value }));
  }

  return (
    <section className="rounded-xl border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Security policy</h2>
          <p className="mt-1 max-w-2xl text-xs text-muted-foreground">
            These platform-wide controls apply to password changes and login attempts. Company
            workspaces cannot override them.
          </p>
        </div>
        <span className="rounded-full border border-primary/20 bg-primary/5 px-2.5 py-1 text-[0.68rem] font-semibold text-primary">
          Platform controlled
        </span>
      </div>

      <form
        className="mt-5 space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          setError(null);
          save.mutate();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            label="Minimum password length"
            htmlFor="security-password-min-length"
            hint="12–128 characters. Applies to password changes."
          >
            <Input
              id="security-password-min-length"
              type="number"
              min={12}
              max={128}
              step={1}
              required
              value={draft.passwordMinLength}
              disabled={readOnly || save.isPending}
              onChange={(event) => update("passwordMinLength", event.target.value)}
              inputMode="numeric"
            />
          </Field>

          <Field
            label="Failed attempts before lockout"
            htmlFor="security-max-login-attempts"
            hint="3–20 failed login attempts."
          >
            <Input
              id="security-max-login-attempts"
              type="number"
              min={3}
              max={20}
              step={1}
              required
              value={draft.maxLoginAttempts}
              disabled={readOnly || save.isPending}
              onChange={(event) => update("maxLoginAttempts", event.target.value)}
              inputMode="numeric"
            />
          </Field>

          <Field
            label="Lockout duration (minutes)"
            htmlFor="security-lockout-minutes"
            hint="1–1,440 minutes after the threshold is reached."
          >
            <Input
              id="security-lockout-minutes"
              type="number"
              min={1}
              max={1440}
              step={1}
              required
              value={draft.lockoutMinutes}
              disabled={readOnly || save.isPending}
              onChange={(event) => update("lockoutMinutes", event.target.value)}
              inputMode="numeric"
            />
          </Field>
        </div>

        <div className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
          Access-token, refresh-token, and absolute session lifetimes are managed through the
          server deployment environment. Saving this policy does not change or revoke existing
          sessions.
        </div>

        <FormError message={error} />

        {readOnly ? (
          <p className="text-xs text-muted-foreground">You need platform settings permission to edit this policy.</p>
        ) : (
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save security policy"}
          </Button>
        )}
      </form>
    </section>
  );
}
