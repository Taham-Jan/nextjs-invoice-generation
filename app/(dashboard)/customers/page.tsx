"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Users, Pencil, UserX } from "lucide-react";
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
import { apiClient, ApiClientError } from "@/lib/api/client";
import type { CustomerDto, Pagination as PaginationType } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";

interface CustomerFormState {
  name: string;
  address: string;
  salesTaxRegistrationNo: string;
  ntn: string;
  email: string;
  phone: string;
}

const EMPTY_FORM: CustomerFormState = {
  name: "",
  address: "",
  salesTaxRegistrationNo: "",
  ntn: "",
  email: "",
  phone: "",
};

export default function CustomersPage() {
  const { can } = useSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [activeOnly, setActiveOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerDto | null>(null);
  const [form, setForm] = useState<CustomerFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<CustomerDto | null>(null);

  const query = useQuery({
    queryKey: ["customers", { deferredSearch, activeOnly, page }],
    queryFn: () =>
      apiClient.get<{ customers: CustomerDto[]; pagination: PaginationType }>("/customers", {
        search: deferredSearch || undefined,
        active: activeOnly ? "true" : undefined,
        page,
        limit: 10,
      }),
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: CustomerFormState) => {
      if (editing) {
        return apiClient.patch<{ customer: CustomerDto }>(`/customers/${editing._id}`, payload);
      }
      return apiClient.post<{ customer: CustomerDto }>("/customers", payload);
    },
    onSuccess: () => {
      toast({ title: editing ? "Customer updated" : "Customer created" });
      setDialogOpen(false);
      setEditing(null);
      setForm(EMPTY_FORM);
      void queryClient.invalidateQueries({ queryKey: ["customers"] });
    },
    onError: (error) =>
      setFormError(error instanceof ApiClientError ? error.message : "Could not save customer."),
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/customers/${id}`),
    onSuccess: () => {
      toast({ title: "Customer deactivated" });
      setDeactivateTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["customers"] });
    },
    onError: (error) =>
      toast({
        title: "Could not deactivate customer",
        description: error instanceof ApiClientError ? error.message : undefined,
        variant: "destructive",
      }),
  });

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(customer: CustomerDto) {
    setEditing(customer);
    setForm({
      name: customer.name,
      address: customer.address,
      salesTaxRegistrationNo: customer.salesTaxRegistrationNo,
      ntn: customer.ntn,
      email: customer.email ?? "",
      phone: customer.phone ?? "",
    });
    setFormError(null);
    setDialogOpen(true);
  }

  async function submitForm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    if (!form.name.trim() || !form.address.trim()) {
      setFormError("Name and address are required.");
      return;
    }
    saveMutation.mutate(form);
  }

  const columns: Column<CustomerDto>[] = useMemo(
    () => [
      {
        key: "name",
        header: "Customer",
        render: (customer) => (
          <div className="min-w-0">
            <p className="truncate font-medium">{customer.name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {customer.email || customer.phone || "No contact details"}
            </p>
          </div>
        ),
      },
      {
        key: "tax",
        header: "Tax registration",
        render: (customer) => (
          <div className="text-xs text-muted-foreground">
            <p>{customer.salesTaxRegistrationNo || "—"}</p>
            <p>NTN {customer.ntn || "—"}</p>
          </div>
        ),
      },
      {
        key: "status",
        header: "Status",
        align: "right",
        render: (customer) => (
          <StatusBadge status={customer.isActive ? "active" : "archived"} />
        ),
      },
    ],
    []
  );

  const canWrite = can("customer:write");
  const canDelete = can("customer:delete");

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Relationships"
        title="Customers"
        description="Billing profiles that invoices are issued to. Details are snapshotted at issue time."
        actions={
          canWrite ? (
            <Button onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" />
              New customer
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
            placeholder="Search customers…"
            className="pl-9"
            aria-label="Search customers"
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
          title="Customers couldn't be loaded"
          error={query.error}
          onRetry={() => void query.refetch()}
          isRetrying={query.isFetching}
        />
      ) : <DataTable
        columns={columns}
        rows={query.data?.customers ?? []}
        getRowId={(customer) => customer._id}
        isLoading={query.isLoading}
        empty={
          <EmptyState
            icon={Users}
            title={search ? "No customers match your search" : "No customers yet"}
            description={
              search
                ? "Try a different name, email, or tax number."
                : "Add your first customer to start issuing invoices."
            }
            action={
              canWrite && !search ? (
                <Button size="sm" onClick={openCreate}>
                  <Plus className="mr-2 h-4 w-4" />
                  New customer
                </Button>
              ) : undefined
            }
          />
        }
        actions={
          canWrite || canDelete
            ? (customer) => (
                <div className="flex justify-end gap-1">
                  {canWrite ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => openEdit(customer)}
                      aria-label={`Edit ${customer.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}
                  {canDelete && customer.isActive ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      onClick={() => setDeactivateTarget(customer)}
                      aria-label={`Deactivate ${customer.name}`}
                    >
                      <UserX className="h-3.5 w-3.5" />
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
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit customer" : "New customer"}</DialogTitle>
            <DialogDescription>
              Issued invoices keep their own copy of these details.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitForm} className="space-y-4">
            <Field label="Customer name" htmlFor="customer-name" required>
              <Input
                id="customer-name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                required
              />
            </Field>
            <Field label="Address" htmlFor="customer-address" required>
              <textarea
                id="customer-address"
                value={form.address}
                onChange={(event) => setForm({ ...form, address: event.target.value })}
                rows={3}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                required
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Sales tax reg. no." htmlFor="customer-strn">
                <Input
                  id="customer-strn"
                  value={form.salesTaxRegistrationNo}
                  onChange={(event) =>
                    setForm({ ...form, salesTaxRegistrationNo: event.target.value })
                  }
                />
              </Field>
              <Field label="NTN" htmlFor="customer-ntn">
                <Input
                  id="customer-ntn"
                  value={form.ntn}
                  onChange={(event) => setForm({ ...form, ntn: event.target.value })}
                />
              </Field>
              <Field label="Email" htmlFor="customer-email">
                <Input
                  id="customer-email"
                  type="email"
                  value={form.email}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                />
              </Field>
              <Field label="Phone" htmlFor="customer-phone">
                <Input
                  id="customer-phone"
                  value={form.phone}
                  onChange={(event) => setForm({ ...form, phone: event.target.value })}
                />
              </Field>
            </div>

            <FormError message={formError} />

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? "Saving…" : editing ? "Save changes" : "Create customer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        onOpenChange={(open) => !open && setDeactivateTarget(null)}
        title="Deactivate customer?"
        description={`${deactivateTarget?.name ?? "This customer"} will no longer be selectable on new invoices. Existing invoices are unaffected.`}
        confirmLabel="Deactivate"
        destructive
        loading={deactivateMutation.isPending}
        onConfirm={() => {
          if (deactivateTarget) deactivateMutation.mutate(deactivateTarget._id);
        }}
      />
    </div>
  );
}
