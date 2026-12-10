"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import apiClient from "@/lib/api/client";
import type { Permission, Role } from "@/lib/config/permissions";
import type { RegionalSettings, TaxSettings } from "@/lib/config/settings";
import { LoadingScreen } from "@/components/shared/loading-screen";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  roleLabel: string;
  tenantId: string | null;
  tenantName: string | null;
  tenantSlug: string | null;
  mustChangePassword: boolean;
  permissions: Permission[];
}

export interface SessionPayload {
  user: SessionUser;
  app: {
    name: string;
    primaryColor: string;
    accentColor: string;
    logoUrl: string;
  };
  regional: RegionalSettings;
  tax: TaxSettings;
}

interface SessionContextValue {
  session: SessionPayload | null;
  isLoading: boolean;
  can: (permission: Permission) => boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

const PUBLIC_PATHS = ["/login", "/change-password"];

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();

  const { data, isLoading, isError } = useQuery({
    queryKey: ["session"],
    queryFn: () => apiClient.get<SessionPayload>("/auth/session"),
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: true,
  });

  const isPublic = PUBLIC_PATHS.some((path) => pathname?.startsWith(path));

  useEffect(() => {
    if (isLoading) return;
    if (!data) {
      if (!isPublic) {
        const next = pathname && pathname !== "/" ? `?next=${encodeURIComponent(pathname)}` : "";
        router.replace(`/login${next}`);
      }
      return;
    }
    if (data.user.mustChangePassword && pathname !== "/change-password") {
      router.replace("/change-password");
    }
  }, [data, isLoading, isPublic, pathname, router]);

  const refresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["session"] });
  }, [queryClient]);

  const logout = useCallback(async () => {
    try {
      await apiClient.post("/auth/logout");
    } finally {
      queryClient.clear();
      router.replace("/login");
    }
  }, [queryClient, router]);

  const value = useMemo<SessionContextValue>(
    () => ({
      session: data ?? null,
      isLoading,
      can: (permission) => data?.user.permissions.includes(permission) ?? false,
      refresh,
      logout,
    }),
    [data, isLoading, refresh, logout]
  );

  if (isLoading) return <LoadingScreen />;

  if (!data && !isPublic && !isError) return <LoadingScreen />;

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
