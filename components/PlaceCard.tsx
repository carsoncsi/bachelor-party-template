"use client";

import { useState } from "react";
import type { Place } from "@/lib/types";
import { formatClock } from "@/lib/trip-time";
import { Photo } from "./Photo";
import { DirectionsSheet, CopyAddress } from "./DirectionsSheet";
import { Pill } from "./Button";
import { IconDirections, IconExternal, IconPhone } from "./Icons";
import { Sheet } from "./Sheet";
import { telUrl } from "@/lib/maps-links";

/**
 * Every location is one object with three renditions.
 * Text sits BELOW the photo, never overlaid — a gradient scrim over a photo
 * is a dark-UI idiom and reads muddy on white. Apple puts the caption under.
 */

/** Swipe through a place's photos; one photo renders plain. */
function PhotoCarousel({ place, priority }: { place: Place; priority?: boolean }) {
  const shots = place.photos?.length ? place.photos : [place.photoUrl];
  const [i, setI] = useState(0);
  if (shots.length === 1) {
    return <Photo src={shots[0]} alt={place.name} kind="hero" priority={priority} />;
  }
  return (
    <>
      <div
        className="no-bar flex snap-x snap-mandatory gap-2 overflow-x-auto"
        onScroll={(e) => {
          const el = e.currentTarget;
          setI(Math.round(el.scrollLeft / (el.clientWidth + 8)));
        }}
      >
        {shots.map((s, n) => (
          <div key={s} className="w-full shrink-0 snap-center">
            <Photo src={s} alt={`${place.name}, photo ${n + 1}`} kind="hero" priority={priority && n === 0} />
          </div>
        ))}
      </div>
      {/* dots below, not over — nothing sits on top of a photo */}
      <div className="flex justify-center gap-1.5 pt-2.5">
        {shots.map((s, n) => (
          <span
            key={s}
            className="h-[6px] w-[6px] rounded-full transition-colors"
            style={{ background: n === i ? "var(--accent)" : "rgba(245,233,208,0.25)" }}
          />
        ))}
      </div>
    </>
  );
}

export function PlaceHero({
  place, subtitle, priority, actions = true,
}: {
  place: Place;
  subtitle?: React.ReactNode;
  priority?: boolean;
  actions?: boolean;
}) {
  const [dir, setDir] = useState(false);

  return (
    <div>
      <PhotoCarousel place={place} priority={priority} />

      <h3 className="t-card-title pt-3">{place.name}</h3>
      {subtitle ? <p className="t-meta pt-0.5">{subtitle}</p> : null}

      {actions ? (
        <div className="flex items-center gap-2 pt-3">
          <Pill variant="secondary" size="sm" onClick={() => setDir(true)}>
            <IconDirections size={16} />
            Directions
          </Pill>
          <CopyAddress address={place.address} label="Copy" className="ml-1 font-wide text-[11px] uppercase tracking-[0.1em]" />
          {place.phone ? (
            <a href={telUrl(place.phone)} className="link ml-auto p-2" aria-label={`Call ${place.name}`}>
              <IconPhone size={19} />
            </a>
          ) : null}
        </div>
      ) : null}

      <DirectionsSheet place={place} open={dir} onClose={() => setDir(false)} />
    </div>
  );
}

/** Home "up next" — photo, name, when + how far, one action. */
export function PlaceCompact({
  place, when, meta, priority,
}: { place: Place; when?: string; meta?: string; priority?: boolean }) {
  const [dir, setDir] = useState(false);
  return (
    <div>
      <Photo src={place.photoUrl} alt={place.name} kind="hero" priority={priority} />
      <h3 className="t-card-title pt-3">{place.name}</h3>
      <p className="t-meta pt-0.5 tnum">
        {[when, meta].filter(Boolean).join(" · ")}
      </p>
      <div className="pt-3">
        <Pill variant="secondary" size="sm" onClick={() => setDir(true)}>
          <IconDirections size={16} />
          Directions
        </Pill>
      </div>
      <DirectionsSheet place={place} open={dir} onClose={() => setDir(false)} />
    </div>
  );
}

/** 2-col grid card — Stays "Places". Directions and copy come free. */
export function PlaceTile({ place }: { place: Place }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="press-card block w-full text-left">
        <Photo src={place.photoUrl} alt={place.name} kind="grid" sizes="(max-width: 520px) 45vw, 240px" />
        <p className="truncate pt-2 font-wide text-[14px]">{place.name}</p>
        <p className="line-clamp-1 min-h-[20px] t-meta">{place.note ?? ""}</p>
      </button>
      <PlaceDetailSheet place={place} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** The one detail sheet every place row and tile opens. */
export function PlaceDetailSheet({
  place, open, onClose, title, time, cost, note, extra,
}: {
  place?: Place;
  /** What we're doing there, when it isn't just the place — "Paintball", a show. */
  title?: string;
  open: boolean;
  onClose: () => void;
  time?: string;
  cost?: string;
  note?: React.ReactNode;
  extra?: React.ReactNode;
}) {
  const [dir, setDir] = useState(false);
  if (!place) return null;
  return (
    <>
      <Sheet open={open} onClose={onClose}>
        <PhotoCarousel place={place} />
        <h2 className="t-card-title pt-3">{title ?? place.name}</h2>
        <p className="t-meta pt-0.5">
          {[time ? formatClock(time) : null, title ? place.name : null, cost].filter(Boolean).join(" · ")}
        </p>

        <div className="flex flex-wrap items-center gap-2 pt-3">
          <Pill size="sm" onClick={() => setDir(true)}>
            <IconDirections size={16} />
            Directions
          </Pill>
          {place.phone ? (
            <a href={telUrl(place.phone)} className="btn btn-secondary btn-sm">
              <IconPhone size={16} /> Call
            </a>
          ) : null}
          {place.url ? (
            <a href={place.url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
              <IconExternal size={15} /> Site
            </a>
          ) : null}
        </div>

        <div className="group mt-4">
          <div className="row items-start">
            <span className="t-row shrink-0">Address</span>
            <span className="ml-auto text-right">
              <CopyAddress address={place.address} className="text-[15px] justify-end" />
            </span>
          </div>
        </div>

        {note ?? (place.note ? <p className="t-meta pt-3">{place.note}</p> : null)}
        {extra}
      </Sheet>
      <DirectionsSheet place={place} open={dir} onClose={() => setDir(false)} />
    </>
  );
}
