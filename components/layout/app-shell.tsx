"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Building2,
  ChevronDown,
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
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useSession } from "@/components/providers/session-provider";
import type { Permission } from "@/lib/config/permissions";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  permission?: Permission;
  /** Requires a company workspace; platform-only admins have no tenant. */
  tenantOnly?: boolean;
}

interface NavGroup {
  key: "workspace" | "platform";
  icon: typeof LayoutDashboard;
  label?: string;
  sections: Array<{ label: string; items: NavItem[] }>;
}

const GROUPS: NavGroup[] = [
  {
    key: "workspace",
    label: "Workspace",
    icon: Building2,
    sections: [
      {
        label: "Business",
        items: [
          {
            label: "Invoices",
            href: "/invoices",
            icon: FileText,
            permission: "invoice:read",
            tenantOnly: true,
          },
          {
            label: "Customers",
            href: "/customers",
            icon: Users,
            permission: "customer:read",
            tenantOnly: true,
          },
          {
            label: "Products",
            href: "/products",
            icon: Package,
            permission: "product:read",
            tenantOnly: true,
          },
        ],
      },
      {
        label: "People",
        items: [
          {
            label: "Team",
            href: "/users",
            icon: UserCog,
            permission: "user:read",
            tenantOnly: true,
          },
        ],
      },
      {
        label: "Invoice design",
        items: [
          {
            label: "Invoice form",
            href: "/settings/forms",
            icon: SlidersHorizontal,
            permission: "form:read",
            tenantOnly: true,
          },
          {
            label: "Template",
            href: "/settings/templates",
            icon: FileText,
            permission: "template:read",
            tenantOnly: true,
          },
        ],
      },
      {
        label: "Workspace controls",
        items: [
          {
            label: "Settings",
            href: "/settings",
            icon: Settings2,
            permission: "settings:read",
            tenantOnly: true,
          },
          {
            label: "Audit log",
            href: "/audit",
            icon: ScrollText,
            permission: "audit:read",
            tenantOnly: true,
          },
        ],
      },
    ],
  },
  {
    key: "platform",
    label: "Platform",
    icon: ShieldCheck,
    sections: [
      {
        label: "Tenants",
        items: [{ label: "Companies", href: "/admin", icon: Building2, permission: "tenant:read" }],
      },
      {
        label: "Platform defaults",
        items: [
          {
            label: "Settings",
            href: "/admin/settings",
            icon: Settings2,
            permission: "platform:read",
          },
          {
            label: "Invoice form",
            href: "/admin/forms",
            icon: SlidersHorizontal,
            permission: "platform:read",
          },
          {
            label: "Invoice template",
            href: "/admin/templates",
            icon: FileText,
            permission: "platform:read",
          },
        ],
      },
      {
        label: "Oversight",
        items: [
          {
            label: "Audit log",
            href: "/admin/audit",
            icon: ScrollText,
            permission: "platform:read",
          },
        ],
      },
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

/**
 * Placeholder navigation. Permissions are unknown until the session resolves,
 * so rendering an empty menu made the app look broken on first load. Keeping a
 * stable skeleton makes the sidebar visible immediately and avoids layout shift.
 */
function NavSkeleton() {
  return (
    <div className="flex-1 space-y-6 overflow-hidden px-3 py-5" aria-hidden="true">
      {[4, 3, 2].map((count, groupIndex) => (
        <div key={groupIndex} className="space-y-2">
          <div className="mx-3 h-2 w-16 animate-pulse rounded-full bg-white/10" />
          {Array.from({ length: count }).map((_, index) => (
            <div key={index} className="flex items-center gap-3 rounded-lg px-3 py-2">
              <div className="h-4 w-4 shrink-0 animate-pulse rounded bg-white/10" />
              <div
                className="h-2.5 animate-pulse rounded-full bg-white/10"
                style={{ width: `${52 + ((index * 17 + groupIndex * 9) % 34)}%` }}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { session, can, logout, isLoading, isLoggingOut } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Partial<Record<NavGroup["key"], boolean>>>(
    {}
  );

  const hasTenant = Boolean(session?.user.tenantId);
  const groups = GROUPS.map((group) => ({
    ...group,
    sections: group.sections
      .map((section) => ({
        ...section,
        items: section.items.filter(
          (item) => (!item.permission || can(item.permission)) && (!item.tenantOnly || hasTenant)
        ),
      }))
      .filter((section) => section.items.length > 0),
  })).filter((group) => group.sections.length > 0);

  const showNavSkeleton = isLoading && !session;

  const nav = (
    <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Primary">
      <div className="space-y-2">
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          aria-current={isActive(pathname, "/") ? "page" : undefined}
          className={cn(
            "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/80",
            isActive(pathname, "/")
              ? "bg-white/12 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
              : "text-white/65 hover:bg-white/6 hover:text-white"
          )}
        >
          <LayoutDashboard
            className={cn(
              "h-4 w-4 shrink-0 transition-colors",
              isActive(pathname, "/")
                ? "text-emerald-300"
                : "text-white/40 group-hover:text-white/70"
            )}
            aria-hidden="true"
          />
          <span className="truncate">Overview</span>
          {isActive(pathname, "/") ? (
            <span className="ml-auto h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
          ) : null}
        </Link>

        {groups.map((group) => {
          const activeGroup = group.sections.some((section) =>
            section.items.some((item) => isActive(pathname, item.href))
          );
          const expanded = expandedGroups[group.key] ?? activeGroup;
          const Icon = group.icon;
          const contentId = `primary-nav-${group.key}`;

          return (
            <section key={group.key} className="pt-3">
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={contentId}
                onClick={() =>
                  setExpandedGroups((current) => ({ ...current, [group.key]: !expanded }))
                }
                className={cn(
                  "group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/80",
                  activeGroup ? "text-white" : "text-white/65 hover:bg-white/5 hover:text-white"
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors",
                    activeGroup
                      ? "bg-emerald-400/15 text-emerald-300"
                      : "bg-white/5 text-white/45 group-hover:text-white/75"
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="flex-1 truncate">{group.label}</span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 shrink-0 text-white/35 transition-transform duration-150 motion-reduce:transition-none",
                    expanded && "rotate-180"
                  )}
                  aria-hidden="true"
                />
              </button>

              <div
                id={contentId}
                hidden={!expanded}
                className="ml-3 mt-1 border-l border-white/10 pl-3"
              >
                {group.sections.map((section) => (
                  <div key={section.label} className="pb-2 last:pb-0">
                    <h2 className="px-3 pb-1 pt-2 text-[0.59rem] font-semibold uppercase tracking-[0.16em] text-white/35">
                      {section.label}
                    </h2>
                    <ul className="space-y-0.5">
                      {section.items.map((item) => {
                        const active = isActive(pathname, item.href);
                        const Icon = item.icon;
                        return (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              onClick={() => setMobileOpen(false)}
                              aria-current={active ? "page" : undefined}
                              className={cn(
                                "group flex items-center gap-3 rounded-lg px-3 py-2 text-[0.82rem] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/80",
                                active
                                  ? "bg-white/12 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
                                  : "text-white/60 hover:bg-white/6 hover:text-white"
                              )}
                            >
                              <Icon
                                className={cn(
                                  "h-4 w-4 shrink-0 transition-colors",
                                  active
                                    ? "text-emerald-300"
                                    : "text-white/35 group-hover:text-white/70"
                                )}
                                aria-hidden="true"
                              />
                              <span className="truncate">{item.label}</span>
                              {active ? (
                                <span
                                  className="ml-auto h-1.5 w-1.5 rounded-full bg-emerald-400"
                                  aria-hidden="true"
                                />
                              ) : null}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </nav>
  );

  const brand = (
    <div className="flex items-center gap-2.5 px-6 py-5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 to-emerald-600 text-emerald-950 shadow-lg shadow-emerald-900/40">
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
      <div className="flex items-center gap-2.5 rounded-lg px-3 py-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-[0.7rem] font-semibold text-white">
          {initials(session?.user.name ?? "?")}
        </span>
        <div className="min-w-0 flex-1">
          <p className="mb-0 truncate text-xs font-semibold text-white">{session?.user.name}</p>
          <p className="mb-0 truncate text-[0.68rem] text-white/45">{session?.user.roleLabel}</p>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          disabled={isLoggingOut}
          className="rounded-md p-1.5 text-white/50 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-wait disabled:opacity-60"
          aria-label={isLoggingOut ? "Signing out" : "Sign out"}
          title={isLoggingOut ? "Signing out…" : "Sign out"}
        >
          <LogOut className={cn("h-4 w-4", isLoggingOut && "animate-pulse")} />
        </button>
      </div>
    </div>
  );

  const accountSkeleton = (
    <div className="border-t border-white/10 p-3" aria-hidden="true">
      <div className="flex items-center gap-2.5 rounded-lg px-3 py-2">
        <span className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-white/10" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="h-2.5 w-24 animate-pulse rounded-full bg-white/10" />
          <div className="h-2 w-16 animate-pulse rounded-full bg-white/10" />
        </div>
      </div>
    </div>
  );

  const navContent = showNavSkeleton ? <NavSkeleton /> : nav;
  const accountContent = showNavSkeleton ? accountSkeleton : account;

  return (
    <div className="min-h-screen bg-background canvas-texture">
      <aside className="ink-surface fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-white/5 lg:flex">
        {brand}
        {navContent}
        {accountContent}
      </aside>

      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogContent
          className="ink-surface fixed inset-y-0 left-0 top-0 z-[60] flex h-dvh w-72 max-w-[85vw] translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 p-0 text-white shadow-2xl sm:rounded-none"
          style={{ backgroundColor: "hsl(var(--ink))" }}
        >
          <DialogTitle className="sr-only">Workspace navigation</DialogTitle>
          <DialogDescription className="sr-only">
            Navigate between workspace pages or sign out.
          </DialogDescription>
          <div className="flex items-center pr-12">{brand}</div>
          {navContent}
          {accountContent}
        </DialogContent>
      </Dialog>

      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-border/70 glass-panel">
          <div className="mx-auto flex h-16 w-full max-w-[88rem] items-center gap-3 px-4 sm:px-6 lg:px-8">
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
              {showNavSkeleton ? (
                <div className="space-y-1.5" aria-hidden="true">
                  <div className="h-3 w-32 animate-pulse rounded-full bg-muted" />
                  <div className="h-2.5 w-44 animate-pulse rounded-full bg-muted/70" />
                </div>
              ) : (
                <>
                  <p className="mb-0 truncate text-sm font-semibold leading-tight text-foreground">
                    {session?.user.tenantName ?? "Platform console"}
                  </p>
                  <p className="mb-0 truncate text-[0.68rem] leading-tight text-muted-foreground">
                    {session?.user.roleLabel ?? "Loading account"} · {session?.user.email ?? "—"}
                  </p>
                </>
              )}
            </div>
            <ThemeToggle />
          </div>
        </header>
        <main
          id="main-content"
          className="mx-auto w-full max-w-[88rem] flex-1 px-4 py-6 sm:px-6 lg:px-8"
          role="main"
        >
          <div key={pathname} className="animate-fade-in">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
