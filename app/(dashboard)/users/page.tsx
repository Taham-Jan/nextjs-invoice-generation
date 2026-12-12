"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Pencil, Plus, Search, Trash2, UserCog, UserPlus } from "lucide-react";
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
import { assignableRoles, ROLE_LABELS, type Role } from "@/lib/config/permissions";
import type { Pagination as PaginationType, TenantDto, UserDto } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { useFormat } from "@/lib/hooks/use-format";

const inputClass =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

interface UserFormState {
  email: string;
  name: string;
  role: Role;
  tenantId: string;
  password: string;
  status: "active" | "suspended";
}

const EMPTY_FORM: UserFormState = {
  email: "",
  name: "",
  role: "company_user",
  tenantId: "",
  password: "",
  status: "active",
};

export default function UsersPage() {
  const { can, session } = useSession();
  const { date } = useFormat();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const actorRole = session?.user.role ?? "company_user";
  const isSuperAdmin = actorRole === "super_admin";
  const roles = useMemo(() => assignableRoles(actorRole), [actorRole]);

  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useState(1);
  const [tenantFilter, setTenantFilter] = useState("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<UserDto | null>(null);
  const [form, setForm] = useState<UserFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [tempPasswordInfo, setTempPasswordInfo] = useState<{ email: string; password: string } | null>(
    null
  );
  const [deleteTarget, setDeleteTarget] = useState<UserDto | null>(null);

  const tenantsQuery = useQuery({
    queryKey: ["tenants", "user-assignment"],
    queryFn: () =>
      apiClient
        .get<{ tenants: TenantDto[] }>("/admin/tenants", { limit: 100 })
        .then((result) => result.tenants),
    enabled: isSuperAdmin,
  });

  const usersQuery = useQuery({
    queryKey: ["users", { deferredSearch, page, tenantFilter }],
    queryFn: () =>
      apiClient.get<{ users: UserDto[]; pagination: PaginationType }>("/users", {
        search: deferredSearch || undefined,
        page,
        limit: 10,
        tenantId:
          isSuperAdmin && tenantFilter !== "all" ? tenantFilter : undefined,
      }),
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: UserFormState) => {
      const body = {
        email: payload.email,
        name: payload.name,
        role: payload.role,
        status: payload.status,
        password: payload.password || undefined,
        tenantId: payload.role === "super_admin" ? null : payload.tenantId || undefined,
      };
      if (editing) {
        return apiClient.patch<{ user: UserDto }>(`/users/${editing._id}`, {
          name: body.name,
          role: body.role,
          status: body.status,
          password: body.password,
          tenantId: body.tenantId,
        });
      }
      return apiClient.post<{ user: UserDto; temporaryPassword?: string }>("/users", body);
    },
    onSuccess: (result) => {
      const temporaryPassword = (result as { temporaryPassword?: string }).temporaryPassword;
      toast({ title: editing ? "User updated" : "User created" });
      if (!editing && temporaryPassword) {
        setTempPasswordInfo({
          email: (result as { user: UserDto }).user.email,
          password: temporaryPassword,
        });
      }
      setDialogOpen(false);
      setEditing(null);
      setForm(EMPTY_FORM);
      void queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error) =>
      setFormError(error instanceof ApiClientError ? error.message : "Could not save user."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/users/${id}`),
    onSuccess: () => {
      toast({ title: "User removed" });
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error) =>
      toast({
        title: "Could not remove user",
        description: error instanceof ApiClientError ? error.message : undefined,
        variant: "destructive",
      }),
  });

  function openCreate() {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      role: roles.includes("company_user") ? "company_user" : roles[0] ?? "company_user",
      tenantId: isSuperAdmin ? "" : session?.user.tenantId ?? "",
    });
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(user: UserDto) {
    setEditing(user);
    setForm({
      email: user.email,
      name: user.name,
      role: user.role,
      tenantId: user.tenantId ?? "",
      password: "",
      status: user.status,
    });
    setFormError(null);
    setDialogOpen(true);
  }

  function submitForm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    if (!form.name.trim()) {
      setFormError("Name is required.");
      return;
    }
    if (!editing && !form.email.trim()) {
      setFormError("Email is required.");
      return;
    }
    if (form.role !== "super_admin" && !form.tenantId) {
      setFormError("Select a company workspace for this user.");
      return;
    }
    if (form.password && form.password.length < 12) {
      setFormError("Password must be at least 12 characters.");
      return;
    }
    saveMutation.mutate(form);
  }

  const columns: Column<UserDto>[] = useMemo(
    () => [
      {
        key: "user",
        header: "User",
        render: (user) => (
          <div className="min-w-0">
            <p className="truncate font-medium">{user.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
        ),
      },
      {
        key: "role",
        header: "Role",
        render: (user) => (
          <span className="text-xs font-medium text-muted-foreground">
            {ROLE_LABELS[user.role]}
          </span>
        ),
      },
      {
        key: "status",
        header: "Status",
        render: (user) => <StatusBadge status={user.status} />,
      },
      {
        key: "lastLogin",
        header: "Last sign-in",
        render: (user) => (
          <span className="text-xs text-muted-foreground">
            {user.lastLoginAt ? date(user.lastLoginAt) : "Never"}
          </span>
        ),
      },
    ],
    [date]
  );

  const canCreate = can("user:create");
  const canUpdate = can("user:update");
  const canDelete = can("user:delete");

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Access"
        title="Team"
        description="Manage who can access this workspace. Roles are enforced on the server for every request."
        actions={
          canCreate ? (
            <Button onClick={openCreate}>
              <UserPlus className="mr-2 h-4 w-4" />
              New user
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
            placeholder="Search by name or email…"
            className="pl-9"
            aria-label="Search users"
          />
        </div>
        {isSuperAdmin ? (
          <select
            value={tenantFilter}
            onChange={(event) => {
              setTenantFilter(event.target.value);
              setPage(1);
            }}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:w-56"
            aria-label="Filter by company"
          >
            <option value="all">All companies</option>
            <option value="null">Platform (no company)</option>
            {(tenantsQuery.data ?? []).map((tenant) => (
              <option key={tenant._id} value={tenant._id}>
                {tenant.name}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      <DataTable
        columns={columns}
        rows={usersQuery.data?.users ?? []}
        getRowId={(user) => user._id}
        isLoading={usersQuery.isLoading}
        empty={
          <EmptyState
            icon={UserCog}
            title={search ? "No users match your search" : "No users yet"}
            description={
              search
                ? "Try a different name or email address."
                : "Invite your first teammate to collaborate on invoices."
            }
            action={
              canCreate && !search ? (
                <Button size="sm" onClick={openCreate}>
                  <Plus className="mr-2 h-4 w-4" />
                  New user
                </Button>
              ) : undefined
            }
          />
        }
        actions={
          canUpdate || canDelete
            ? (user) => (
                <div className="flex justify-end gap-1">
                  {canUpdate ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => openEdit(user)}
                      aria-label={`Edit ${user.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}
                  {canDelete && user._id !== session?.user.id ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      onClick={() => setDeleteTarget(user)}
                      aria-label={`Remove ${user.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}
                </div>
              )
            : undefined
        }
      />

      {usersQuery.data ? (
        <Pagination
          page={usersQuery.data.pagination.page}
          totalPages={usersQuery.data.pagination.totalPages}
          total={usersQuery.data.pagination.total}
          limit={usersQuery.data.pagination.limit}
          onPageChange={setPage}
        />
      ) : null}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit user" : "New user"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Role and status changes sign the user out of active sessions."
                : "A temporary password can be generated and shown once if you leave the password blank."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitForm} className="space-y-4">
            <Field label="Name" htmlFor="user-name" required>
              <Input
                id="user-name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                required
              />
            </Field>

            {!editing ? (
              <Field label="Email" htmlFor="user-email" required>
                <Input
                  id="user-email"
                  type="email"
                  autoComplete="off"
                  value={form.email}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                  required
                />
              </Field>
            ) : (
              <Field label="Email" htmlFor="user-email" hint="Email addresses cannot be changed.">
                <Input id="user-email" value={form.email} disabled />
              </Field>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Role" htmlFor="user-role" required>
                <select
                  id="user-role"
                  value={form.role}
                  onChange={(event) =>
                    setForm({ ...form, role: event.target.value as Role })
                  }
                  className={inputClass}
                  required
                >
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {ROLE_LABELS[role]}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Status" htmlFor="user-status">
                <select
                  id="user-status"
                  value={form.status}
                  onChange={(event) =>
                    setForm({ ...form, status: event.target.value as "active" | "suspended" })
                  }
                  className={inputClass}
                >
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>
              </Field>
            </div>

            {form.role !== "super_admin" ? (
              <Field
                label="Company workspace"
                htmlFor="user-tenant"
                required
                hint={isSuperAdmin ? undefined : "Users are always created in your company."}
              >
                <select
                  id="user-tenant"
                  value={form.tenantId}
                  onChange={(event) => setForm({ ...form, tenantId: event.target.value })}
                  className={inputClass}
                  disabled={!isSuperAdmin}
                  required
                >
                  <option value="">Select a company…</option>
                  {(tenantsQuery.data ?? []).map((tenant) => (
                    <option key={tenant._id} value={tenant._id}>
                      {tenant.name}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}

            <Field
              label={editing ? "Reset password (optional)" : "Password (optional)"}
              htmlFor="user-password"
              hint="Minimum 12 characters. Leave blank to generate a one-time temporary password."
            >
              <Input
                id="user-password"
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
                minLength={12}
              />
            </Field>

            <FormError message={formError} />

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? "Saving…" : editing ? "Save changes" : "Create user"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(tempPasswordInfo)}
        onOpenChange={(open) => !open && setTempPasswordInfo(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Temporary password</DialogTitle>
            <DialogDescription>
              Share this with {tempPasswordInfo?.email}. It will not be shown again and the user
              must change it on first sign-in.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2">
            <code className="flex-1 break-all font-mono text-sm">{tempPasswordInfo?.password}</code>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              onClick={() => {
                if (tempPasswordInfo) {
                  void navigator.clipboard.writeText(tempPasswordInfo.password);
                  toast({ title: "Password copied" });
                }
              }}
              aria-label="Copy password"
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
          </div>
          <DialogFooter>
            <Button onClick={() => setTempPasswordInfo(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Remove user?"
        description={`${deleteTarget?.name ?? "This user"} will lose access immediately. Their invoices and audit history are retained.`}
        confirmLabel="Remove"
        destructive
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget._id);
        }}
      />
    </div>
  );
}
