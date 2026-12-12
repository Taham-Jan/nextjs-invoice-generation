"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import apiClient from "@/lib/api/client";
import type { Permission } from "@/lib/config/permissions";
import type { SessionPayload } from "@/lib/types/session";

export type { SessionPayload, SessionUser } from "@/lib/types/session";

interface SessionContextValue {
  session: SessionPayload | null;
  isLoading: boolean;
  isLoggingOut: boolean;
  can: (permission: Permission) => boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

const PUBLIC_PATHS = ["/login", "/change-password"];
const TENANT_PATHS = ["/invoices", "/customers", "/products", "/users", "/audit", "/settings"];

function isPublicPath(pathname: string | null): boolean {
  return PUBLIC_PATHS.some((path) => pathname?.startsWith(path));
}

function isTenantPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return TENANT_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export function SessionProvider({
  children,
  initialSession = null,
}: {
  children: ReactNode;
  initialSession?: SessionPayload | null;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["session"],
    queryFn: () => apiClient.get<SessionPayload>("/auth/session"),
    initialData: initialSession ?? undefined,
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: true,
  });

  const session = data ?? null;
  const isPublic = isPublicPath(pathname);

  useEffect(() => {
    if (isLoading || isLoggingOut) return;

    if (!session) {
      if (!isPublic) {
        const next =
          pathname && pathname !== "/" && !pathname.startsWith("/login")
            ? `?next=${encodeURIComponent(pathname)}`
            : "";
        router.replace(`/login${next}`);
      }
      return;
    }

    if (pathname === "/login") {
      router.replace("/");
      return;
    }

    if (session.user.mustChangePassword && pathname !== "/change-password") {
      router.replace("/change-password");
      return;
    }

    // Platform-only admins have no company workspace, so tenant-scoped APIs
    // would answer 403. Send them to the platform console instead of letting
    // them land on pages that cannot load.
    if (!session.user.tenantId && isTenantPath(pathname)) {
      router.replace("/admin");
    }
  }, [session, isLoading, isPublic, pathname, router, isLoggingOut]);

  const refresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["session"] });
  }, [queryClient]);

  const logout = useCallback(async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await apiClient.post("/auth/logout");
    } catch {
      // Logging out should always succeed locally even when the API or network
      // is unavailable. The server clears cookies on a best-effort basis.
    } finally {
      queryClient.clear();
      if (typeof window !== "undefined") {
        // A hard navigation guarantees every piece of in-memory state (query
        // cache, React tree, intercepted route) is discarded and the server is
        // asked for a fresh, cookie-less document.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/login?signedOut=1");
      } else {
        router.replace("/login?signedOut=1");
      }
    }
  }, [isLoggingOut, queryClient, router]);

  const value = useMemo<SessionContextValue>(
    () => ({
      session,
      isLoading,
      isLoggingOut,
      can: (permission) => session?.user.permissions.includes(permission) ?? false,
      refresh,
      logout,
    }),
    [session, isLoading, isLoggingOut, refresh, logout]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSession must be used within SessionProvider");
  return context;
}

export function useRequiredSession(): SessionPayload {
  const { session } = useSession();
  if (!session) throw new Error("Session required");
  return session;
}
