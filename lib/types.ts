/**
 * The shape of the eventual API response.
 *
 * Everything in the UI renders from `TripPayload`. When the backend lands,
 * `lib/mock-data.ts` is replaced by a fetch that returns this same object —
 * a single import swap. Nothing above this file changes.
 *
 * Money is ALWAYS integer cents. Never a float. See lib/money.ts.
 */

/** A weekday code. Trip days are derived from start_date..end_date, so a
 *  trip runs any span up to a week (Fri–Sun, Thu–Mon, …). */
export type DayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export type PlaceCategory = "stay" | "eat" | "drink" | "do" | "travel";

/** Every location is the same object. One shape, three renditions. */
export interface Place {
  id: string;
  name: string;
  category: PlaceCategory;
  /** Fetched once from Places and stored — never a hot-linked Places URL. */
  photoUrl: string;
  /** Extra shots for the Stays carousel. */
  photos?: string[];
  address: string;
  lat: number;
  lng: number;
  /** Google place_id. Absent for a rental (Airbnb/VRBO), which isn't a Places entry. */
  placeId?: string;
  note?: string;
  url?: string;
  phone?: string;
}

export interface Person {
  id: string;
  name: string;
  sortOrder: number;
  isGroom: boolean;
  /** The organizer. Fronts every group expense; not a debtor. Exactly one. */
  isPayer: boolean;
  phone?: string;
  venmoHandle?: string;
}

export type TravelMode = "fly" | "drive";
export type TravelDirection = "in" | "out";

export interface Travel {
  id: string;
  personId: string;
  direction: TravelDirection;
  mode: TravelMode;
  /** Local time at the trip's end of the flight, ISO without zone: "2026-10-23T13:42". */
  localTime: string;
  /** Driving arrivals are approximate. */
  approximate?: boolean;
  airline?: string;
  flightNo?: string;
  airport?: string;
  /** Driving only. Surfaces open seats on the arrivals board. */
  seatsAvailable?: number;
  /** Riding along with the driver of this travel row. */
  withPersonIds?: string[];
  note?: string;
}

/**
 * Only `confirmed` ever touches a balance.
 * `estimated` and `tbd` render in COMING UP and nowhere else.
 */
export type ExpenseStatus = "confirmed" | "estimated" | "tbd";

export interface Expense {
  id: string;
  title: string;
  status: ExpenseStatus;
  /** Cents. Null while status is `tbd`. */
  amountCents: number | null;
  category: string;
  occurredOn: string; // YYYY-MM-DD
  /** Explicit participants. Ignored when `participantsFrom` is set. */
  participantIds: string[];
  /**
   * Hotel splits among whoever RSVP'd in — recomputed, never frozen.
   * PLAN.md: don't ever cache a computed share.
   */
  participantsFrom?: "hotelRsvp";
  /** Reserved. UI hides it at launch; the column exists so it never needs a migration. */
  weights?: Record<string, number>;
  receiptUrl?: string;
  notes?: string;
  placeId?: string;
}

export interface Payment {
  id: string;
  personId: string;
  amountCents: number;
  method: "venmo" | "cash" | "zelle" | "other";
  paidOn: string; // YYYY-MM-DD
  note?: string;
  /** The line item it paid for. Absent = a lump sum against the balance. */
  expenseId?: string;
}

export interface ItineraryItem {
  id: string;
  day: DayKey;
  /** "HH:MM" 24h local. Omitted for all-day markers. */
  time?: string;
  title: string;
  /** What the Home day strip shows. Falls back to `title`. */
  short?: string;
  subtitle?: string;
  placeId?: string;
  /** A marker is context (everyone lands, check out) — no detail sheet. */
  kind: "event" | "marker";
}

export type RsvpState = "in" | "out" | null;

export interface Trip {
  name: string;
  city: string;
  region: string;
  /** YYYY-MM-DD, local. */
  startDate: string;
  endDate: string;
  days: { key: DayKey; date: string; label: string; short: string }[];
  venmoHandle: string;
  /** Optional first-night hotel with an RSVP ("" = none, and Stays skips it). */
  hotelPlaceId: string;
  /** The main stay, where everyone sleeps (a rental or a hotel). */
  airbnbPlaceId: string;
  airportPlaceId: string;
  checkIn: string;
  checkOut: string;
  /* Absent until the rental hands them over. Stays hides the rows rather
     than render a fake code. */
  doorCode?: string;
  wifi?: { network: string; password: string };
  groupChatUrl?: string;
  /* The first-night hotel booking. Each row hides itself when absent. */
  hotel?: { checkIn?: string; checkOut?: string; room?: string; confirmation?: string };
  /**
   * Manual admin action, not a date. Once the organizer books, the RSVP
   * freezes — he can't refund a room someone backs out of.
   */
  hotelRsvpLockedAt: string | null;
}

export interface TripPayload {
  trip: Trip;
  people: Person[];
  places: Place[];
  itinerary: ItineraryItem[];
  travel: Travel[];
  expenses: Expense[];
  payments: Payment[];
  hotelRsvp: Record<string, RsvpState>;
  /** Server time the payload was built. Powers "Last updated 4:12 PM". */
  fetchedAt: string;
}
