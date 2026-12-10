import { Loader2 } from "lucide-react";

export function LoadingScreen({ label = "Loading workspace" }: { label?: string }) {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-background"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-3 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
        <p className="text-sm font-medium">{label}…</p>
      </div>
    </div>
  );
}
