import type { TripPayload } from "./types";

/**
 * ════════════════════════════════════════════════════════════════════════
 *  THE TRIP'S CONTENT. The one file to fill in.
 * ════════════════════════════════════════════════════════════════════════
 *
 * Two jobs:
 *  1. Local dev with no database: `/api/trip` serves this, and writes go to
 *     an in-memory copy (a server restart resets it).
 *  2. The source for the database: `npm run seed:sql` turns this file into
 *     db/seed.sql, which goes into Supabase. Edit here, regenerate, re-run.
 *
 * It's TypeScript on purpose: `npx tsc --noEmit` catches a typo'd field or
 * a bad day code before it reaches the database.
 *
 * RULES (SETUP-GUIDE.md has the reasons):
 *  - Money is integer CENTS. $1,522.88 is 152288. Never a decimal.
 *  - Never invent a number. Unknown price → status "tbd", amountCents null.
 *    A guess → status "estimated". Only "confirmed" ever hits a balance.
 *  - Never invent a door code, Wi-Fi password, phone number, or Google
 *    place_id. Unknown → leave the field out; the row hides itself.
 *  - Exactly one person isPayer (the organizer) and one isGroom.
 *  - The groom pays nothing by default: leave him out of participantIds.
 *  - `days` is derived from startDate/endDate. Don't write it by hand.
 *
 * Each section has one commented-out example showing the shape.
 */

export const MOCK_PAYLOAD: TripPayload = {
  trip: {
    name: "The Bachelor Party",    // shows on Home and in the Venmo note
    city: "Your City",
    region: "ST",                  // state: "TX", "TN", …
    startDate: "2027-06-10",       // YYYY-MM-DD. At most 7 days, start to end.
    endDate: "2027-06-13",
    days: [],                      // derived from the dates; leave empty
    venmoHandle: "your-venmo",     // the organizer's, no @
    hotelPlaceId: "",              // optional first-night hotel with an RSVP; "" = none
    airbnbPlaceId: "",             // the main stay, where everyone sleeps
    airportPlaceId: "",
    checkIn: "TBD",                // main stay, free text: "Fri · 4 PM"
    checkOut: "TBD",
    // doorCode: "4821",           // leave out until you actually have it
    // wifi: { network: "Casa", password: "hunter2" },
    // groupChatUrl: "https://…",
    // hotel: { checkIn: "Thu · 3 PM", checkOut: "Fri · 11 AM", room: "2 rooms · 2 queens", confirmation: "ABC123" },
    hotelRsvpLockedAt: null,
  },

  /* The crew. sortOrder decides who gets the odd penny on a split and the
     order everywhere. ids are lowercase first names and never change once
     the link is shared. Phones: each guy adds his own on Crew. */
  people: [
    { id: "organizer", name: "Organizer", sortOrder: 0, isGroom: false, isPayer: true, venmoHandle: "your-venmo" },
    { id: "groom",     name: "The Groom", sortOrder: 1, isGroom: true,  isPayer: false },
    // { id: "mike", name: "Mike", sortOrder: 2, isGroom: false, isPayer: false },
  ],

  /* Every location: the stays, food, bars, things to do, the airport.
     Photos go in public/places/<id>.jpg. lat/lng only need to be close
     (they drop the Uber pin); the address does the routing. */
  places: [
    // {
    //   id: "the-rental",
    //   name: "The Airbnb",
    //   category: "stay",          // stay | eat | drink | do | travel
    //   photoUrl: "/places/the-rental-1.jpg",
    //   photos: ["/places/the-rental-1.jpg", "/places/the-rental-2.jpg"],
    //   address: "123 Main St, Nashville, TN 37203",
    //   lat: 36.1627, lng: -86.7816,
    //   note: "Walking distance to Broadway. Friday and Saturday night, everyone.",
    //   url: "https://…",
    //   phone: "+16155550123",
    // },
  ],

  /* The schedule. `day` is the weekday code: mon tue wed thu fri sat sun.
     Only give a `time` ("HH:MM", 24h) when there really is one. sortOrder
     isn't a field here: items keep the order you write them in. `short` is
     what the Home day strip shows. `marker` = context with no detail sheet
     (land, check out); `event` = a stop. */
  itinerary: [
    // { id: "fri-land", day: "fri", title: "Everyone lands", short: "Land", subtitle: "Add your flight on Crew.", kind: "marker" },
    // { id: "fri-dinner", day: "fri", time: "19:30", title: "Dinner at Husk", short: "Husk", subtitle: "Reservation for 9.", placeId: "husk", kind: "event" },
  ],

  /* Self-serve: each guy adds his own flights on Crew. Leave empty. */
  travel: [],

  /* The ledger. After the link is shared, add money in the app (Money →
     Add expense), not here: the seed only inserts expenses that don't exist
     yet, so it never overwrites what's been done in the app. */
  expenses: [
    // {
    //   id: "e-rental", title: "Airbnb, two nights", status: "confirmed",
    //   amountCents: 152288, category: "Lodging", occurredOn: "2027-05-01",
    //   participantIds: ["organizer", "mike"],          // groom left out = covered
    //   notes: "The groom's covered.",
    //   placeId: "the-rental",
    // },
    // { id: "e-hotel", title: "Thursday hotel", status: "confirmed", amountCents: 37600,
    //   category: "Lodging", occurredOn: "2027-06-10", participantIds: [],
    //   participantsFrom: "hotelRsvp", placeId: "the-hotel" },   // splits by the RSVP
    // { id: "e-dinner", title: "Steak dinner", status: "tbd", amountCents: null,
    //   category: "Food", occurredOn: "2027-06-12", participantIds: ["organizer", "mike"] },
  ],

  payments: [],

  /* Filled in by the app. Leave empty. */
  hotelRsvp: {},

  fetchedAt: "2027-01-01T12:00:00",
};
