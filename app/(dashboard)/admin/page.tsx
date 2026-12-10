"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  Copy,
  Pencil,
  Plus,
  Power,
  PowerOff,
  Search,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type Column } from "@/components/shared/data-table";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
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
import type { Pagination as PaginationType, TenantDto } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";

const inputClass =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

interface CreateFormState {
  name: string;
  slug: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}

const EMPTY_CREATE: CreateFormState = {
  name: "",
  slug: "",
  adminName: "",
  adminEmail: "",
  adminPassword: "",
};

interface EditFormState {
  name: string;
  status: "active" | "suspended" | "archived";
  suspendedReason: string;
}

export default function AdminCompaniesPage() {
  const { can } = useSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<CreateFormState>(EMPTY_CREATE);
  const [createError, setCreateError] = useState<string | null>(null);
  const [adminCredentials, setAdminCredentials] = useState<{
    email: string;
    password: string;
  } | null>(null);

  const [editing, setEditing] = useState<TenantDto | null>(null);
  const [editForm, setEditForm] = useState<EditFormState>({
    name: "",
    status: "active",
    suspendedReason: "",
  });
  const [editError, setEditError] = useState<string | null>(null);

  const [toggleTarget, setToggleTarget] = useState<TenantDto | null>(null);

  const query = useQuery({
    queryKey: ["tenants", { deferredSearch, status, page }],
    queryFn: () =>
      apiClient.get<{ tenants: TenantDto[]; pagination: PaginationType }>("/admin/tenants", {
        search: deferredSearch || undefined,
        status: status === "all" ? undefined : status,
        page,
        limit: 10,
      }),
  });

  const createMutation = useMutation({
    mutationFn: (payload: CreateFormState) =>
      apiClient.post<{
        tenant: TenantDto;
        admin?: { email: string; temporaryPassword: string };
      }>("/admin/tenants", {
        name: payload.name,
        slug: payload.slug || undefined,
        adminName: payload.adminName || undefined,
        adminEmail: payload.adminEmail || undefined,
        adminPassword: payload.adminPassword || undefined,
      }),
    onSuccess: (result) => {
      toast({ title: "Company created", description: result.tenant.name });
      if (result.admin?.temporaryPassword) {
        setAdminCredentials({
          email: result.admin.email,
          password: result.admin.temporaryPassword,
        });
      }
      setCreateOpen(false);
      setCreateForm(EMPTY_CREATE);
      void queryClient.invalidateQueries({ queryKey: ["tenants"] });
    },
    onError: (error) =>
      setCreateError(error instanceof ApiClientError ? error.message : "Could not create company."),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: EditFormState }) =>
      apiClient.patch<{ tenant: TenantDto }>(`/admin/tenants/${id}`, {
        name: payload.name,
        status: payload.status,
        suspendedReason:
          payload.status === "suspended" ? payload.suspendedReason || undefined : undefined,
      }),
    onSuccess: () => {
      toast({ title: "Company updated" });
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ["tenants"] });
    },
    onError: (error) =>
      setEditError(error instanceof ApiClientError ? error.message : "Could not update company."),
  });

  const toggleMutation = useMutation({
    mutationFn: (tenant: TenantDto) =>
      apiClient.patch<{ tenant: TenantDto }>(`/admin/tenants/${tenant._id}`, {
        status: tenant.status === "active" ? "suspended" : "active",
        suspendedReason:
          tenant.status === "active" ? "Suspended by platform administrator" : undefined,
      }),
    onSuccess: (_result, tenant) => {
      toast({
        title: tenant.status === "active" ? "Company suspended" : "Company reactivated",
      });
      setToggleTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["tenants"] });
    },
    onError: (error) =>
      toast({
        title: "Could not update company",
        description: error instanceof ApiClientError ? error.message : undefined,
        variant: "destructive",
      }),
  });

  function openEdit(tenant: TenantDto) {
    setEditing(tenant);
    setEditForm({
      name: tenant.name,
      status: tenant.status,
      suspendedReason: tenant.suspendedReason ?? "",
    });
    setEditError(null);
  }

  function submitCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError(null);
    if (!createForm.name.trim()) {
      setCreateError("Company name is required.");
      return;
    }
    if (createForm.adminPassword && createForm.adminPassword.length < 12) {
      setCreateError("Admin password must be at least 12 characters.");
      return;
    }
    if (createForm.adminPassword && !createForm.adminEmail) {
      setCreateError("An admin email is required when setting a password.");
      return;
    }
    createMutation.mutate(createForm);
  }

  function submitEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEditError(null);
    if (!editForm.name.trim()) {
      setEditError("Company name is required.");
      return;
    }
    if (editing) updateMutation.mutate({ id: editing._id, payload: editForm });
  }

  const columns: Column<TenantDto>[] = useMemo(
    () => [
      {
        key: "company",
        header: "Company",
        render: (tenant) => (
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-medium">{tenant.name}</p>
              <p className="truncate text-xs text-muted-foreground">/{tenant.slug}</p>
            </div>
          </div>
        ),
      },
      {
        key: "status",
        header: "Status",
        render: (tenant) => <StatusBadge status={tenant.status} />,
      },
      {
        key: "reason",
        header: "Suspension",
        render: (tenant) => (
          <span className="block max-w-56 truncate text-xs text-muted-foreground">
            {tenant.status === "suspended" ? tenant.suspendedReason || "No reason recorded" : "—"}
          </span>
        ),
      },
      {
        key: "created",
        header: "Created",
        align: "right",
        render: (tenant) => (
          <span className="text-xs text-muted-foreground">
            {new Date(tenant.createdAt).toLocaleDateString()}
          </span>
        ),
      },
    ],
    []
  );

  const canCreate = can("tenant:create");
  const canUpdate = can("tenant:update");
  const canSuspend = can("tenant:suspend");

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Platform"
        title="Companies"
        description="Create and govern isolated workspaces. Suspending a company revokes all of its active sessions immediately."
        actions={
          canCreate ? (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              New company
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
            placeholder="Search name or slug…"
            className="pl-9"
            aria-label="Search companies"
          />
        </div>
        <select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:w-48"
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      <DataTable
        columns={columns}
        rows={query.data?.tenants ?? []}
        getRowId={(tenant) => tenant._id}
        isLoading={query.isLoading}
        empty={
          <EmptyState
            icon={Building2}
            title={search || status !== "all" ? "No companies match" : "No companies yet"}
            description={
              search || status !== "all"
                ? "Adjust the search or status filter."
                : "Create your first company workspace to onboard a customer."
            }
            action={
              canCreate && !search && status === "all" ? (
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  New company
                </Button>
              ) : undefined
            }
          />
        }
        actions={
          canUpdate || canSuspend
            ? (tenant) => (
                <div className="flex justify-end gap-1">
                  {canUpdate ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => openEdit(tenant)}
                      aria-label={`Edit ${tenant.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}
                  {canSuspend && tenant.status !== "archived" ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className={
                        tenant.status === "active"
                          ? "h-8 w-8 text-muted-foreground hover:text-destructive"
                          : "h-8 w-8 text-muted-foreground hover:text-emerald-600"
                      }
                      onClick={() => setToggleTarget(tenant)}
                      aria-label={
                        tenant.status === "active"
                          ? `Suspend ${tenant.name}`
                          : `Reactivate ${tenant.name}`
                      }
                    >
                      {tenant.status === "active" ? (
                        <PowerOff className="h-3.5 w-3.5" />
                      ) : (
                        <Power className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  ) : null}
                </div>
              )
            : undefined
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

      {/* Create company */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New company</DialogTitle>
            <DialogDescription>
              Creates an isolated workspace. You can optionally provision its first company admin
              with a one-time password.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitCreate} className="space-y-4">
            <Field label="Company name" htmlFor="company-name" required>
              <Input
                id="company-name"
                value={createForm.name}
                onChange={(event) => setCreateForm({ ...createForm, name: event.target.value })}
                required
              />
            </Field>
            <Field
              label="Slug"
              htmlFor="company-slug"
              hint="Optional URL-safe identifier. Generated from the name if blank."
            >
              <Input
                id="company-slug"
                value={createForm.slug}
                onChange={(event) => setCreateForm({ ...createForm, slug: event.target.value })}
                placeholder="acme-trading"
              />
            </Field>

            <div className="rounded-lg border border-dashed p-3">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                First company admin (optional)
              </p>
              <div className="mt-3 space-y-3">
                <Field label="Admin name" htmlFor="company-admin-name">
                  <Input
                    id="company-admin-name"
                    value={createForm.adminName}
                    onChange={(event) =>
                      setCreateForm({ ...createForm, adminName: event.target.value })
                    }
                  />
                </Field>
                <Field label="Admin email" htmlFor="company-admin-email">
                  <Input
                    id="company-admin-email"
                    type="email"
                    value={createForm.adminEmail}
                    onChange={(event) =>
                      setCreateForm({ ...createForm, adminEmail: event.target.value })
                    }
                  />
                </Field>
                <Field
                  label="Admin password"
                  htmlFor="company-admin-password"
                  hint="Leave blank to generate a one-time temporary password."
                >
                  <Input
                    id="company-admin-password"
                    type="password"
                    autoComplete="new-password"
                    value={createForm.adminPassword}
                    onChange={(event) =>
                      setCreateForm({ ...createForm, adminPassword: event.target.value })
                    }
                    minLength={12}
                  />
                </Field>
              </div>
            </div>

            <FormError message={createError} />

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Creating…" : "Create company"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit company */}
      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit company</DialogTitle>
            <DialogDescription>{editing?.slug ? `/${editing.slug}` : undefined}</DialogDescription>
          </DialogHeader>
          <form onSubmit={submitEdit} className="space-y-4">
            <Field label="Company name" htmlFor="edit-company-name" required>
              <Input
                id="edit-company-name"
                value={editForm.name}
                onChange={(event) => setEditForm({ ...editForm, name: event.target.value })}
                required
              />
            </Field>
            <Field label="Status" htmlFor="edit-company-status">
              <select
                id="edit-company-status"
                value={editForm.status}
                onChange={(event) =>
                  setEditForm({
                    ...editForm,
                    status: event.target.value as EditFormState["status"],
                  })
                }
                className={inputClass}
              >
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
                <option value="archived">Archived</option>
              </select>
            </Field>
            {editForm.status === "suspended" ? (
              <Field label="Suspension reason" htmlFor="edit-company-reason">
                <textarea
                  id="edit-company-reason"
                  value={editForm.suspendedReason}
                  onChange={(event) =>
                    setEditForm({ ...editForm, suspendedReason: event.target.value })
                  }
                  rows={3}
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="Visible to platform operators"
                />
              </Field>
            ) : null}

            <FormError message={editError} />

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "Saving…" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Temporary admin password */}
      <Dialog
        open={Boolean(adminCredentials)}
        onOpenChange={(open) => !open && setAdminCredentials(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Admin credentials</DialogTitle>
            <DialogDescription>
              Share this one-time password with {adminCredentials?.email}. It will not be shown
              again, and the admin must change it on first sign-in.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2">
            <code className="flex-1 break-all font-mono text-sm">
              {adminCredentials?.password}
            </code>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              onClick={() => {
                if (adminCredentials) {
                  void navigator.clipboard.writeText(adminCredentials.password);
                  toast({ title: "Password copied" });
                }
              }}
              aria-label="Copy password"
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
          </div>
          <DialogFooter>
            <Button onClick={() => setAdminCredentials(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onOpenChange={(open) => !open && setToggleTarget(null)}
        title={toggleTarget?.status === "active" ? "Suspend company?" : "Reactivate company?"}
        description={
          toggleTarget?.status === "active"
            ? `${toggleTarget?.name ?? "This company"} and all of its users will be signed out immediately and blocked from access until reactivated.`
            : `${toggleTarget?.name ?? "This company"} will regain access for all active users.`
        }
        confirmLabel={toggleTarget?.status === "active" ? "Suspend" : "Reactivate"}
        destructive={toggleTarget?.status === "active"}
        loading={toggleMutation.isPending}
        onConfirm={() => {
          if (toggleTarget) toggleMutation.mutate(toggleTarget);
        }}
      />
    </div>
  );
}
