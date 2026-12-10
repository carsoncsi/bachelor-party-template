import type { Expense, Payment, Person, RsvpState, TripPayload } from "./types";

/**
 * Money math. PLAN.md, "The money math".
 *
 *   owed(person)  = Σ over confirmed expenses they're in:
 *                     amount × their_weight ÷ total_weight_on_that_expense
 *   paid(person)  = Σ their payments
 *   balance       = owed − paid
 *
 * Three rules that bite if they aren't handled up front:
 *   1. Split in integer cents, never floats. Leftover pennies go out one each
 *      by sort_order, so shares always sum back to the exact total.
 *   2. The groom falls out for free — just don't put him in participantIds.
 *   3. Never cache a computed share. Every number here is derived on read.
 */

export function formatMoney(cents: number, opts: { sign?: boolean } = {}): string {
  const neg = cents < 0;
  const abs = Math.abs(cents);
  const s = `$${(abs / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
  if (neg) return `−${s}`;
  return opts.sign ? `+${s}` : s;
}

/** "$385" when it's round, "$385.00" never — money columns keep the cents. */
export function formatMoneyShort(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString("en-US")}`;
}

/**
 * Hand out `total` across `weights` in whole cents.
 * Leftover pennies go one each to the first N entries, in the order given —
 * so pass participants pre-sorted by sortOrder and the result is deterministic.
 * Guaranteed: the returned shares sum to exactly `total`.
 */
export function splitCents(total: number, weights: number[]): number[] {
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  if (totalWeight <= 0 || weights.length === 0) return weights.map(() => 0);

  const base = weights.map((w) => Math.floor((total * w) / totalWeight));
  let remainder = total - base.reduce((a, b) => a + b, 0);

  // One penny each, in order, until the remainder is gone.
  for (let i = 0; remainder > 0; i = (i + 1) % weights.length) {
    base[i] += 1;
    remainder -= 1;
  }
  return base;
}

/**
 * Who is actually on this expense right now.
 * The first-night hotel is derived from the RSVP, so backing out of the room
 * removes the line from your share and recomputes everyone else's. The groom
 * sleeps there but never pays — every other expense leaves him out of
 * `participantIds`; the RSVP path has no such box, so it's done here.
 */
export function participantsOf(
  expense: Expense,
  hotelRsvp: Record<string, RsvpState>,
  people: Person[],
): string[] {
  if (expense.participantsFrom === "hotelRsvp") {
    const groom = new Set(people.filter((p) => p.isGroom).map((p) => p.id));
    return Object.keys(hotelRsvp).filter((id) => hotelRsvp[id] === "in" && !groom.has(id));
  }
  return expense.participantIds;
}

export interface ShareLine {
  expense: Expense;
  cents: number;
  participantCount: number;
  /** Payments this person logged against this line. Can exceed `cents` if the share shrank. */
  paidCents: number;
}

/** What one person has paid toward one line item. */
export function paidToward(payments: Payment[], personId: string, expenseId: string): number {
  return payments
    .filter((p) => p.personId === personId && p.expenseId === expenseId)
    .reduce((a, p) => a + p.amountCents, 0);
}

/** Per-person share of one expense, in the same integer-cent scheme. */
export function sharesFor(
  expense: Expense,
  people: Person[],
  hotelRsvp: Record<string, RsvpState>,
): Map<string, number> {
  const out = new Map<string, number>();
  const amount = expense.amountCents;
  if (amount == null) return out;

  const ids = new Set(participantsOf(expense, hotelRsvp, people));
  const members = people
    .filter((p) => ids.has(p.id))
    .sort((a, b) => a.sortOrder - b.sortOrder);
  if (members.length === 0) return out;

  const weights = members.map((p) => expense.weights?.[p.id] ?? 1);
  const cents = splitCents(amount, weights);
  members.forEach((p, i) => out.set(p.id, cents[i]));
  return out;
}

export interface PersonLedger {
  person: Person;
  /** Confirmed only. */
  lines: ShareLine[];
  owedCents: number;
  paidCents: number;
  balanceCents: number;
  /** estimated + tbd. Never part of a balance. */
  upcoming: ShareLine[];
  upcomingKnownCents: number;
  hasUnpricedUpcoming: boolean;
  status: "paid" | "partial" | "unpaid";
}

export function ledgerFor(payload: TripPayload, personId: string): PersonLedger {
  const person = payload.people.find((p) => p.id === personId)!;
  const lines: ShareLine[] = [];
  const upcoming: ShareLine[] = [];

  for (const expense of payload.expenses) {
    const participants = participantsOf(expense, payload.hotelRsvp, payload.people);
    if (!participants.includes(personId)) continue;

    if (expense.status === "tbd") {
      upcoming.push({
        expense, cents: 0, participantCount: participants.length,
        paidCents: paidToward(payload.payments, personId, expense.id),
      });
      continue;
    }
    const share = sharesFor(expense, payload.people, payload.hotelRsvp).get(personId) ?? 0;
    const line = {
      expense, cents: share, participantCount: participants.length,
      paidCents: paidToward(payload.payments, personId, expense.id),
    };
    // Only `confirmed` ever touches a balance.
    if (expense.status === "confirmed") lines.push(line);
    else upcoming.push(line);
  }

  const owedCents = lines.reduce((a, l) => a + l.cents, 0);
  const paidCents = payload.payments
    .filter((p) => p.personId === personId)
    .reduce((a, p) => a + p.amountCents, 0);

  const balanceCents = owedCents - paidCents;

  return {
    person,
    lines,
    owedCents,
    paidCents,
    balanceCents,
    upcoming,
    upcomingKnownCents: upcoming.reduce((a, l) => a + l.cents, 0),
    hasUnpricedUpcoming: upcoming.some((l) => l.expense.status === "tbd"),
    status: balanceCents <= 0 ? "paid" : paidCents > 0 ? "partial" : "unpaid",
  };
}

export interface TripTotals {
  frontedCents: number;
  collectedCents: number;
  outstandingCents: number;
  /** collected ÷ fronted, 0–1. */
  progress: number;
  ledgers: PersonLedger[];
}

export function tripTotals(payload: TripPayload): TripTotals {
  const frontedCents = payload.expenses
    .filter((e) => e.status === "confirmed")
    .reduce((a, e) => a + (e.amountCents ?? 0), 0);

  const collectedCents = payload.payments.reduce((a, p) => a + p.amountCents, 0);

  const ledgers = payload.people
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((p) => ledgerFor(payload, p.id));

  /* The organizer fronted it — not a debtor to themself. Their own share is a real
     cost, just not one anybody collects. Outstanding is what's still out there. */
  const outstandingCents = ledgers
    .filter((l) => !l.person.isPayer)
    .reduce((a, l) => a + Math.max(0, l.balanceCents), 0);

  return {
    frontedCents,
    collectedCents,
    outstandingCents,
    progress: frontedCents > 0 ? Math.min(1, collectedCents / frontedCents) : 0,
    ledgers,
  };
}

/**
 * Pre-filled amount and note. "How much do I owe you again?" is where
 * collection dies — this deletes the question.
 */
export function venmoLink(handle: string, cents: number, note: string): string {
  const amount = (cents / 100).toFixed(2);
  return `https://venmo.com/${encodeURIComponent(handle)}?txn=pay&amount=${amount}&note=${encodeURIComponent(note)}`;
}
