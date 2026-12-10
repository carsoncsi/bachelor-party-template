"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useTrip } from "@/lib/store";
import { useNow } from "@/lib/use-now";
import { openNamePicker } from "@/lib/ui-events";
import { firstNight, formatDateRange, NUMBER_WORDS, parseLocal, toDateKey, tripClock } from "@/lib/trip-time";
import { formatMoney, ledgerFor } from "@/lib/money";
import { Countdown } from "@/components/Countdown";
import { DayStrip } from "@/components/DayStrip";
import { PlaceCompact } from "@/components/PlaceCard";
import { Photo } from "@/components/Photo";
import { Chevron } from "@/components/Icons";
import { Marquee } from "@/components/Marquee";

/**
 * Giant countdown → the weekend as a four-day strip → your open to-dos.
 * Nothing else. No summaries of other tabs, no balance hero.
 */
export default function HomePage() {
  const { payload, meId } = useTrip();
  const now = useNow();
  const trip = payload!.trip;
  const clock = useMemo(() => tripClock(trip, now), [trip, now]);

  const ledger = meId ? ledgerFor(payload!, meId) : null;
  const me = payload!.people.find((p) => p.id === meId) ?? null;

  /* YOUR MOVE lists only what's unfinished. Finished items leave the list. */
  const todos: { key: string; label: React.ReactNode; href: string }[] = [];
  if (me) {
    const hasArrival = payload!.travel.some((t) => t.personId === me.id && t.direction === "in");
    if (!hasArrival) todos.push({ key: "travel", label: "Add your flights", href: "/crew?add=1" });

    const rsvp = payload!.hotelRsvp[me.id];
    if (trip.hotelPlaceId && rsvp == null && !trip.hotelRsvpLockedAt) {
      todos.push({ key: "rsvp", label: `${firstNight(trip)} hotel?`, href: "/stays#first-night" });
    }
    if (!me.phone) todos.push({ key: "phone", label: "Add your number", href: "/crew?add=1" });

    if (ledger && !me.isPayer && ledger.balanceCents > 0) {
      todos.push({
        key: "money",
        label: (
          <>
            You owe <span className="tnum text-accent">{formatMoney(ledger.balanceCents)}</span>
          </>
        ),
        href: "/money",
      });
    }
  }

  const nextUp = useMemo(() => findNextUp(payload!, now), [payload, now]);

  return (
    <div className="gutter">
      {/* not you? — small, top-right, reopens the name picker */}
      <div className="flex justify-end pt-3 pb-1">
        <button type="button" onClick={openNamePicker} className="btn-tertiary">
          {me ? `${me.name} · not you?` : "who's this?"}
        </button>
      </div>

      <p className="t-eyebrow pt-1 text-center">{trip.name}</p>
      <h1 className="pt-1 text-center"><Marquee size={37}>{trip.city.toUpperCase()}</Marquee></h1>

      {clock.phase === "before" ? (
        <>
          <p className="t-dateline pt-2 text-center">{formatDateRange(trip)}</p>
          <Countdown clock={clock} />
        </>
      ) : clock.phase === "during" ? (
        <p className="t-dateline pt-2 text-center">
          Day {clock.dayNumber} of {NUMBER_WORDS[clock.totalDays] ?? clock.totalDays}
        </p>
      ) : (
        <p className="t-dateline pt-2 text-center">That happened.</p>
      )}

      {clock.phase === "during" && nextUp ? (
        <section className="pt-6">
          <h2 className="group-header">
            Up next{nextUp.inMinutes != null ? ` · ${relative(nextUp.inMinutes)}` : ""}
          </h2>
          <PlaceCompact
            place={nextUp.place}
            when={nextUp.when}
            meta={nextUp.item.subtitle}
            priority
          />
        </section>
      ) : null}

      <section className="pt-6">
        <h2 className="group-header">The weekend</h2>
        <DayStrip
          trip={trip}
          itinerary={payload!.itinerary}
          todayKey={clock.todayKey}
          showChecks={clock.phase !== "before"}
          allPast={clock.phase === "after"}
        />
      </section>

      {clock.phase === "after" ? (
        <AfterBlock />
      ) : (
        <section className="pt-7">
          <h2 className="group-header">Your move</h2>
          <div className="group">
            {todos.length === 0 ? (
              <div className="row">
                <span className="t-row text-text-2">You&rsquo;re all set.</span>
              </div>
            ) : (
              todos.map((t) => (
                <Link key={t.key} href={t.href} className="row row-tap">
                  <span className="t-row">{t.label}</span>
                  <Chevron className="chevron ml-auto" />
                </Link>
              ))
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function AfterBlock() {
  const { payload, meId } = useTrip();
  const ledger = meId ? ledgerFor(payload!, meId) : null;
  const me = payload!.people.find((p) => p.id === meId);
  const shots = payload!.places.filter((p) => p.category !== "travel").slice(0, 6);

  return (
    <>
      {ledger && me && !me.isPayer && ledger.balanceCents > 0 ? (
        <section className="pt-7">
          <div className="group">
            <Link href="/money" className="row row-tap">
              <span className="t-row">
                You owe <span className="tnum text-accent">{formatMoney(ledger.balanceCents)}</span>
              </span>
              <Chevron className="chevron ml-auto" />
            </Link>
          </div>
        </section>
      ) : null}

      <section className="pt-7">
        <h2 className="group-header">The evidence</h2>
        <div className="grid grid-cols-2 gap-2">
          {shots.map((p) => (
            <Photo key={p.id} src={p.photoUrl} alt={p.name} kind="grid" sizes="45vw" />
          ))}
        </div>
      </section>
    </>
  );
}

function relative(min: number): string {
  if (min <= 0) return "now";
  if (min < 60) return `in ${min} min`;
  const h = Math.round(min / 60);
  return `in ${h} ${h === 1 ? "hour" : "hours"}`;
}

function findNextUp(payload: NonNullable<ReturnType<typeof useTrip>["payload"]>, now: Date) {
  const dayDate = new Map(payload.trip.days.map((d) => [d.key, d.date]));
  const withTime = payload.itinerary
    .filter((i) => i.time && i.placeId)
    .map((i) => ({ item: i, at: parseLocal(`${dayDate.get(i.day)}T${i.time}`) }))
    .sort((a, b) => a.at.getTime() - b.at.getTime());

  /* Something that started in the last 90 minutes is still "up next" — you're
     standing in it. Otherwise, the next thing that hasn't happened. */
  const GRACE = 90 * 60_000;
  const current = [...withTime]
    .reverse()
    .find((x) => x.at.getTime() <= now.getTime() && now.getTime() - x.at.getTime() < GRACE);
  const next = current ?? withTime.find((x) => x.at.getTime() >= now.getTime()) ?? null;
  if (!next) return null;
  const place = payload.places.find((p) => p.id === next.item.placeId);
  if (!place) return null;

  const mins = Math.round((next.at.getTime() - now.getTime()) / 60000);
  const sameDay = toDateKey(next.at) === toDateKey(now);
  return {
    item: next.item,
    place,
    when: next.item.time
      ? new Date(next.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
      : undefined,
    inMinutes: sameDay && mins <= 0 ? 0 : sameDay && mins < 360 ? mins : null,
  };
}
