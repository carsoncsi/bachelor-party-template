"use client";

import { useEffect, useRef, useState } from "react";
import { useTrip } from "@/lib/store";
import { formatMoney, participantsOf, sharesFor } from "@/lib/money";
import { copyText } from "@/lib/maps-links";
import { LargeTitle } from "@/components/LargeTitle";
import { PlaceHero } from "@/components/PlaceCard";
import { RsvpControl } from "@/components/RsvpControl";
import { CopyAddress } from "@/components/DirectionsSheet";
import { Row, ValueRow } from "@/components/Group";
import { Chevron, IconCopy } from "@/components/Icons";
import { useToast } from "@/components/Toast";
import { EmptyState } from "@/components/Mascot";
import { countWord, firstNight } from "@/lib/trip-time";

/**
 * The lodging, drawn as a sequence: an optional first-night hotel that
 * splits by RSVP, then the main stay where everyone sleeps. Either one
 * hides when its place id is empty.
 */
export default function StaysPage() {
  const { payload, meId } = useTrip();
  const trip = payload!.trip;
  const hotel = payload!.places.find((p) => p.id === trip.hotelPlaceId) ?? null;
  const airbnb = payload!.places.find((p) => p.id === trip.airbnbPlaceId) ?? null;
  const days = trip.days;
  /* The main stay starts the night after the hotel, if there is one. */
  const mainFrom = hotel ? days[1] : days[0];
  const last = days[days.length - 1];
  const nights = Math.max(0, days.length - 1 - (hotel ? 1 : 0));
  const everyone = `all ${countWord(payload!.people.length)}`;

  const hotelExpense = payload!.expenses.find((e) => e.participantsFrom === "hotelRsvp");
  const hotelShares = hotelExpense
    ? sharesFor(hotelExpense, payload!.people, payload!.hotelRsvp)
    : null;
  const hotelShare = hotelShares
    ? (meId ? hotelShares.get(meId) : undefined) ?? [...hotelShares.values()][0] ?? null
    : null;
  const hotelHeads = hotelExpense ? participantsOf(hotelExpense, payload!.hotelRsvp, payload!.people).length : 0;

  return (
    <>
      <LargeTitle title="Stays" />

      <div className="gutter">
        {!hotel && !airbnb ? (
          <EmptyState>No place to sleep yet. Working on it.</EmptyState>
        ) : null}

        {/* ── the optional first night ───────────────────────── */}
        {hotel ? (<>
        <section id="first-night" className="scroll-mt-16">
          <h2 className="group-header">{firstNight(trip)} · optional</h2>
          <PlaceHero
            place={hotel}
            priority
            subtitle={
              <>
                One night
                {hotelShare != null && hotelHeads > 0
                  ? ` · ${formatMoney(hotelShare)} each, split ${hotelHeads} way${hotelHeads === 1 ? "" : "s"}`
                  : ""}
              </>
            }
          />
          {trip.hotel && Object.values(trip.hotel).some(Boolean) ? (
            <div className="group mt-4">
              {trip.hotel.checkIn ? <ValueRow label="Check in" value={trip.hotel.checkIn} /> : null}
              {trip.hotel.checkOut ? <ValueRow label="Check out" value={trip.hotel.checkOut} /> : null}
              {trip.hotel.room ? <ValueRow label="Room" value={trip.hotel.room} /> : null}
              {trip.hotel.confirmation ? <Confirmation code={trip.hotel.confirmation} /> : null}
            </div>
          ) : null}
          <RsvpControl />
        </section>

        {/* Vertical hairline — reads as a sequence, not two cards */}
        {airbnb ? (
        <div className="flex flex-col items-center py-5" aria-hidden>
          <span className="h-10 w-px" style={{ background: "var(--separator)" }} />
          <svg width="11" height="7" viewBox="0 0 11 7" fill="none" className="mt-[-1px]">
            <path d="M1 1l4.5 4.5L10 1" stroke="rgba(245,233,208,0.3)" strokeWidth="1.6"
              strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        ) : null}
        </>) : null}

        {/* ── the main stay ──────────────────────────────────── */}
        {airbnb && mainFrom ? (
        <section>
          <h2 className="group-header">
            {mainFrom.short === last.short ? mainFrom.short : `${mainFrom.short} – ${last.short}`} · {everyone}
          </h2>
          <PlaceHero
            place={airbnb}
            priority={!hotel}
            subtitle={`${countWord(nights).replace(/^./, (c) => c.toUpperCase())} night${nights === 1 ? "" : "s"}. ${everyone.replace(/^./, (c) => c.toUpperCase())}.`}
          />

          <div className="group mt-4">
            <Row>
              <span className="t-row shrink-0">Address</span>
              <span className="ml-auto text-right">
                <CopyAddress address={airbnb.address} className="text-[15px] justify-end" />
              </span>
            </Row>
            <ValueRow label="Check in" value={trip.checkIn} />
            <ValueRow label="Check out" value={trip.checkOut} />
            {/* Absent until the rental hands them over — a fake door code is
                worse than no row at all. */}
            {trip.doorCode ? <DoorCode code={trip.doorCode} /> : null}
            {trip.wifi ? (
              <WifiRow network={trip.wifi.network} password={trip.wifi.password} />
            ) : null}
          </div>
        </section>
        ) : null}
      </div>
    </>
  );
}

/** Tap reveals, auto-hides after 5s. */
function DoorCode({ code }: { code: string }) {
  const [shown, setShown] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  return (
    <button
      type="button"
      className="row row-tap"
      onClick={() => {
        setShown((s) => !s);
        if (timer.current) clearTimeout(timer.current);
        if (!shown) timer.current = setTimeout(() => setShown(false), 5000);
      }}
    >
      <span className="t-row">Door code</span>
      <span className="ml-auto t-row tnum" style={{ color: shown ? "var(--text)" : "var(--text-2)" }}>
        {shown ? code : "••••"}
      </span>
      <Chevron className="chevron" />
    </button>
  );
}

/** Tap copies it — whoever gets to the desk first needs it. */
function Confirmation({ code }: { code: string }) {
  const toast = useToast();
  return (
    <button
      type="button"
      className="row row-tap"
      onClick={async () => toast((await copyText(code)) ? "Confirmation copied" : "Couldn't copy")}
    >
      <span className="t-row shrink-0">Confirmation</span>
      <span className="ml-auto whitespace-nowrap text-[15px] tnum">{code}</span>
      <IconCopy className="text-text-3" size={16} />
    </button>
  );
}

/** Tap copies the password. */
function WifiRow({ network, password }: { network: string; password: string }) {
  const toast = useToast();
  return (
    <button
      type="button"
      className="row row-tap"
      onClick={async () => toast((await copyText(password)) ? "Wi-Fi password copied" : "Couldn't copy")}
    >
      <span className="t-row">Wi-Fi</span>
      <span className="ml-auto t-row">{network}</span>
      <IconCopy className="text-text-3" size={16} />
    </button>
  );
}
