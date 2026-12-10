"use client";

import { useMemo } from "react";
import { useSession } from "@/components/providers/session-provider";
import { PLATFORM_DEFAULTS, type RegionalSettings } from "@/lib/config/settings";
import { formatDateForSettings, formatMoney, formatMoneyWithSymbol } from "@/lib/utils/format";

export function useFormat() {
  const { session } = useSession();
  const regional: RegionalSettings = session?.regional ?? PLATFORM_DEFAULTS.regional;

  return useMemo(
    () => ({
      regional,
      money: (value: number) => formatMoney(value, regional),
      moneyWithSymbol: (value: number) => formatMoneyWithSymbol(value, regional),
      date: (value: Date | string | null | undefined) =>
        value ? formatDateForSettings(value, regional) : "—",
    }),
    [regional]
  );
}
