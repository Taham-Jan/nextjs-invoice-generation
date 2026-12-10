"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText, Plus, Search } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type Column } from "@/components/shared/data-table";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSession } from "@/components/providers/session-provider";
import { useFormat } from "@/lib/hooks/use-format";
import apiClient from "@/lib/api/client";
import type { CustomerDto, InvoiceDto, Pagination as PaginationType } from "@/lib/types";

export default function InvoicesPage() {
  const { can } = useSession();
  const { moneyWithSymbol, date } = useFormat();
  const router = useRouter();

  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [status, setStatus] = useState("all");
  const [customerId, setCustomerId] = useState("all");
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ["invoices", { deferredSearch, status, customerId, page }],
    queryFn: () =>
      apiClient.get<{ invoices: InvoiceDto[]; pagination: PaginationType }>("/invoices", {
        search: deferredSearch || undefined,
        status: status === "all" ? undefined : status,
        customerId: customerId === "all" ? undefined : customerId,
        page,
        limit: 10,
      }),
  });

  const customersQuery = useQuery({
    queryKey: ["customers", "filter"],
    queryFn: () =>
      apiClient
        .get<{ customers: CustomerDto[] }>("/customers", { active: "true", limit: 100 })
        .then((result) => result.customers),
  });

  const columns: Column<InvoiceDto>[] = useMemo(
    () => [
      {
        key: "number",
        header: "Invoice",
        render: (invoice) => (
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-medium mono-numeric">{invoice.formattedNumber}</p>
              <p className="text-xs text-muted-foreground">{date(invoice.invoiceDate)}</p>
            </div>
          </div>
        ),
      },
      {
        key: "customer",
        header: "Customer",
        render: (invoice) => (
          <span className="block max-w-48 truncate text-muted-foreground">
            {invoice.customerSnapshot.name}
          </span>
        ),
      },
      {
        key: "items",
        header: "Items",
        align: "right",
        render: (invoice) => (
          <span className="text-muted-foreground">{invoice.lineItems.length}</span>
        ),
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
    ],
    [date, moneyWithSymbol]
  );

  const hasFilters = Boolean(search) || status !== "all" || customerId !== "all";

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Revenue"
        title="Invoices"
        description="Issue, review, and void invoices. Totals are always recalculated on the server."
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

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1 lg:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search number or customer…"
            className="pl-9"
            aria-label="Search invoices"
          />
        </div>

        <Select
          value={status}
          onValueChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full lg:w-40" aria-label="Filter by status">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="issued">Issued</SelectItem>
            <SelectItem value="void">Void</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={customerId}
          onValueChange={(value) => {
            setCustomerId(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full lg:w-56" aria-label="Filter by customer">
            <SelectValue placeholder="Customer" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All customers</SelectItem>
            {(customersQuery.data ?? []).map((customer) => (
              <SelectItem key={customer._id} value={customer._id}>
                {customer.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {hasFilters ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("");
              setStatus("all");
              setCustomerId("all");
              setPage(1);
            }}
          >
            Clear filters
          </Button>
        ) : null}
      </div>

      <DataTable
        columns={columns}
        rows={query.data?.invoices ?? []}
        getRowId={(invoice) => invoice._id}
        isLoading={query.isLoading}
        onRowClick={(invoice) => router.push(`/invoices/${invoice._id}`)}
        empty={
          <EmptyState
            icon={FileText}
            title={hasFilters ? "No invoices match these filters" : "No invoices yet"}
            description={
              hasFilters
                ? "Adjust the search or filters to see more results."
                : "Issue your first invoice to start tracking revenue."
            }
            action={
              can("invoice:create") && !hasFilters ? (
                <Button asChild size="sm">
                  <Link href="/invoices/new">Create invoice</Link>
                </Button>
              ) : undefined
            }
          />
        }
      />

      {query.data ? (
        <Pagination
          page={query.data.pagination.page}
          totalPages={query.data.pagination.totalPages}
          total={query.data.pagination.total}
          limit={query.data.pagination.limit}
          onPageChange={setPage}
        />
      ) : null}
    </div>
  );
}
