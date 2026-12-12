"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Building2,
  FileText,
  Plus,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { DataTable, type Column } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { useSession } from "@/components/providers/session-provider";
import { useFormat } from "@/lib/hooks/use-format";
import apiClient from "@/lib/api/client";
import type {
  InvoiceDto,
  PlatformStatsDto,
  TenantStatsDto,
} from "@/lib/types";

export default function DashboardPage() {
  const { session, can } = useSession();
  const { money, moneyWithSymbol, dateOnly } = useFormat();
  const isSuperAdmin = session?.user.role === "super_admin";
  const hasTenant = Boolean(session?.user.tenantId);

  const tenantStats = useQuery({
    queryKey: ["stats", "tenant"],
    queryFn: () => apiClient.get<{ stats: TenantStatsDto }>("/stats").then((r) => r.stats),
    enabled: hasTenant,
  });

  const platformStats = useQuery({
    queryKey: ["stats", "platform"],
    queryFn: () =>
      apiClient.get<PlatformStatsDto>("/admin/stats").then((r) => r),
    enabled: isSuperAdmin && !hasTenant,
  });

  const recent = useQuery({
    queryKey: ["invoices", "recent"],
    queryFn: () =>
      apiClient
        .get<{ invoices: InvoiceDto[] }>("/invoices", { limit: 6, page: 1 })
        .then((r) => r.invoices),
    enabled: hasTenant,
  });

  const columns: Column<InvoiceDto>[] = [
    {
      key: "number",
      header: "Invoice",
      render: (invoice) => (
        <span className="font-medium mono-numeric">{invoice.formattedNumber}</span>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      render: (invoice) => (
        <span className="block max-w-44 truncate text-muted-foreground">
          {invoice.customerSnapshot.name}
        </span>
      ),
    },
    {
      key: "date",
      header: "Date",
      render: (invoice) => <span className="text-muted-foreground">{dateOnly(invoice.invoiceDate)}</span>,
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      render: (invoice) => (
        <span className="font-medium mono-numeric">{moneyWithSymbol(invoice.grandTotal)}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "right",
      render: (invoice) => <StatusBadge status={invoice.status} />,
    },
  ];

  if (isSuperAdmin && !hasTenant) {
    const stats = platformStats.data;
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Platform console"
          title="Operator overview"
          description="Monitor every workspace, manage companies, and keep the platform configuration healthy."
          actions={
            <Button asChild>
              <Link href="/admin">
                <Building2 className="mr-2 h-4 w-4" />
                Manage companies
              </Link>
            </Button>
          }
        />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Active companies"
            value={stats?.tenants.active ?? "—"}
            hint={`${stats?.tenants.total ?? 0} total · ${stats?.tenants.suspended ?? 0} suspended`}
            icon={Building2}
            tone="emerald"
          />
          <StatCard
            label="Platform users"
            value={stats?.users.total ?? "—"}
            hint="Across all workspaces"
            icon={Users}
          />
          <StatCard
            label="Issued invoices"
            value={stats?.invoices.issued ?? "—"}
            hint={`${stats?.revenue.invoicesThisMonth ?? 0} this month`}
            icon={FileText}
          />
          <StatCard
            label="Invoiced value"
            value={stats ? money(stats.revenue.total) : "—"}
            hint={`${stats ? money(stats.revenue.thisMonth) : "—"} this month`}
            icon={Wallet}
            tone="amber"
          />
        </div>

        <div className="rounded-xl border bg-card p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-semibold">Platform administration</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Create a company workspace, set platform-wide defaults, and review audit activity.
              </p>
            </div>
            <Button asChild variant="outline">
              <Link href="/admin/settings">
                Platform settings
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const stats = tenantStats.data;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={session?.user.tenantName ?? "Workspace"}
        title={`Welcome back, ${session?.user.name.split(" ")[0] ?? "there"}`}
        description="Here is how your invoicing workspace is performing right now."
        actions={
          can("invoice:create") ? (
            <Button asChild>
              <Link href="/invoices/new">
                <Plus className="mr-2 h-4 w-4" />
                New invoice
              </Link>
            </Button>
          ) : null
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Invoiced revenue"
          value={stats ? moneyWithSymbol(stats.revenue) : "—"}
          hint={`${stats?.issuedCount ?? 0} issued invoices`}
          icon={Wallet}
          tone="emerald"
        />
        <StatCard
          label="This month"
          value={stats ? moneyWithSymbol(stats.revenueThisMonth) : "—"}
          hint={`${stats?.invoiceCountThisMonth ?? 0} invoices dated this month`}
          icon={TrendingUp}
          tone="amber"
        />
        <StatCard
          label="Customers"
          value={stats?.customerCount ?? "—"}
          hint="Active billing profiles"
          icon={Users}
        />
        <StatCard
          label="Total invoices"
          value={stats?.invoiceCount ?? "—"}
          hint={`${stats?.voidCount ?? 0} voided`}
          icon={FileText}
        />
      </div>

      {stats && stats.monthly.length > 0 ? (
        <div className="rounded-xl border bg-card p-5">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Six-month invoicing trend</h2>
              <p className="text-xs text-muted-foreground">Issued invoice value by month</p>
            </div>
            <span className="text-xs font-medium text-muted-foreground">
              {moneyWithSymbol(stats.revenue)}
            </span>
          </div>
          <div className="flex h-36 items-end gap-2 sm:gap-3">
            {stats.monthly.map((month) => {
              const max = Math.max(...stats.monthly.map((row) => row.total), 1);
              const height = Math.max(6, Math.round((month.total / max) * 100));
              return (
                <div key={month.month} className="group flex flex-1 flex-col items-center gap-2">
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className="w-full rounded-t-md bg-gradient-to-t from-emerald-700/70 to-emerald-400 transition-[height] duration-300 ease-out group-hover:from-emerald-700 group-hover:to-emerald-300"
                      style={{ height: `${height}%` }}
                      title={`${month.month}: ${money(month.total)}`}
                    />
                  </div>
                  <span className="text-[0.62rem] font-medium text-muted-foreground">
                    {month.month.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Recent invoices</h2>
          <Button asChild variant="ghost" size="sm">
            <Link href="/invoices">
              View all
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
        <DataTable
          columns={columns}
          rows={recent.data ?? []}
          getRowId={(invoice) => invoice._id}
          isLoading={recent.isLoading}
          empty={
            <EmptyState
              icon={FileText}
              title="No invoices yet"
              description="Create your first invoice to start tracking revenue."
              action={
                can("invoice:create") ? (
                  <Button asChild size="sm">
                    <Link href="/invoices/new">Create invoice</Link>
                  </Button>
                ) : undefined
              }
            />
          }
        />
      </div>
    </div>
  );
}
