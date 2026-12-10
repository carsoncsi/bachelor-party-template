"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTrip } from "@/lib/store";
import { useNow } from "@/lib/use-now";
import { formatClock, parseLocal, tripClock } from "@/lib/trip-time";
import type { DayKey, ItineraryItem } from "@/lib/types";
import { LargeTitle } from "@/components/LargeTitle";
import { PlacesGrid } from "@/components/PlacesGrid";
import { PlaceDetailSheet } from "@/components/PlaceCard";
import { Photo } from "@/components/Photo";
import { Chevron } from "@/components/Icons";

/**
 * The whole weekend as one timeline. Four days, a stitched line down the
 * left, a brass dot per stop. A stop with a place is a tile that opens that
 * place's page — photos, address, directions, site. A stop without one
 * ("dinner downtown") stays a line you read.
 * Times show only where one is real. Arrivals and departures are NOT here —
 * It was tried and it cluttered the day; they live on Crew.
 */
export default function PlanPage() {
  return (
    <Suspense fallback={null}>
      <Plan />
    </Suspense>
  );
}

function Plan() {
  const { payload } = useTrip();
  const params = useSearchParams();
  const now = useNow();
  const trip = payload!.trip;
  const clock = useMemo(() => tripClock(trip, now), [trip, now]);
  const linked = params.get("day") as DayKey | null;
  /* Hold the id, not the object — the sheet re-reads after a refresh. */
  const [openId, setOpenId] = useState<string | null>(null);
  const openStop = payload!.itinerary.find((i) => i.id === openId);
  const placeOf = (id?: string) => payload!.places.find((p) => p.id === id);

  /* The Home strip deep-links a day; mid-trip, land on today. Deferred a
     tick so the layout's scroll restore (a parent effect) runs first. */
  useEffect(() => {
    const key = linked ?? clock.todayKey;
    if (!key) return;
    const t = setTimeout(() => {
      document.getElementById(`day-${key}`)?.scrollIntoView({ block: "start" });
    }, 0);
    return () => clearTimeout(t);
  }, [linked, clock.todayKey]);

  return (
    <>
      <LargeTitle title="Plan" />

      <div className="gutter">
        {trip.days.map((d) => {
          const stops: ItineraryItem[] = payload!.itinerary.filter((i) => i.day === d.key);
          const isToday = d.key === clock.todayKey;
          /* The next clocked stop that hasn't happened yet, today only. */
          const nextId = isToday
            ? stops.find((s) => s.time && parseLocal(`${d.date}T${s.time}`) >= now)?.id
            : undefined;

          return (
            <section
              key={d.key}
              id={`day-${d.key}`}
              className="pt-7 first:pt-1"
              style={{ scrollMarginTop: "calc(var(--nav-h) + env(safe-area-inset-top, 0px) + 8px)" }}
            >
              <h2 className="group-header" style={isToday ? { color: "var(--accent)" } : undefined}>
                {d.label} · {monthDay(d.date)}{isToday ? " · today" : ""}
              </h2>

              <ol className="timeline">
                {stops.length === 0 ? (
                  <li className="tl-item"><span className="tl-title text-text-2">Nothing on the schedule.</span></li>
                ) : (
                  stops.map((s) => {
                    const place = placeOf(s.placeId);
                    const text = (
                      <>
                        <span className="tl-title">{s.title}</span>
                        {s.time || s.subtitle ? (
                          <span className="tl-meta">
                            {s.time ? <span className="tl-time">{formatClock(s.time)}</span> : null}
                            {s.time && s.subtitle ? " · " : null}
                            {s.subtitle}
                          </span>
                        ) : null}
                      </>
                    );
                    return (
                      <li key={s.id} className={`tl-item ${s.id === nextId ? "tl-next" : ""}`}>
                        {place ? (
                          <button type="button" onClick={() => setOpenId(s.id)} className="tl-tile press-card">
                            <Photo
                              src={place.photos?.[0] ?? place.photoUrl}
                              alt={place.name}
                              kind="thumb"
                              className="w-16 shrink-0"
                            />
                            <span className="min-w-0 flex-1">{text}</span>
                            <Chevron className="chevron shrink-0" />
                          </button>
                        ) : text}
                      </li>
                    );
                  })
                )}
              </ol>
            </section>
          );
        })}

        <PlacesGrid />
      </div>

      <PlaceDetailSheet
        place={placeOf(openStop?.placeId)}
        open={!!openStop}
        onClose={() => setOpenId(null)}
        title={openStop?.title}
        time={openStop?.time}
        note={
          <>
            {openStop?.subtitle ? <p className="t-meta pt-3">{openStop.subtitle}</p> : null}
            {placeOf(openStop?.placeId)?.note ? (
              <p className="t-meta pt-3">{placeOf(openStop?.placeId)!.note}</p>
            ) : null}
          </>
        }
      />
    </>
  );
}

/** "Oct 22" */
function monthDay(date: string): string {
  return new Date(`${date}T12:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
