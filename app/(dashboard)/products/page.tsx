"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Package, Pencil, Plus, Search, Archive } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type Column } from "@/components/shared/data-table";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { QueryError } from "@/components/shared/query-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Field, FormError } from "@/components/shared/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useSession } from "@/components/providers/session-provider";
import { useFormat } from "@/lib/hooks/use-format";
import { apiClient, ApiClientError } from "@/lib/api/client";
import type { Pagination as PaginationType, ProductDto } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";

interface ProductFormState {
  name: string;
  description: string;
  rate: string;
  gstPercent: string;
}

export default function ProductsPage() {
  const { can, session } = useSession();
  const { moneyWithSymbol } = useFormat();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const emptyForm = useMemo<ProductFormState>(
    () => ({
      name: "",
      description: "",
      rate: "",
      gstPercent: String(session?.tax.defaultRate ?? 0),
    }),
    [session?.tax.defaultRate]
  );

  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [activeOnly, setActiveOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ProductDto | null>(null);
  const [form, setForm] = useState<ProductFormState>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ProductDto | null>(null);

  const query = useQuery({
    queryKey: ["products", { deferredSearch, activeOnly, page }],
    queryFn: () =>
      apiClient.get<{ products: ProductDto[]; pagination: PaginationType }>("/products", {
        search: deferredSearch || undefined,
        active: activeOnly ? "true" : undefined,
        page,
        limit: 10,
      }),
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: {
      name: string;
      description?: string;
      rate: number;
      gstPercent: number;
    }) => {
      if (editing) {
        return apiClient.patch<{ product: ProductDto }>(`/products/${editing._id}`, payload);
      }
      return apiClient.post<{ product: ProductDto }>("/products", payload);
    },
    onSuccess: () => {
      toast({ title: editing ? "Product updated" : "Product created" });
      setDialogOpen(false);
      setEditing(null);
      setForm(emptyForm);
      void queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error) =>
      setFormError(error instanceof ApiClientError ? error.message : "Could not save product."),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/products/${id}`),
    onSuccess: () => {
      toast({ title: "Product archived" });
      setArchiveTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error) =>
      toast({
        title: "Could not archive product",
        description: error instanceof ApiClientError ? error.message : undefined,
        variant: "destructive",
      }),
  });

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(product: ProductDto) {
    setEditing(product);
    setForm({
      name: product.name,
      description: product.description ?? "",
      rate: String(product.rate),
      gstPercent: String(product.gstPercent),
    });
    setFormError(null);
    setDialogOpen(true);
  }

  function submitForm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const rate = Number(form.rate);
    const gstPercent = Number(form.gstPercent);
    if (!form.name.trim()) {
      setFormError("Product name is required.");
      return;
    }
    if (!Number.isFinite(rate) || rate < 0) {
      setFormError("Rate must be a positive number.");
      return;
    }
    if (!Number.isFinite(gstPercent) || gstPercent < 0 || gstPercent > 100) {
      setFormError("Tax percent must be between 0 and 100.");
      return;
    }
    saveMutation.mutate({
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      rate,
      gstPercent,
    });
  }

  const columns: Column<ProductDto>[] = useMemo(
    () => [
      {
        key: "name",
        header: "Product",
        render: (product) => (
          <div className="min-w-0">
            <p className="truncate font-medium">{product.name}</p>
            <p className="max-w-60 truncate text-xs text-muted-foreground">
              {product.description || "No description"}
            </p>
          </div>
        ),
      },
      {
        key: "rate",
        header: "Rate",
        align: "right",
        render: (product) => (
          <span className="mono-numeric font-medium">{moneyWithSymbol(product.rate)}</span>
        ),
      },
      {
        key: "tax",
        header: "Tax",
        align: "right",
        render: (product) => (
          <span className="mono-numeric text-muted-foreground">{product.gstPercent}%</span>
        ),
      },
      {
        key: "status",
        header: "Status",
        align: "right",
        render: (product) => (
          <StatusBadge status={product.isActive ? "active" : "archived"} />
        ),
      },
    ],
    [moneyWithSymbol]
  );

  const canWrite = can("product:write");
  const canDelete = can("product:delete");

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Catalogue"
        title="Products & services"
        description="Reusable line items with server-authoritative rates and tax."
        actions={
          canWrite ? (
            <Button onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" />
              New product
            </Button>
          ) : null
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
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
            placeholder="Search products…"
            className="pl-9"
            aria-label="Search products"
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            checked={activeOnly}
            onChange={(event) => {
              setActiveOnly(event.target.checked);
              setPage(1);
            }}
            className="h-4 w-4 rounded border-input accent-primary"
          />
          Active only
        </label>
      </div>

      {query.isError && !query.data ? (
        <QueryError
          title="Products couldn't be loaded"
          error={query.error}
          onRetry={() => void query.refetch()}
          isRetrying={query.isFetching}
        />
      ) : <DataTable
        columns={columns}
        rows={query.data?.products ?? []}
        getRowId={(product) => product._id}
        isLoading={query.isLoading}
        empty={
          <EmptyState
            icon={Package}
            title={search ? "No products match your search" : "No products yet"}
            description={
              search
                ? "Try a different name or description."
                : "Add products or services to speed up invoice creation."
            }
            action={
              canWrite && !search ? (
                <Button size="sm" onClick={openCreate}>
                  <Plus className="mr-2 h-4 w-4" />
                  New product
                </Button>
              ) : undefined
            }
          />
        }
        actions={
          canWrite || canDelete
            ? (product) => (
                <div className="flex justify-end gap-1">
                  {canWrite ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => openEdit(product)}
                      aria-label={`Edit ${product.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}
                  {canDelete && product.isActive ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      onClick={() => setArchiveTarget(product)}
                      aria-label={`Archive ${product.name}`}
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}
                </div>
              )
            : undefined
        }
      />}

      {query.data ? (
        <Pagination
          page={query.data.pagination.page}
          totalPages={query.data.pagination.totalPages}
          total={query.data.pagination.total}
          limit={query.data.pagination.limit}
          onPageChange={setPage}
        />
      ) : null}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit product" : "New product"}</DialogTitle>
            <DialogDescription>
              Rates and tax are recalculated on the server when an invoice is issued.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitForm} className="space-y-4">
            <Field label="Name" htmlFor="product-name" required>
              <Input
                id="product-name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                required
              />
            </Field>
            <Field label="Description" htmlFor="product-description">
              <textarea
                id="product-description"
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                rows={3}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Rate" htmlFor="product-rate" required>
                <Input
                  id="product-rate"
                  type="number"
                  min={0}
                  step="0.01"
                  inputMode="decimal"
                  value={form.rate}
                  onChange={(event) => setForm({ ...form, rate: event.target.value })}
                  required
                />
              </Field>
              <Field label={`${session?.tax.shortLabel ?? "Tax"} percent`} htmlFor="product-gst" required>
                <Input
                  id="product-gst"
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  inputMode="decimal"
                  value={form.gstPercent}
                  onChange={(event) => setForm({ ...form, gstPercent: event.target.value })}
                  required
                />
              </Field>
            </div>

            <FormError message={formError} />

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? "Saving…" : editing ? "Save changes" : "Create product"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => !open && setArchiveTarget(null)}
        title="Archive product?"
        description={`${archiveTarget?.name ?? "This product"} will no longer be selectable on new invoices. Existing invoices keep their snapshot.`}
        confirmLabel="Archive"
        destructive
        loading={archiveMutation.isPending}
        onConfirm={() => {
          if (archiveTarget) archiveMutation.mutate(archiveTarget._id);
        }}
      />
    </div>
  );
}
