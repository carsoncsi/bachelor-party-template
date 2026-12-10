import { select } from "./db";
import { daysFrom } from "./trip-time";
import type {
  DayKey, Expense, ExpenseStatus, ItineraryItem, Payment, Person,
  Place, PlaceCategory, RsvpState, Travel, TravelDirection, TravelMode, Trip,
  TripPayload,
} from "./types";

/**
 * Assemble the `TripPayload` from Postgres.
 *
 * Rows are snake_case; the payload is the camelCase contract in lib/types.ts
 * that every screen already renders from. All the mapping lives here, so
 * nothing above `loadTrip()` has to know a database exists.
 *
 * Server-side only — pulls in lib/db.
 */

/* ── row shapes, exactly as PostgREST returns them ──────────────────── */

interface TripRow {
  name: string; city: string; region: string;
  start_date: string; end_date: string; venmo_handle: string;
  hotel_place_id: string | null; airbnb_place_id: string | null;
  airport_place_id: string | null;
  check_in: string | null; check_out: string | null; door_code: string | null;
  wifi_network: string | null; wifi_password: string | null;
  group_chat_url: string | null; hotel_rsvp_locked_at: string | null;
  hotel_check_in?: string | null; hotel_check_out?: string | null;
  hotel_room?: string | null; hotel_confirmation?: string | null;
}
interface PersonRow {
  id: string; name: string; sort_order: number;
  is_groom: boolean; is_payer: boolean;
  phone: string | null; venmo_handle: string | null;
}
interface PlaceRow {
  id: string; name: string; category: PlaceCategory; photo_url: string;
  photos: string[] | null; address: string; lat: number; lng: number;
  place_id: string | null; note: string | null; url: string | null; phone: string | null;
}
interface ItineraryRow {
  id: string; day: DayKey; time: string | null; title: string;
  short: string | null; subtitle: string | null;
  place_id: string | null; kind: "event" | "marker";
}
interface TravelRow {
  id: string; person_id: string; direction: TravelDirection; mode: TravelMode;
  local_time: string; approximate: boolean | null; airline: string | null;
  flight_no: string | null; airport: string | null; seats_available: number | null;
  with_person_ids: string[] | null; note: string | null;
}
interface ExpenseRow {
  id: string; title: string; status: ExpenseStatus; amount_cents: number | null;
  category: string; occurred_on: string; participants_from: "hotelRsvp" | null;
  receipt_url: string | null; notes: string | null; place_id: string | null;
}
interface ShareRow { expense_id: string; person_id: string; weight: number }
interface PaymentRow {
  id: string; person_id: string; amount_cents: number;
  method: Payment["method"]; paid_on: string; note: string | null;
  expense_id?: string | null;
}
interface RsvpRow { person_id: string; state: "in" | "out" | null }

/* ── helpers ────────────────────────────────────────────────────────── */


/** Drop a null so an optional field is absent rather than explicitly null. */
const opt = <T,>(v: T | null): T | undefined => v ?? undefined;

/**
 * ⚠ A real instant, with a zone. Do NOT reuse the local-no-zone helper the
 * store uses: that is correct in a browser and wrong on a Vercel function,
 * which runs UTC — "Last updated 4:12 PM" would render five hours out.
 */
function stampNow(): string {
  return new Date().toISOString();
}

/* ── the read ───────────────────────────────────────────────────────── */

