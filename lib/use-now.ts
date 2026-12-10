"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { parseLocal } from "./trip-time";

/**
 * The current time, ticking once a minute.
 *
 * `?now=2026-10-17T09:15` freezes it, which is how you walk the three Home
 * states (before / during / after) without touching the system clock.
 * Read through the router so it works during SSR — no mount-time patch-up.
 */
export function useNow(tickMs = 60_000): Date {
  const params = useSearchParams();
  const frozenParam = params.get("now");

  const frozen = useMemo(() => {
    if (!frozenParam) return null;
    const d = parseLocal(frozenParam);
    return Number.isNaN(d.getTime()) ? null : d;
  }, [frozenParam]);

  const [tick, setTick] = useState(() => Date.now());

  useEffect(() => {
    if (frozen) return;
    const id = setInterval(() => setTick(Date.now()), tickMs);
    return () => clearInterval(id);
  }, [frozen, tickMs]);

  return useMemo(() => frozen ?? new Date(tick), [frozen, tick]);
}
