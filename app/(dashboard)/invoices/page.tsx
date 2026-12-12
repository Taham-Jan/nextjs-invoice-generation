"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FileText, Filter, Plus, Search, X } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type Column } from "@/components/shared/data-table";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { QueryError } from "@/components/shared/query-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

type FilterKey = "search" | "status" | "customerId" | "startDate" | "endDate";

function InvoiceListLoading() {
  return (
    <div className="space-y-3" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading invoices…</span>
      {Array.from({ length: 5 }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="h-[5.25rem] animate-pulse rounded-xl border border-border bg-card md:h-16"
        />
      ))}
    </div>
  );
}

function InvoiceSummary({
  invoice,
  moneyWithSymbol,
  dateOnly,
}: {
  invoice: InvoiceDto;
  moneyWithSymbol: (value: number) => string;
  dateOnly: (value: string | Date) => string;
}) {
  return (
    <Link
      href={`/invoices/${invoice._id}`}
      aria-label={`View invoice ${invoice.formattedNumber} for ${invoice.customerSnapshot.name}`}
      className="group block rounded-xl border border-border bg-card px-4 py-3.5 text-foreground no-underline shadow-[0_1px_2px_rgb(17_26_44/0.04)] transition-[background-color,border-color,box-shadow] duration-150 hover:border-primary/30 hover:bg-card hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <span className="flex min-w-0 items-start justify-between gap-3">
        <span className="min-w-0">
          <span
            title={invoice.formattedNumber}
            className="block break-words text-sm font-semibold mono-numeric text-foreground"
          >
            {invoice.formattedNumber}
          </span>
          <span
            title={invoice.customerSnapshot.name}
            className="mt-0.5 block break-words text-sm text-muted-foreground"
          >
            {invoice.customerSnapshot.name}
          </span>
        </span>
        <span className="min-w-0 max-w-[55%] text-right">
          <span
            title={moneyWithSymbol(invoice.grandTotal)}
            className="block break-all text-sm font-semibold tabular-nums text-foreground"
          >
            {moneyWithSymbol(invoice.grandTotal)}
          </span>
          <span className="mt-1 block">
            <StatusBadge status={invoice.status} />
          </span>
        </span>
      </span>
      <span className="mt-3 flex items-center justify-between gap-2 border-t border-border/70 pt-2.5 text-xs text-muted-foreground">
        <span>{dateOnly(invoice.invoiceDate)}</span>
        <span>
          {invoice.lineItems.length} {invoice.lineItems.length === 1 ? "item" : "items"}
        </span>
      </span>
    </Link>
  );
}

