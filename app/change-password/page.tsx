"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, ShieldCheck } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FormError } from "@/components/shared/field";
import { useSession } from "@/components/providers/session-provider";
import { apiClient, ApiClientError } from "@/lib/api/client";

export default function ChangePasswordPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useSession();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }
    if (newPassword.length < 12) {
      setError("New password must be at least 12 characters.");
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.post("/auth/change-password", { currentPassword, newPassword });
      await queryClient.invalidateQueries({ queryKey: ["session"] });
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to update your password. Please try again."
      );
      setSubmitting(false);
    }
  }

  return (
    <main className="canvas-texture flex min-h-screen items-center justify-center bg-background px-5 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border bg-card p-7 shadow-[0_24px_60px_-30px_rgba(15,28,46,0.35)]">
        <div className="space-y-2">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="pt-2 text-xl font-semibold tracking-tight">Choose a new password</h1>
          <p className="text-sm text-muted-foreground">
            {session?.user.email
              ? `For security, ${session.user.email} must set a new password before continuing.`
              : "For security, you must set a new password before continuing."}
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <Field label="Current password" htmlFor="current" required>
            <Input
              id="current"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
            />
          </Field>
          <Field
            label="New password"
            htmlFor="new"
            required
            hint="At least 12 characters. Use a passphrase you do not reuse elsewhere."
          >
            <Input
              id="new"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              minLength={12}
              required
            />
          </Field>
          <Field label="Confirm new password" htmlFor="confirm" required>
            <Input
              id="confirm"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              minLength={12}
              required
            />
          </Field>

          <FormError message={error} />

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? "Updating…" : "Update password"}
          </Button>
        </form>

        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          Changing your password signs out every other active session.
        </p>
      </div>
    </main>
  );
}
