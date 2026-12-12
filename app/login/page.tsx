"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { CheckCircle2, FileText, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FormError } from "@/components/shared/field";
import { apiClient, ApiClientError } from "@/lib/api/client";

const appName = process.env.NEXT_PUBLIC_APP_NAME || "Invoice Studio";

function safeNext(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/";
  return value;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const signedOut = searchParams.get("signedOut") === "1";

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      // A stale token can survive a long-lived login tab. Refresh it first so
      // the first credential submission carries a matching cookie and header.
      await apiClient.get<null>("/auth/csrf");
      await apiClient.post("/auth/login", { email, password });
      // Drop any session/API cache from a previous user before navigating.
      queryClient.clear();
      router.replace(safeNext(searchParams.get("next")));
      router.refresh();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Unable to sign in. Please try again."
      );
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      {signedOut ? (
        <div
          className="flex items-start gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2.5 text-sm text-emerald-800 dark:text-emerald-300"
          role="status"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>You have been signed out securely.</span>
        </div>
      ) : null}
      <div className="space-y-2">
        <Field label="Work email" htmlFor="email" required>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@company.com"
              className="h-11 pl-9"
            />
          </div>
        </Field>
        <Field label="Password" htmlFor="password" required>
          <div className="relative">
            <LockKeyhole
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••••••"
              className="h-11 pl-9"
            />
          </div>
        </Field>
      </div>

      <FormError message={error} />

      <Button type="submit" className="h-11 w-full" disabled={submitting}>
        {submitting ? "Signing in…" : "Sign in"}
      </Button>

      <p className="text-center text-xs text-muted-foreground">
        Access is invitation-only. Contact your workspace administrator if you need an account.
      </p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="ink-surface relative hidden flex-col justify-between overflow-hidden p-12 lg:flex">
        <div className="absolute inset-0 canvas-texture opacity-40" aria-hidden="true" />
        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-300 to-emerald-500 text-emerald-950 shadow-lg shadow-emerald-900/40">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-lg font-semibold text-white">{appName}</span>
          </div>

          <div className="mt-20 max-w-lg space-y-5">
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-emerald-300/80">
              Multi-tenant invoicing
            </p>
            <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight text-white">
              Financial clarity,
              <br />
              without the noise.
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-white/60">
              Issue compliant invoices, keep every workspace isolated, and configure
              documents to match your brand — all from one secure console.
            </p>
          </div>
        </div>

        <div className="relative grid max-w-lg grid-cols-2 gap-4">
          {[
            { icon: ShieldCheck, title: "Tenant isolation", copy: "Strict server-side scoping" },
            { icon: LockKeyhole, title: "Hardened auth", copy: "Argon2id · rotating sessions" },
          ].map((item) => (
            <div key={item.title} className="rounded-xl border border-white/10 bg-white/5 p-4">
              <item.icon className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-white">{item.title}</p>
              <p className="mt-0.5 text-xs text-white/50">{item.copy}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-sm space-y-8">
          <div className="space-y-2 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </span>
            <h1 className="pt-2 text-2xl font-semibold tracking-tight">{appName}</h1>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-xl font-semibold tracking-tight">Welcome back</h2>
            <p className="text-sm text-muted-foreground">
              Sign in to your workspace to continue.
            </p>
          </div>

          <Suspense fallback={<div className="h-72" />}>
            <LoginForm />
          </Suspense>

          <p className="text-center text-[0.7rem] text-muted-foreground">
            <Link href="/login" className="hover:text-foreground">
              {appName}
            </Link>{" "}
            · Secured with rotating sessions and audit logging
          </p>
        </div>
      </section>
    </main>
  );
}
