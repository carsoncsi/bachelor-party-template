"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTrip } from "@/lib/store";
import { formatTime, parseLocal } from "@/lib/trip-time";
import { formatMoney, ledgerFor } from "@/lib/money";
import { smsUrl, telUrl } from "@/lib/maps-links";
import type { Person, Travel, TravelDirection } from "@/lib/types";
import { LargeTitle } from "@/components/LargeTitle";
import { Segmented } from "@/components/Segmented";
import { Sheet } from "@/components/Sheet";
import { Pill } from "@/components/Button";
import { Row } from "@/components/Group";
import { EmptyState } from "@/components/Mascot";
import { FieldRow, SelectField, TextField } from "@/components/Field";
import { Chevron, IconCar, IconMessage, IconPhone, IconPlane } from "@/components/Icons";

export default function CrewPage() {
  return (
    <Suspense fallback={null}>
      <Crew />
    </Suspense>
  );
}

function Crew() {
  /* Home's "Add your flights" links here with ?add=1. Keying on it means a
     second tap reopens the sheet instead of doing nothing. */
  const params = useSearchParams();
  const add = params.get("add");
  return <CrewBoard key={add ?? "board"} openAdd={!!add} />;
}

function CrewBoard({ openAdd }: { openAdd: boolean }) {
  const { payload, meId } = useTrip();
  const [dir, setDir] = useState<TravelDirection>("in");
  const [addOpen, setAddOpen] = useState(openAdd);
  const [person, setPerson] = useState<Person | null>(null);

  const windows = useMemo(() => pickupWindows(payload!.travel, dir), [payload, dir]);
  /* Same sheet either way — it pre-fills from what you saved — but the
     button has to say so, or "I messed up my arrival" has nowhere to go. */
  const mine = payload!.travel.some((t) => t.personId === meId);
  const label = mine ? "Edit my info" : "+ Add my info";

  return (
    <>
      <LargeTitle title="Crew" />

      <div className="gutter pb-4">
        <Segmented
          options={[{ value: "in", label: "Arrivals" }, { value: "out", label: "Departures" }]}
          value={dir}
          onChange={setDir}
        />
      </div>

      <div className="gutter pb-24">
        {windows.length === 0 ? (
          <EmptyState action={<Pill onClick={() => setAddOpen(true)}>{label}</Pill>}>
            {dir === "in" ? "Nobody's added flights yet." : "Nobody's booked a way home yet."}
          </EmptyState>
        ) : (
          windows.map((w) => (
            <section key={w.key} className="pt-5 first:pt-0">
              <h2 className="group-header">{w.label}</h2>
              <div className="group">
                {w.rows.map((t) => {
                  const p = payload!.people.find((x) => x.id === t.personId)!;
                  const riders = (t.withPersonIds ?? [])
                    .map((id) => payload!.people.find((x) => x.id === id)?.name)
                    .filter(Boolean);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => (p.id === meId ? setAddOpen(true) : setPerson(p))}
                      className="row row-tap items-start"
                      style={{ ["--sep-inset" as string]: `${76 + 28}px` }}
                    >
                      <span className="w-[76px] shrink-0 self-start pt-[2px] text-[15px] tnum text-text-2">
                        {t.approximate ? "~" : ""}{formatTime(t.localTime)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-wide text-[15px] leading-snug">
                          {p.name}
                          {riders.length ? <span className="text-text-2"> + {riders.join(", ")}</span> : null}
                        </span>
                        <span className="block t-meta">
                          {t.mode === "fly" ? (
                            <>
                              <IconPlane size={13} className="mr-1 inline align-[-1px]" />
                              flying{p.id === meId ? <span className="text-accent"> · tap to edit</span> : null}
                            </>
                          ) : (
                            <>
                              <IconCar size={14} className="mr-1 inline align-[-2px]" />
                              driving
                              {t.seatsAvailable ? (
                                <span className="text-accent"> · room for {t.seatsAvailable}</span>
                              ) : null}
                              {p.id === meId ? <span className="text-accent"> · tap to edit</span> : null}
                            </>
                          )}
                        </span>
                      </span>
                      <Chevron className="chevron mt-1.5" />
                    </button>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>

      {/* sticky above the tab bar */}
      <div
        className="fixed inset-x-0 z-30 mx-auto max-w-[560px] gutter"
        style={{ bottom: "calc(var(--tabbar-h) + env(safe-area-inset-bottom, 0px) + 12px)" }}
      >
        <Pill className="w-full shadow-[0_6px_20px_rgba(0,0,0,0.45)]" onClick={() => setAddOpen(true)}>
          {label}
        </Pill>
      </div>

      {/* keyed so it re-seeds from the store each time it opens */}
      <AddMyInfo key={addOpen ? "info-open" : "info-closed"} open={addOpen} onClose={() => setAddOpen(false)} />
      <PersonSheet person={person} onClose={() => setPerson(null)} />
    </>
  );
}

/**
 * Grouping arrivals into pickup windows is the entire value of this screen:
 * it turns a list into a plan without anyone assigning drivers.
 */
function pickupWindows(travel: Travel[], dir: TravelDirection) {
  const rows = travel
    .filter((t) => t.direction === dir)
    .sort((a, b) => a.localTime.localeCompare(b.localTime));

  const out: { key: string; label: string; rows: Travel[] }[] = [];
  const GAP_MIN = 150;

  for (const t of rows) {
    const at = parseLocal(t.localTime);
    const last = out[out.length - 1];
    const lastAt = last ? parseLocal(last.rows[last.rows.length - 1].localTime) : null;
    const sameDay = lastAt && lastAt.toDateString() === at.toDateString();
    const close = lastAt && (at.getTime() - lastAt.getTime()) / 60000 <= GAP_MIN;

    if (last && sameDay && close) last.rows.push(t);
    else out.push({ key: t.id, label: "", rows: [t] });
  }

  for (const w of out) {
    const first = parseLocal(w.rows[0].localTime);
    const last = parseLocal(w.rows[w.rows.length - 1].localTime);
    const day = first.toLocaleDateString("en-US", { weekday: "long" }).toUpperCase();
    // Riders count too — a car of three is three guys to feed.
    const n = w.rows.reduce((a, t) => a + 1 + (t.withPersonIds?.length ?? 0), 0);
    w.label = `${day} · ${hourSpan(first, last)} · ${n} ${n === 1 ? "guy" : "guys"}`;
  }
  return out;
}

/** "1–4 PM", "8–9 PM", "11 AM–1 PM". Always a window, never a point. */
function hourSpan(a: Date, b: Date) {
  const startHour = a.getHours();
  let endHour = b.getHours() + (b.getMinutes() > 0 ? 1 : 0);
  if (endHour <= startHour) endHour = startHour + 1;

  const label = (h24: number) => `${h24 % 12 || 12}`;
  const meridiem = (h24: number) => (h24 % 24 >= 12 ? "PM" : "AM");
  const sameHalf = meridiem(startHour) === meridiem(endHour);

  return sameHalf
    ? `${label(startHour)}–${label(endHour)} ${meridiem(endHour)}`
    : `${label(startHour)} ${meridiem(startHour)}–${label(endHour)} ${meridiem(endHour)}`;
}

/** Tapping a person: Call / Text, their flights, and where they stand. */
function PersonSheet({ person, onClose }: { person: Person | null; onClose: () => void }) {
  const { payload } = useTrip();
  if (!person) return null;
  const ledger = ledgerFor(payload!, person.id);
  const rows = payload!.travel
    .filter((t) => t.personId === person.id)
    .sort((a, b) => a.localTime.localeCompare(b.localTime));

  return (
    <Sheet open={!!person} onClose={onClose} title={person.name}>
      {person.phone ? (
        <div className="flex gap-2 pb-4">
          <a href={telUrl(person.phone)} className="btn btn-secondary btn-sm flex-1">
            <IconPhone size={16} /> Call
          </a>
          <a href={smsUrl(person.phone)} className="btn btn-secondary btn-sm flex-1">
            <IconMessage size={16} /> Text
          </a>
        </div>
      ) : (
        <p className="t-meta pb-4">No number yet.</p>
      )}

      <section>
        <h3 className="group-header">Travel</h3>
        <div className="group">
          {rows.length === 0 ? (
            <Row><span className="t-row text-text-2">Nothing added.</span></Row>
          ) : (
            rows.map((t) => (
              <Row key={t.id}>
                <span className="t-row">{t.direction === "in" ? "Arrives" : "Leaves"}</span>
                <span className="ml-auto text-right">
                  <span className="block t-row tnum">
                    {t.approximate ? "~" : ""}
                    {parseLocal(t.localTime).toLocaleDateString("en-US", { weekday: "short" })}{" "}
                    {formatTime(t.localTime)}
                  </span>
                  <span className="block t-caption">
                    {t.mode === "fly" ? "flying" : "driving"}
                  </span>
                </span>
              </Row>
            ))
          )}
        </div>
      </section>

      {!person.isPayer ? (
        <section className="pt-4">
          <h3 className="group-header">Money</h3>
          <div className="group">
            <Row>
              <span className="t-row">Owes</span>
              <span className="ml-auto t-row tnum">{formatMoney(ledger.owedCents)}</span>
            </Row>
            <Row>
              <span className="t-row">Status</span>
              <span
                className="ml-auto t-row"
                style={{
                  color:
                    ledger.status === "paid" ? "var(--paid)"
                    : ledger.status === "partial" ? "var(--accent)"
                    : "var(--unpaid)",
                }}
              >
                {ledger.status === "paid" ? "Paid up"
                  : ledger.status === "partial" ? `Partial · ${formatMoney(ledger.balanceCents)} left`
                  : "Unpaid"}
              </span>
            </Row>
          </div>
        </section>
      ) : null}
    </Sheet>
  );
}

/** Pre-filled on return visits. Driving swaps flight fields for seats. */
function AddMyInfo({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { payload, meId, saveTravel, setPersonPhone } = useTrip();
  const me = payload!.people.find((p) => p.id === meId) ?? null;
  const days = payload!.trip.days;

  const existing = (d: TravelDirection) =>
    payload!.travel.find((t) => t.personId === meId && t.direction === d);

  const seed = (d: TravelDirection, fallbackDate: string, fallbackTime: string) => {
    const t = existing(d);
    const [date, time] = t ? t.localTime.split("T") : [fallbackDate, fallbackTime];
    return {
      mode: (t?.mode ?? "fly") as Travel["mode"],
      date, time,
      seats: t?.seatsAvailable != null ? String(t.seatsAvailable) : "",
    };
  };

  const [arrive, setArrive] = useState(() => seed("in", days[0].date, "15:00"));
  const [depart, setDepart] = useState(() => seed("out", days[days.length - 1].date, "14:00"));
  const [phone, setPhone] = useState(me?.phone ?? "");

  if (!meId || !me) return null;

  const save = () => {
    const rows: Travel[] = [];
    const build = (d: TravelDirection, f: typeof arrive): Travel => ({
      id: existing(d)?.id ?? `t-${meId}-${d}`,
      personId: meId,
      direction: d,
      mode: f.mode,
      localTime: `${f.date}T${f.time}`,
      approximate: f.mode === "drive",
      airport: f.mode === "fly" ? "DFW" : undefined,
      seatsAvailable: f.mode === "drive" && f.seats ? Number(f.seats) : undefined,
    });
    rows.push(build("in", arrive), build("out", depart));
    saveTravel(rows, meId);
    setPersonPhone(meId, phone.trim());
    onClose();
  };

  const section = (
    title: string,
    d: TravelDirection,
    f: typeof arrive,
    set: (v: typeof arrive) => void,
  ) => (
    <section className="pt-4 first:pt-0">
      <h3 className="group-header">{title}</h3>
      <div className="pb-2">
        <Segmented
          options={[{ value: "fly", label: "Flying" }, { value: "drive", label: "Driving" }]}
          value={f.mode}
          onChange={(mode) => set({ ...f, mode })}
        />
      </div>
      <div className="group">
        <FieldRow label="Day">
          <SelectField value={f.date} onChange={(e) => set({ ...f, date: e.target.value })}>
            {days.map((d) => <option key={d.key} value={d.date}>{d.label}</option>)}
          </SelectField>
        </FieldRow>
        <FieldRow label={f.mode === "fly" ? "Flight time" : d === "in" ? "Arrives" : "Leaves"}>
          <TextField type="time" value={f.time} onChange={(e) => set({ ...f, time: e.target.value })} />
        </FieldRow>
        {f.mode === "fly" ? null : (
          <FieldRow label="Seats free">
            <TextField type="number" inputMode="numeric" min={0} max={7} placeholder="0" value={f.seats}
              onChange={(e) => set({ ...f, seats: e.target.value })} />
          </FieldRow>
        )}
      </div>
    </section>
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`${me.name}'s travel`}
      footer={<Pill className="w-full" onClick={save}>Save</Pill>}
    >
      {section("Getting there", "in", arrive, setArrive)}
      {section("Getting home", "out", depart, setDepart)}
      <section className="pt-4">
        <h3 className="group-header">So we can find you</h3>
        <div className="group">
          <FieldRow label="Phone">
            <TextField type="tel" inputMode="tel" placeholder="(406) 555-1212" value={phone}
              onChange={(e) => setPhone(e.target.value)} />
          </FieldRow>
        </div>
      </section>
    </Sheet>
  );
}