export default function InvoicesPage() {
  const { can } = useSession();
  const { moneyWithSymbol, dateOnly } = useFormat();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();

  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [deferredSearch, setDeferredSearch] = useState(search);
  const [status, setStatus] = useState(searchParams.get("status") ?? "all");
  const [customerId, setCustomerId] = useState(searchParams.get("customerId") ?? "all");
  const [startDate, setStartDate] = useState(searchParams.get("startDate") ?? "");
  const [endDate, setEndDate] = useState(searchParams.get("endDate") ?? "");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const initialPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const [page, setPage] = useState(
    Number.isFinite(initialPage) && initialPage > 0 ? initialPage : 1
  );

  useEffect(() => {
    const params = new URLSearchParams(queryString);
    setSearch(params.get("search") ?? "");
    setStatus(params.get("status") ?? "all");
    setCustomerId(params.get("customerId") ?? "all");
    setStartDate(params.get("startDate") ?? "");
    setEndDate(params.get("endDate") ?? "");
    const nextPage = Number.parseInt(params.get("page") ?? "1", 10);
    setPage(Number.isFinite(nextPage) && nextPage > 0 ? nextPage : 1);
  }, [queryString]);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDeferredSearch(search), 300);
    return () => window.clearTimeout(timeout);
  }, [search]);

  const updateUrl = (updates: Record<string, string | null>, replace = false) => {
    const params = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(updates)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    const nextQuery = params.toString();
    const nextUrl = nextQuery
      ? `${window.location.pathname}?${nextQuery}`
      : window.location.pathname;
    if (replace) window.history.replaceState(null, "", nextUrl);
    else window.history.pushState(null, "", nextUrl);
  };

  const dateRangeError = Boolean(startDate && endDate && startDate > endDate);
  const hasFilters =
    Boolean(search || startDate || endDate) || status !== "all" || customerId !== "all";

  const query = useQuery({
    queryKey: ["invoices", { deferredSearch, status, customerId, startDate, endDate, page }],
    queryFn: () =>
      apiClient.get<{ invoices: InvoiceDto[]; pagination: PaginationType }>("/invoices", {
        search: deferredSearch || undefined,
        status: status === "all" ? undefined : status,
        customerId: customerId === "all" ? undefined : customerId,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        page,
        limit: 10,
      }),
    enabled: !dateRangeError,
  });

  const customersQuery = useQuery({
    queryKey: ["customers", "filter"],
    queryFn: () =>
      apiClient
        .get<{ customers: CustomerDto[] }>("/customers", { active: "true", limit: 100 })
        .then((result) => result.customers),
  });

  const customers = customersQuery.data ?? [];
  const selectedCustomer = customers.find((customer) => customer._id === customerId);
  const invoices = query.data?.invoices ?? [];

  const columns: Column<InvoiceDto>[] = useMemo(
    () => [
      {
        key: "number",
        header: "Invoice",
        render: (invoice) => (
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <FileText className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="mb-0 truncate font-semibold mono-numeric text-foreground">
                {invoice.formattedNumber}
              </p>
              <p className="mb-0 mt-0.5 text-xs text-muted-foreground">
                {dateOnly(invoice.invoiceDate)}
              </p>
            </div>
          </div>
        ),
      },
      {
        key: "customer",
        header: "Customer",
        render: (invoice) => (
          <span className="block max-w-56 truncate text-muted-foreground">
            {invoice.customerSnapshot.name}
          </span>
        ),
      },
      {
        key: "items",
        header: "Items",
        align: "right",
        render: (invoice) => (
          <span className="tabular-nums text-muted-foreground">{invoice.lineItems.length}</span>
        ),
      },
      {
        key: "total",
        header: "Total",
        align: "right",
        render: (invoice) => (
          <span className="font-semibold tabular-nums text-foreground">
            {moneyWithSymbol(invoice.grandTotal)}
          </span>
        ),
      },
      {
        key: "status",
        header: "Status",
        align: "right",
        render: (invoice) => <StatusBadge status={invoice.status} />,
      },
    ],
    [dateOnly, moneyWithSymbol]
  );

  const activeFilters: { key: FilterKey; label: string }[] = [];
  if (search) activeFilters.push({ key: "search", label: `Search: ${search}` });
  if (status !== "all") {
    activeFilters.push({
      key: "status",
      label: `Status: ${status === "issued" ? "Issued" : "Void"}`,
    });
  }
  if (customerId !== "all") {
    activeFilters.push({
      key: "customerId",
      label: `Customer: ${selectedCustomer?.name ?? "Selected"}`,
    });
  }
  if (startDate) activeFilters.push({ key: "startDate", label: `From: ${startDate}` });
  if (endDate) activeFilters.push({ key: "endDate", label: `To: ${endDate}` });

  const clearFilter = (key: FilterKey) => {
    const updates: Record<FilterKey, string | null> = {
      search: null,
      status: null,
      customerId: null,
      startDate: null,
      endDate: null,
    };
    updates[key] = null;
    if (key === "search") setSearch("");
    if (key === "status") setStatus("all");
    if (key === "customerId") setCustomerId("all");
    if (key === "startDate") setStartDate("");
    if (key === "endDate") setEndDate("");
    setPage(1);
    updateUrl({ ...updates, page: null });
  };

  const clearAllFilters = () => {
    setSearch("");
    setStatus("all");
    setCustomerId("all");
    setStartDate("");
    setEndDate("");
    setPage(1);
    updateUrl({
      search: null,
      status: null,
      customerId: null,
      startDate: null,
      endDate: null,
      page: null,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invoices"
        titleClassName="font-sans text-3xl font-semibold tracking-tight sm:text-4xl"
        description="Review invoices issued to your customers."
        actions={
          can("invoice:create") ? (
            <Button asChild className="min-h-11 px-4">
              <Link href="/invoices/new">
                <Plus aria-hidden="true" />
                New invoice
              </Link>
            </Button>
          ) : null
        }
      />

      <section aria-label="Invoice search and filters" className="mb-0 space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(event) => {
                const value = event.target.value;
                setSearch(value);
                setPage(1);
                updateUrl({ search: value, page: null }, true);
              }}
              placeholder="Search invoice number or customer…"
              className="h-11 pl-9"
              aria-label="Search invoices"
              name="search"
              autoComplete="off"
            />
          </div>

          <Button
            type="button"
            variant="outline"
            className="min-h-11 sm:min-w-32 lg:hidden"
            aria-expanded={filtersOpen}
            aria-controls="invoice-filters"
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <Filter aria-hidden="true" />
            Filters{activeFilters.length > 0 ? ` · ${activeFilters.length}` : ""}
          </Button>
        </div>

        <div
          id="invoice-filters"
          className={
            filtersOpen
              ? "grid gap-3 rounded-xl border border-border bg-card p-3 sm:grid-cols-2 lg:flex lg:items-end lg:border-0 lg:bg-transparent lg:p-0"
              : "hidden gap-3 rounded-xl border border-border bg-card p-3 sm:grid-cols-2 lg:flex lg:items-end lg:border-0 lg:bg-transparent lg:p-0"
          }
        >
          <div className="min-w-0 space-y-1.5 lg:w-40">
            <Label htmlFor="invoice-status-filter" className="text-xs text-muted-foreground">
              Status
            </Label>
            <Select
              value={status}
              onValueChange={(value) => {
                setStatus(value);
                setPage(1);
                updateUrl({ status: value === "all" ? null : value, page: null });
              }}
            >
              <SelectTrigger
                id="invoice-status-filter"
                className="h-11"
                aria-label="Filter by status"
              >
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="issued">Issued</SelectItem>
                <SelectItem value="void">Void</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="min-w-0 space-y-1.5 lg:w-56">
            <Label htmlFor="invoice-customer-filter" className="text-xs text-muted-foreground">
              Customer
            </Label>
            <Select
              value={customerId}
              disabled={customersQuery.isLoading}
              onValueChange={(value) => {
                setCustomerId(value);
                setPage(1);
                updateUrl({ customerId: value === "all" ? null : value, page: null });
              }}
            >
              <SelectTrigger
                id="invoice-customer-filter"
                className="h-11"
                aria-label="Filter by customer"
              >
                <SelectValue
                  placeholder={customersQuery.isLoading ? "Loading customers…" : "All customers"}
                />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All customers</SelectItem>
                {customers.map((customer) => (
                  <SelectItem key={customer._id} value={customer._id}>
                    {customer.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid min-w-0 grid-cols-2 gap-2 lg:w-[19rem]">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="invoice-start-date" className="text-xs text-muted-foreground">
                From date
              </Label>
              <Input
                id="invoice-start-date"
                type="date"
                name="startDate"
                autoComplete="off"
                value={startDate}
                aria-invalid={dateRangeError}
                aria-describedby={dateRangeError ? "invoice-date-range-error" : undefined}
                onChange={(event) => {
                  const value = event.target.value;
                  setStartDate(value);
                  setPage(1);
                  updateUrl({ startDate: value, page: null });
                }}
                className="h-11 min-w-0 px-2 text-sm"
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="invoice-end-date" className="text-xs text-muted-foreground">
                To date
              </Label>
              <Input
                id="invoice-end-date"
                type="date"
                name="endDate"
                autoComplete="off"
                value={endDate}
                aria-invalid={dateRangeError}
                aria-describedby={dateRangeError ? "invoice-date-range-error" : undefined}
                onChange={(event) => {
                  const value = event.target.value;
                  setEndDate(value);
                  setPage(1);
                  updateUrl({ endDate: value, page: null });
                }}
                className="h-11 min-w-0 px-2 text-sm"
              />
            </div>
          </div>
        </div>

        {dateRangeError ? (
          <p id="invoice-date-range-error" role="alert" className="text-sm text-destructive">
            To date must be on or after from date.
          </p>
        ) : null}

        {customersQuery.isError ? (
          <QueryError
            title="Customer filters could not be loaded"
            error={customersQuery.error}
            onRetry={() => void customersQuery.refetch()}
            isRetrying={customersQuery.isFetching}
            className="p-4"
          />
        ) : null}

        {activeFilters.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2" aria-label="Active invoice filters">
            {activeFilters.map((filter) => (
              <button
                key={filter.key}
                type="button"
                onClick={() => clearFilter(filter.key)}
                aria-label={`Remove ${filter.label} filter`}
                className="inline-flex min-h-9 max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs text-foreground transition-colors hover:border-primary/35 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <span className="truncate">{filter.label}</span>
                <X className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              </button>
            ))}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-9"
              onClick={clearAllFilters}
            >
              Clear all
            </Button>
          </div>
        ) : null}
      </section>

      {dateRangeError ? (
        <EmptyState
          icon={FileText}
          title="Choose a valid date range"
          description="The end date must be on or after the start date. Update the dates to load invoices."
        />
      ) : query.isError && !query.data ? (
        <QueryError
          title="We couldn't load invoices"
          error={query.error}
          onRetry={() => void query.refetch()}
          isRetrying={query.isFetching}
        />
      ) : query.isLoading ? (
        <InvoiceListLoading />
      ) : query.isError ? (
        <QueryError
          title="Invoice results may be out of date"
          error={query.error}
          onRetry={() => void query.refetch()}
          isRetrying={query.isFetching}
        />
      ) : invoices.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={hasFilters ? "No invoices match these filters" : "No invoices yet"}
          description={
            hasFilters
              ? "Adjust or clear the filters to see more results."
              : "Issue your first invoice to start tracking revenue."
          }
          action={
            can("invoice:create") && !hasFilters ? (
              <Button asChild size="sm" className="min-h-10">
                <Link href="/invoices/new">Create invoice</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <p className="-mb-3 text-xs text-muted-foreground" aria-live="polite">
            {query.data?.pagination.total === 1
              ? "1 invoice"
              : `${query.data?.pagination.total ?? invoices.length} invoices`}
          </p>

          <div className="hidden md:block">
            <DataTable
              columns={columns}
              rows={invoices}
              getRowId={(invoice) => invoice._id}
              onRowClick={(invoice) => router.push(`/invoices/${invoice._id}`)}
            />
          </div>

          <ul className="m-0 grid list-none gap-2.5 p-0 md:hidden" aria-label="Invoices">
            {invoices.map((invoice) => (
              <li key={invoice._id}>
                <InvoiceSummary
                  invoice={invoice}
                  moneyWithSymbol={moneyWithSymbol}
                  dateOnly={dateOnly}
                />
              </li>
            ))}
          </ul>
        </>
      )}

      {query.data && !dateRangeError ? (
        <Pagination
          page={query.data.pagination.page}
          totalPages={query.data.pagination.totalPages}
          total={query.data.pagination.total}
          limit={query.data.pagination.limit}
          onPageChange={(nextPage) => {
            setPage(nextPage);
            updateUrl({ page: nextPage > 1 ? String(nextPage) : null });
          }}
        />
      ) : null}
    </div>
  );
}
