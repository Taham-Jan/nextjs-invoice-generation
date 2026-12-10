import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  active:
    "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  issued:
    "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  suspended: "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  void: "border-border bg-muted text-muted-foreground",
  archived: "border-border bg-muted text-muted-foreground",
  pending: "border-sky-500/20 bg-sky-500/10 text-sky-700 dark:text-sky-400",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "capitalize tracking-wide",
        STATUS_STYLES[status] ?? "border-border bg-muted text-muted-foreground",
        className
      )}
    >
      {status}
    </Badge>
  );
}
