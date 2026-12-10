"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Building2,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ScrollText,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { useSession } from "@/components/providers/session-provider";
import type { Permission } from "@/lib/config/permissions";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  permission?: Permission;
}

interface NavGroup {
  label?: string;
  items: NavItem[];
}

const GROUPS: NavGroup[] = [
  {
    items: [
      { label: "Overview", href: "/", icon: LayoutDashboard },
      { label: "Invoices", href: "/invoices", icon: FileText, permission: "invoice:read" },
      { label: "Customers", href: "/customers", icon: Users, permission: "customer:read" },
      { label: "Products", href: "/products", icon: Package, permission: "product:read" },
    ],
  },
  {
    label: "Workspace",
    items: [
      { label: "Team", href: "/users", icon: UserCog, permission: "user:read" },
      { label: "Invoice form", href: "/settings/forms", icon: SlidersHorizontal, permission: "form:read" },
      { label: "Template", href: "/settings/templates", icon: FileText, permission: "template:read" },
      { label: "Settings", href: "/settings", icon: Settings2, permission: "settings:read" },
      { label: "Audit log", href: "/audit", icon: ScrollText, permission: "audit:read" },
    ],
  },
  {
    label: "Platform",
    items: [
      { label: "Companies", href: "/admin", icon: Building2, permission: "tenant:read" },
      { label: "Platform settings", href: "/admin/settings", icon: ShieldCheck, permission: "platform:read" },
      { label: "Platform form", href: "/admin/forms", icon: SlidersHorizontal, permission: "platform:read" },
      { label: "Platform template", href: "/admin/templates", icon: FileText, permission: "platform:read" },
      { label: "Platform audit", href: "/admin/audit", icon: ScrollText, permission: "platform:read" },
    ],
  },
];

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { session, can, logout } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);

  const groups = GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.permission || can(item.permission)),
  })).filter((group) => group.items.length > 0);

  const nav = (
    <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Primary">
      {groups.map((group, index) => (
        <div key={group.label ?? index} className="space-y-1">
          {group.label ? (
            <p className="px-3 pb-1 text-[0.63rem] font-semibold uppercase tracking-[0.2em] text-white/40">
              {group.label}
            </p>
          ) : null}
          {group.items.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150",
                  active
                    ? "bg-white/12 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
                    : "text-white/65 hover:bg-white/6 hover:text-white"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0 transition-colors",
                    active ? "text-emerald-300" : "text-white/40 group-hover:text-white/70"
                  )}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
                {active ? (
                  <span className="ml-auto h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                ) : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  const brand = (
    <div className="flex items-center gap-2.5 px-5 py-5">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 to-emerald-600 text-emerald-950 shadow-lg shadow-emerald-900/40">
        <FileText className="h-4.5 w-4.5" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-white">
          {session?.app.name ?? "Invoice Studio"}
        </span>
        <span className="block truncate text-[0.68rem] text-white/45">
          {session?.user.tenantName ?? "Platform console"}
        </span>
      </span>
    </div>
  );

  const account = (
    <div className="border-t border-white/10 p-3">
      <div className="flex items-center gap-2.5 rounded-lg px-2 py-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-[0.7rem] font-semibold text-white">
          {initials(session?.user.name ?? "?")}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-white">{session?.user.name}</p>
          <p className="truncate text-[0.68rem] text-white/45">{session?.user.roleLabel}</p>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="rounded-md p-1.5 text-white/50 transition-colors hover:bg-white/10 hover:text-white"
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background canvas-texture">
      <aside className="ink-surface fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-white/5 lg:flex">
        {brand}
        {nav}
        {account}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-ink/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="ink-surface relative flex h-full w-72 max-w-[85vw] flex-col shadow-2xl">
            <div className="flex items-center justify-between pr-3">
              {brand}
              <Button
                variant="ghost"
                size="icon"
                className="text-white/70 hover:bg-white/10 hover:text-white"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            {nav}
            {account}
          </aside>
        </div>
      ) : null}

      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/70 glass-panel px-4 sm:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </Button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">
              {session?.user.tenantName ?? "Platform console"}
            </p>
            <p className="truncate text-[0.68rem] text-muted-foreground">
              {session?.user.roleLabel} · {session?.user.email}
            </p>
          </div>
          <ThemeToggle />
        </header>
        <main
          id="main-content"
          className="mx-auto w-full max-w-[88rem] flex-1 px-4 py-6 sm:px-6 lg:px-8"
          role="main"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
