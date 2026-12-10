"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ScrollText, Search } from "lucide-react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiClient } from "@/lib/api/client";
import type { AuditLogDto } from "@/lib/types";
import { cn } from "@/lib/utils";

interface AuditResponse {
  data: AuditLogDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

function relativeTime(value: string): string {
  const date = new Date(value);
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return date.toLocaleDateString();
}

function actionTone(action: string): string {
  if (action.includes("deleted") || action.includes("suspended") || action.includes("void")) {
    return "border-destructive/25 bg-destructive/5 text-destructive";
  }
  if (action.includes("created") || action.includes("reactivated")) {
    return "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
  }
  if (action.includes("updated") || action.includes("changed")) {
    return "border-sky-500/20 bg-sky-500/10 text-sky-700 dark:text-sky-400";
  }
  return "border-border bg-muted text-muted-foreground";
}

export function AuditLogTable({
  endpoint,
  showTenant = false,
}: {
  endpoint: string;
  showTenant?: boolean;
}) {
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ["audit", endpoint, { action, page }],
    queryFn: () =>
      apiClient.get<AuditResponse>(endpoint, {
        action: action.trim() || undefined,
        page,
        limit: 20,
      }),
  });

  const columns: Column<AuditLogDto>[] = useMemo(
    () => [
      {
        key: "action",
        header: "Action",
        render: (log) => (
          <div className="min-w-0">
            <span
              className={cn(
                "inline-flex rounded-full border px-2 py-0.5 font-mono text-[0.68rem] font-semibold",
                actionTone(log.action)
              )}
            >
              {log.action}
            </span>
            <p className="mt-1 text-xs text-muted-foreground">
              {log.targetType ? `${log.targetType}` : "—"}
              {log.targetId ? (
                <span className="font-mono"> · {log.targetId.slice(-8)}</span>
              ) : null}
            </p>
          </div>
        ),
      },
      {
        key: "actor",
        header: "Actor",
        render: (log) => (
          <div className="min-w-0">
            <p className="truncate text-xs font-medium">{log.actorEmail ?? "—"}</p>
            <p className="truncate text-[0.68rem] text-muted-foreground">
              {log.actorRole ?? "—"}
            </p>
          </div>
        ),
      },
      ...(showTenant
        ? [
            {
              key: "tenant",
              header: "Company",
              render: (log: AuditLogDto) => (
                <span className="font-mono text-[0.68rem] text-muted-foreground">
                  {log.tenantId ? log.tenantId.slice(-8) : "platform"}
                </span>
              ),
            } as Column<AuditLogDto>,
          ]
        : []),
      {
        key: "ip",
        header: "IP",
        render: (log) => (
          <span className="font-mono text-[0.68rem] text-muted-foreground">{log.ip ?? "—"}</span>
        ),
      },
      {
        key: "time",
        header: "When",
        align: "right",
        render: (log) => (
          <span
            className="text-xs text-muted-foreground"
            title={new Date(log.createdAt).toLocaleString()}
          >
            {relativeTime(log.createdAt)}
          </span>
        ),
      },
    ],
    [showTenant]
  );

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={action}
            onChange={(event) => setAction(event.target.value)}
            placeholder="Filter by exact action, e.g. user.created"
            className="pl-9"
            aria-label="Filter audit logs by action"
          />
        </div>
        {action ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setAction("");
              setPage(1);
            }}
          >
            Clear
          </Button>
        ) : null}
      </form>

      <DataTable
        columns={columns}
        rows={query.data?.data ?? []}
        getRowId={(log) => log._id}
        isLoading={query.isLoading}
        empty={
          <EmptyState
            icon={ScrollText}
            title={action ? "No matching audit events" : "No audit events yet"}
            description={
              action
                ? "Action names are matched exactly. Try a broader or corrected value."
                : "Security-relevant actions will appear here as they happen."
            }
          />
        }
      />

      {query.data && query.data.total > 0 ? (
        <Pagination
          page={query.data.page}
          totalPages={query.data.totalPages}
          total={query.data.total}
          limit={query.data.limit}
          onPageChange={setPage}
        />
      ) : null}
    </div>
  );
}
