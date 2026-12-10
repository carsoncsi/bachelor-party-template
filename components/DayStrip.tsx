"use client";

import Link from "next/link";
import type { DayKey, ItineraryItem, Trip } from "@/lib/types";
import { Chevron, IconCheck } from "./Icons";

/**
 * The weekend as a four-day strip. Rows are tappable and deep-link to that
 * day in Plan — that's what keeps the strip functional instead of decorative.
 */
export function DayStrip({
  trip, itinerary, todayKey, showChecks, allPast,
}: {
  trip: Trip;
  itinerary: ItineraryItem[];
  todayKey: DayKey | null;
  showChecks?: boolean;
  /** The trip is over — every day gets its tick. */
  allPast?: boolean;
}) {
  const order = trip.days.map((d) => d.key);
  const todayIndex = todayKey ? order.indexOf(todayKey) : -1;

  return (
    <div className="group">
      {trip.days.map((d, i) => {
        const items = itinerary.filter((it) => it.day === d.key);
        const summary = summarize(items);
        const isToday = d.key === todayKey;
        const isPast = allPast || (showChecks && todayIndex >= 0 && i < todayIndex);

        return (
          <Link
            key={d.key}
            href={`/plan?day=${d.key}`}
            className="row row-tap"
            style={{ ["--sep-inset" as string]: `${52 + 28}px` }}
          >
            <span
              className="w-[52px] shrink-0 font-wide text-[11px] font-bold tracking-[0.12em]"
              style={{ color: isToday ? "var(--text)" : "var(--accent)" }}
            >
              {d.short}
            </span>
            <span
              className="min-w-0 flex-1 truncate text-[16px]"
              style={{ color: isToday ? "var(--accent)" : undefined, fontWeight: isToday ? 600 : 400 }}
            >
              {summary}
            </span>
            {isPast ? (
              <IconCheck className="ml-auto shrink-0 text-text-3" size={17} />
            ) : (
              <Chevron className="chevron ml-auto" />
            )}
          </Link>
        );
      })}
    </div>
  );
}

/** Three stops, deduped — two rows at the same spot in a row read as one. */
function summarize(items: ItineraryItem[]): string {
  if (items.length === 0) return "Nothing scheduled";
  return [...new Set(items.map((i) => i.short ?? i.title))].slice(0, 3).join(" · ");
}