export async function loadTripFromDb(): Promise<TripPayload> {
  const [trips, people_, places_, itinerary_, travel_, expenses_, shares, payments_, rsvps] =
    await Promise.all([
      select<TripRow>("trip", "select=*&limit=1"),
      select<PersonRow>("people", "select=*&order=sort_order.asc"),
      select<PlaceRow>("places", "select=*&order=id.asc"),
      select<ItineraryRow>("itinerary", "select=*&order=day.asc,sort_order.asc,time.asc.nullsfirst"),
      select<TravelRow>("travel", "select=*&order=local_time.asc"),
      select<ExpenseRow>("expenses", "select=*&order=created_at.asc"),
      select<ShareRow>("expense_shares", "select=*"),
      select<PaymentRow>("payments", "select=*&order=paid_on.desc"),
      select<RsvpRow>("hotel_rsvp", "select=*"),
    ]);

  const t = trips[0];
  if (!t) throw new Error("trip row is missing — the database has not been seeded");

  const people: Person[] = people_.map((r) => ({
    id: r.id, name: r.name, sortOrder: r.sort_order,
    isGroom: r.is_groom, isPayer: r.is_payer,
    phone: opt(r.phone), venmoHandle: opt(r.venmo_handle),
  }));

  /* Participant order decides who gets the odd penny, so sort by the same
     sortOrder lib/money.ts splits on. */
  const rank = new Map(people.map((p) => [p.id, p.sortOrder]));
  const participants = new Map<string, string[]>();
  for (const r of shares) {
    participants.set(r.expense_id, [...(participants.get(r.expense_id) ?? []), r.person_id]);
  }
  for (const ids of participants.values()) {
    ids.sort((a, b) => (rank.get(a) ?? 0) - (rank.get(b) ?? 0));
  }

  /* `weight` is in the database from day one so it never needs a migration,
     but the UI hides it. Only surface it when it isn't all 1s. */
  const weights = new Map<string, Record<string, number>>();
  for (const r of shares) {
    if (r.weight === 1) continue;
    weights.set(r.expense_id, { ...(weights.get(r.expense_id) ?? {}), [r.person_id]: r.weight });
  }

  /* Every person gets a key: unanswered is not "no", and the organizer
     needs to know who to chase. */
  const hotelRsvp: Record<string, RsvpState> = {};
  for (const p of people) hotelRsvp[p.id] = null;
  for (const r of rsvps) hotelRsvp[r.person_id] = r.state ?? null;

  const trip: Trip = {
    name: t.name, city: t.city, region: t.region,
    startDate: t.start_date, endDate: t.end_date,
    days: daysFrom(t.start_date, t.end_date),
    venmoHandle: t.venmo_handle,
    hotelPlaceId: t.hotel_place_id ?? "",
    airbnbPlaceId: t.airbnb_place_id ?? "",
    airportPlaceId: t.airport_place_id ?? "",
    checkIn: t.check_in ?? "TBD",
    checkOut: t.check_out ?? "TBD",
    doorCode: opt(t.door_code),
    wifi: t.wifi_network
      ? { network: t.wifi_network, password: t.wifi_password ?? "" }
      : undefined,
    groupChatUrl: opt(t.group_chat_url),
    hotel: {
      checkIn: opt(t.hotel_check_in ?? null),
      checkOut: opt(t.hotel_check_out ?? null),
      room: opt(t.hotel_room ?? null),
      confirmation: opt(t.hotel_confirmation ?? null),
    },
    hotelRsvpLockedAt: t.hotel_rsvp_locked_at,
  };

  return {
    trip,
    people,
    places: places_.map((r): Place => ({
      id: r.id, name: r.name, category: r.category, photoUrl: r.photo_url,
      photos: opt(r.photos), address: r.address, lat: r.lat, lng: r.lng,
      placeId: opt(r.place_id), note: opt(r.note), url: opt(r.url), phone: opt(r.phone),
    })),
    itinerary: itinerary_.map((r): ItineraryItem => ({
      id: r.id, day: r.day, time: opt(r.time), title: r.title,
      short: opt(r.short), subtitle: opt(r.subtitle),
      placeId: opt(r.place_id), kind: r.kind,
    })),
    travel: travel_.map((r): Travel => ({
      id: r.id, personId: r.person_id, direction: r.direction, mode: r.mode,
      localTime: r.local_time, approximate: opt(r.approximate),
      airline: opt(r.airline), flightNo: opt(r.flight_no), airport: opt(r.airport),
      seatsAvailable: opt(r.seats_available), withPersonIds: opt(r.with_person_ids),
      note: opt(r.note),
    })),
    expenses: expenses_.map((r): Expense => ({
      id: r.id, title: r.title, status: r.status, amountCents: r.amount_cents,
      category: r.category, occurredOn: r.occurred_on,
      participantIds: participants.get(r.id) ?? [],
      participantsFrom: opt(r.participants_from),
      weights: weights.get(r.id),
      receiptUrl: opt(r.receipt_url), notes: opt(r.notes), placeId: opt(r.place_id),
    })),
    payments: payments_.map((r): Payment => ({
      id: r.id, personId: r.person_id, amountCents: r.amount_cents,
      method: r.method, paidOn: r.paid_on, note: opt(r.note),
      expenseId: opt(r.expense_id ?? null),
    })),
    hotelRsvp,
    fetchedAt: stampNow(),
  };
}
