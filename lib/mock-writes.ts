import { MOCK_PAYLOAD } from "./mock-data";
import { daysFrom } from "./trip-time";
import type { Expense, Payment, Travel, TripPayload } from "./types";

/**
 * DEV-ONLY write path. When Supabase isn't configured, /api/bach applies
 * each action to an in-memory copy of the mock so the site is drivable
 * locally — otherwise every RSVP and flight reverts with "Didn't save" and
 * nothing can be tested. Lives on globalThis so Turbopack's HMR doesn't
 * reset it on every edit; a server restart does.
 *
 * Production never comes here: /api/bach returns 503 `no_database` instead,
 * because a write that appears to work and evaporates on the next cold
 * start is worse than one that fails in your face.
 *
 * Mirrors the switch in app/api/bach/route.ts action for action.
 */

const g = globalThis as typeof globalThis & { __bachMockState?: TripPayload };

/** The mock as the database would serve it: days derived from the dates,
 *  and every person present in the RSVP map (unanswered is not "no"). */
function fromMock(): TripPayload {
  const p = structuredClone(MOCK_PAYLOAD);
  p.trip.days = daysFrom(p.trip.startDate, p.trip.endDate);
  for (const person of p.people) p.hotelRsvp[person.id] ??= null;
  return p;
}

function state(): TripPayload {
  return (g.__bachMockState ??= fromMock());
}

export function mockPayload(): TripPayload {
  return { ...state(), fetchedAt: new Date().toISOString().slice(0, 19) };
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const int = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null;

export function mockWrite(action: string, d: Record<string, unknown>): void {
  const p = state();
  switch (action) {
    case "rsvp.set": {
      if (p.trip.hotelRsvpLockedAt) throw new Error("hotel RSVP is locked");
      p.hotelRsvp[str(d.personId)] = d.state === "in" || d.state === "out" ? d.state : null;
      return;
    }
    case "travel.save": {
      const pid = str(d.personId);
      const rows = Array.isArray(d.rows) ? (d.rows as Travel[]) : [];
      p.travel = p.travel.filter((t) => t.personId !== pid).concat(rows);
      return;
    }
    case "person.setPhone": {
      const person = p.people.find((x) => x.id === str(d.personId));
      if (person) person.phone = str(d.phone).trim() || undefined;
      return;
    }
    case "expense.setMember": {
      const e = p.expenses.find((x) => x.id === str(d.expenseId));
      if (!e || e.participantsFrom) return;
      const pid = str(d.personId);
      e.participantIds = d.on
        ? [...new Set([...e.participantIds, pid])]
        : e.participantIds.filter((x) => x !== pid);
      return;
    }
    case "expense.upsert": {
      const e = d.expense as Expense;
      const i = p.expenses.findIndex((x) => x.id === e.id);
      if (i >= 0) p.expenses[i] = e; else p.expenses.push(e);
      return;
    }
    case "expense.setStatus": {
      const e = p.expenses.find((x) => x.id === str(d.id));
      if (!e) return;
      const status = d.status as Expense["status"];
      const amount = status === "tbd" ? null : int(d.amountCents);
      if (status !== "tbd" && !(amount && amount > 0)) throw new Error("price required");
      e.status = status;
      e.amountCents = amount;
      return;
    }
    case "expense.remove":
      p.expenses = p.expenses.filter((e) => e.id !== str(d.id));
      return;
    case "payment.add": {
      const pay = d.payment as Payment;
      const i = p.payments.findIndex((x) => x.id === pay.id);
      if (i >= 0) p.payments[i] = pay; else p.payments.unshift(pay);
      return;
    }
    case "payment.remove":
      p.payments = p.payments.filter((x) => x.id !== str(d.id));
      return;
    case "trip.setHotelLock":
      p.trip.hotelRsvpLockedAt = d.locked ? new Date().toISOString() : null;
      return;
  }
}
