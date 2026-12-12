"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApiClientError } from "@/lib/api/client";
import { cn } from "@/lib/utils";

/**
 * Skeleton used while a page-level query is loading. It keeps the page
 * chrome (header, navigation) visible instead of flashing a full-screen
 * loader, and it never stays on screen after a failed request.
 */
export function LoadingPanel({
  label = "Loading…",
  rows = 3,
  className,
}: {
  label?: string;
  rows?: number;
  className?: string;
}) {
  return (
    <div
      className={cn("rounded-xl border bg-card p-6", className)}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="space-y-5">
        <div className="space-y-2">
          <div className="h-3.5 w-36 animate-pulse rounded-full bg-muted" />
          <div className="h-3 w-64 max-w-full animate-pulse rounded-full bg-muted/70" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: Math.max(2, rows) }).map((_, index) => (
            <div key={index} className="space-y-2 rounded-lg border bg-background/40 p-4">
              <div className="h-3 w-24 animate-pulse rounded-full bg-muted" />
              <div className="h-9 w-full animate-pulse rounded-md bg-muted/60" />
            </div>
          ))}
        </div>
        <div className="h-28 w-full animate-pulse rounded-lg bg-muted/50" />
      </div>
    </div>
  );
}

/**
 * Error state for page-level queries. Both the message and the retry action
 * matter: previously pages treated a failed request as "still loading" and
 * left users staring at an endless spinner.
 */
export function QueryError({
  title = "We couldn't load this page",
  error,
  onRetry,
  isRetrying = false,
  className,
}: {
  title?: string;
  error?: unknown;
  onRetry?: () => void;
  isRetrying?: boolean;
  className?: string;
}) {
  const message =
    error instanceof ApiClientError
      ? error.message
      : "Something went wrong while contacting the server. Please try again.";

  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-start gap-4 rounded-xl border border-destructive/25 bg-destructive/5 p-6 sm:flex-row sm:items-start",
        className
      )}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <p className="text-sm text-muted-foreground">{message}</p>
      </div>
      {onRetry ? (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          disabled={isRetrying}
          className="shrink-0"
        >
          <RefreshCw className={cn("mr-2 h-3.5 w-3.5", isRetrying && "animate-spin")} />
          {isRetrying ? "Retrying…" : "Retry"}
        </Button>
      ) : null}
    </div>
  );
}
