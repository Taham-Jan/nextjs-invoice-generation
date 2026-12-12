"use client";

import { useMemo } from "react";
import { useSession } from "@/components/providers/session-provider";
import { PLATFORM_DEFAULTS, type RegionalSettings } from "@/lib/config/settings";
import {
  formatCalendarDate,
  formatDateForSettings,
  formatMoney,
  formatMoneyWithSymbol,
} from "@/lib/utils/format";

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
      /** Calendar dates (invoice/due dates) rendered without timezone drift. */
      dateOnly: (value: Date | string | null | undefined) =>
        value ? formatCalendarDate(value, regional) : "—",
    }),
    [regional]
  );
}
