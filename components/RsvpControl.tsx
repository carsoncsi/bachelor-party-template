"use client";

import { useState } from "react";
import { useTrip } from "@/lib/store";
import { Pill } from "./Button";
import { Sheet } from "./Sheet";
import { Chevron, IconCheck, IconMessage } from "./Icons";
import { Row } from "./Group";
import { smsUrl } from "@/lib/maps-links";
import { firstNight } from "@/lib/trip-time";

/**
 * Three states, and that matters: unanswered is not "no".
 * The organizer needs to know who to chase, and the room count depends on it.
 *
 * Once he books, `hotelRsvpLockedAt` turns this into a read-only row —
 * he can't refund a room someone backs out of. Locking is a manual admin
 * action, not a date.
 */
export function RsvpControl() {
  const { payload, meId, setHotelRsvp, isAdmin, setHotelLock } = useTrip();
  const night = firstNight(payload!.trip);
  const [listOpen, setListOpen] = useState(false);
  const rsvp = payload!.hotelRsvp;
  const locked = !!payload!.trip.hotelRsvpLockedAt;

  const people = payload!.people.slice().sort((a, b) => a.sortOrder - b.sortOrder);
  const inList = people.filter((p) => rsvp[p.id] === "in");
  const outList = people.filter((p) => rsvp[p.id] === "out");
  const waiting = people.filter((p) => rsvp[p.id] == null);

  const mine = meId ? rsvp[meId] ?? null : null;

  return (
    <>
      <div className="group mt-4">
        {locked ? (
          <Row>
            <span className="t-row">Coming {night}?</span>
            <span className="ml-auto t-row" style={{ color: mine === "in" ? "var(--paid)" : "var(--text-2)" }}>
              {mine === "in" ? "You're in" : mine === "out" ? "You're out" : "Didn't answer"}
            </span>
          </Row>
        ) : (
          <Row>
            <span className="t-row">Coming {night}?</span>
            <span className="ml-auto flex gap-2">
              <Pill size="sm" variant="secondary" on={mine === "in"}
                onClick={() => meId && setHotelRsvp(meId, mine === "in" ? null : "in")}
                disabled={!meId}>
                {mine === "in" ? <IconCheck size={15} /> : null}
                I&rsquo;m in
              </Pill>
              <Pill size="sm" variant="secondary" on={mine === "out"}
                onClick={() => meId && setHotelRsvp(meId, mine === "out" ? null : "out")}
                disabled={!meId}>
                Nah
              </Pill>
            </span>
          </Row>
        )}

        <button type="button" onClick={() => setListOpen(true)} className="row row-tap">
          <span className="t-row">In so far</span>
          <span className="ml-auto t-row tnum">{inList.length}</span>
          <Chevron className="chevron" />
        </button>

        {waiting.length > 0 ? (
          <Row>
            <span className="t-row">Waiting on</span>
            <span className="ml-auto t-row tnum text-text-2">{waiting.length}</span>
          </Row>
        ) : null}

        {isAdmin ? (
          <button type="button" onClick={() => setHotelLock(!locked)} className="row row-tap">
            <span className="t-row text-accent">{locked ? "Unlock the RSVP" : "Lock it — rooms are booked"}</span>
          </button>
        ) : null}
      </div>

      {locked ? (
        <p className="t-caption px-1 pt-2">Rooms are booked. The list is final.</p>
      ) : null}

      <Sheet open={listOpen} onClose={() => setListOpen(false)} title={`${night} night`}>
        {[
          { head: `In · ${inList.length}`, list: inList, tone: "var(--paid)" },
          { head: `Waiting on · ${waiting.length}`, list: waiting, tone: "var(--text-2)" },
          { head: `Out · ${outList.length}`, list: outList, tone: "var(--text-2)" },
        ]
          .filter((g) => g.list.length > 0)
          .map((g) => (
            <section key={g.head} className="pt-4 first:pt-0">
              <h3 className="group-header">{g.head}</h3>
              <div className="group">
                {g.list.map((p) => (
                  <Row key={p.id}>
                    <span className="t-row">{p.name}</span>
                    {isAdmin && rsvp[p.id] == null && p.phone ? (
                      <a
                        href={smsUrl(p.phone)}
                        className="ml-auto btn btn-secondary btn-sm"
                      >
                        <IconMessage size={15} /> Nudge
                      </a>
                    ) : (
                      <span className="ml-auto t-row" style={{ color: g.tone }}>
                        {rsvp[p.id] === "in" ? "In" : rsvp[p.id] === "out" ? "Out" : "—"}
                      </span>
                    )}
                  </Row>
                ))}
              </div>
            </section>
          ))}
      </Sheet>
    </>
  );
}
