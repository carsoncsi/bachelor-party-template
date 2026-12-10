import type { DayKey, Trip } from "./types";

/**
 * Date helpers. All trip dates are floating local times — "2026-10-16T13:42"
 * means 1:42 PM wherever the trip is, wherever you're reading it from. Parsing them
 * with `new Date(str)` in a browser gives local time, which is what we want.
 */

const DAY_CODES: DayKey[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const DAY_LABEL: Record<DayKey, string> = {
  sun: "Sunday", mon: "Monday", tue: "Tuesday", wed: "Wednesday",
  thu: "Thursday", fri: "Friday", sat: "Saturday",
};

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The trip's days, derived from the date range rather than stored, so they
 * can never drift out of sync with it. Keyed by weekday code, which is what
 * itinerary.day holds — so a trip is at most seven days.
 */
export function daysFrom(startDate: string, endDate: string): Trip["days"] {
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  const days: Trip["days"] = [];
  for (const d = new Date(start); d <= end && days.length < 7; d.setDate(d.getDate() + 1)) {
    const key = DAY_CODES[d.getDay()];
    days.push({
      key,
      date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
      label: DAY_LABEL[key],
      short: key.toUpperCase(),
    });
  }
  return days;
}

export function parseLocal(iso: string): Date {
  const [d, t = "00:00"] = iso.split("T");
  const [y, m, day] = d.split("-").map(Number);
  const [hh, mm] = t.split(":").map(Number);
  return new Date(y, m - 1, day, hh, mm, 0, 0);
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function formatTime(iso: string): string {
  const d = parseLocal(iso);
  let h = d.getHours();
  const m = d.getMinutes();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, "0")} ${ampm}`;
}

/** "7:30 PM" from a bare "19:30". */
export function formatClock(hhmm: string): string {
  const [h24, m] = hhmm.split(":").map(Number);
  let h = h24;
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, "0")} ${ampm}`;
}

export type TripPhase = "before" | "during" | "after";

export interface TripClock {
  phase: TripPhase;
  /** Whole days until the first day. 0 on the day itself. */
  daysOut: number;
  /** Used inside 48 hours. */
  hoursOut: number;
  /** 1-indexed day of the trip while `during`. */
  dayNumber: number;
  totalDays: number;
  todayKey: DayKey | null;
}

export function tripClock(trip: Trip, now: Date): TripClock {
  const first = parseLocal(trip.startDate);
  const last = parseLocal(trip.endDate);
  const today = startOfDay(now);
  const totalDays = trip.days.length;

  const msPerDay = 86_400_000;
  const daysOut = Math.round((startOfDay(first).getTime() - today.getTime()) / msPerDay);
  const hoursOut = Math.max(0, Math.floor((first.getTime() - now.getTime()) / 3_600_000));

  const todayKey =
    trip.days.find((d) => d.date === toDateKey(today))?.key ?? null;

  let phase: TripPhase = "before";
  if (today.getTime() > startOfDay(last).getTime()) phase = "after";
  else if (today.getTime() >= startOfDay(first).getTime()) phase = "during";

  const dayNumber =
    phase === "during"
      ? Math.round((today.getTime() - startOfDay(first).getTime()) / msPerDay) + 1
      : 0;

  return { phase, daysOut, hoursOut, dayNumber, totalDays, todayKey };
}

export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** "Oct 15 – 18" */
export function formatDateRange(trip: Trip): string {
  const a = parseLocal(trip.startDate);
  const b = parseLocal(trip.endDate);
  const month = a.toLocaleDateString("en-US", { month: "short" });
  const monthB = b.toLocaleDateString("en-US", { month: "short" });
  return month === monthB
    ? `${month} ${a.getDate()} – ${b.getDate()}`
    : `${month} ${a.getDate()} – ${monthB} ${b.getDate()}`;
}

export const NUMBER_WORDS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
  "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
  "seventeen", "eighteen", "nineteen", "twenty",
];

/** The optional hotel is the trip's first night: "Thursday", "Friday", … */
export const firstNight = (trip: Trip) => trip.days[0]?.label ?? "First night";

/** "nine", or "23" past twenty. */
export const countWord = (n: number) => NUMBER_WORDS[n] ?? String(n);
