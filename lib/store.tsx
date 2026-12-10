"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toastFromAnywhere } from "./ui-events";
import type {
  Expense, ExpenseStatus, Payment, Person, RsvpState, Travel, TripPayload,
} from "./types";

/**
 * One store, one source of truth. Every screen reads from here.
 *
 * Postgres is the truth; localStorage is a render cache and nothing more.
 * Writes are optimistic — they paint this frame, then POST — but the server's
 * response replaces the optimistic state, so anything the server did
 * differently self-corrects within one round trip instead of living on
 * somebody's phone until they pull to refresh.
 *
 * Five rules make that safe, and each one is a bug that would otherwise ship:
 *   1. Every write returns the whole payload, and the server always wins.
 *   2. One write in flight at a time. Two responses landing out of order
 *      would resurrect stale data.
 *   3. Apply a response only when the queue has drained — the Crew form fires
 *      two writes, and the first response doesn't know about the second.
 *   4. On failure: restore the last confirmed state, drop the queue, toast.
 *      Queued writes were computed against a state that no longer exists.
 *   5. Only server-confirmed payloads reach localStorage. Otherwise killing
 *      the tab mid-write caches a state the server never accepted, and the
 *      app paints that ghost on next launch.
 */

/* v3: v2 caches hold mock data and localStorage-only edits that were never on
   any server. Painting those and then revalidating flashes ghost money. */
const KEY_PAYLOAD = "bp:payload:v3";
const KEY_ME = "bp:me:v2";      // person ids didn't change — don't make anyone re-pick
const KEY_ADMIN = "bp:admin";   // UI hint only. The HttpOnly cookie is the authority.
const KEY_PWA_DISMISSED = "bp:pwa-dismissed";

interface TripStore {
  payload: TripPayload | null;
  ready: boolean;
  /** Rendering from cache while a refresh is in flight. */
  refreshing: boolean;
  lastUpdated: Date | null;
  /** Last refresh failed; we're showing cached data on purpose. */
  offline: boolean;
  refresh: () => Promise<void>;

  meId: string | null;
  me: Person | null;
  setMe: (id: string | null) => void;

  isAdmin: boolean;
  unlockAdmin: (code: string) => Promise<boolean>;
  lockAdmin: () => void;

  setHotelRsvp: (personId: string, state: RsvpState) => void;
  saveTravel: (rows: Travel[], personId: string) => void;
  setPersonPhone: (personId: string, phone: string) => void;

  /** A guy taking himself off an expense, or back on. Public, like flights. */
  setExpenseMember: (expenseId: string, personId: string, on: boolean) => void;

  updateExpense: (id: string, patch: Partial<Expense>) => void;
  addExpense: (expense: Expense) => void;
  removeExpense: (id: string) => void;
  setExpenseStatus: (id: string, status: ExpenseStatus, amountCents?: number | null) => void;
  logPayment: (payment: Payment) => void;
  removePayment: (id: string) => void;
  setHotelLock: (locked: boolean) => void;
}

const Ctx = createContext<TripStore | null>(null);

export function useTrip(): TripStore {
  const v = useContext(Ctx);
  if (!v) throw new Error("useTrip must be used inside <TripProvider>");
  return v;
}

export function TripProvider({ children }: { children: React.ReactNode }) {
  const [payload, setPayload] = useState<TripPayload | null>(null);
  const [ready, setReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [offline, setOffline] = useState(false);
  const [meId, setMeId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const hydrated = useRef(false);
  /* Refs, not state: the write queue runs in callbacks that would otherwise
     close over a stale payload. */
  const latest = useRef<TripPayload | null>(null);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const inFlight = useRef(0);

  /** The only path that writes localStorage. Rule 5. */
  const commit = useCallback((p: TripPayload) => {
    latest.current = p;
    setPayload(p);
    try { localStorage.setItem(KEY_PAYLOAD, JSON.stringify(p)); } catch {}
  }, []);

  const lockAdmin = useCallback(() => {
    setIsAdmin(false);
    try { localStorage.removeItem(KEY_ADMIN); } catch {}
    void fetch("/api/admin", { method: "DELETE" }).catch(() => {});
  }, []);

  const refresh = useCallback(async () => {
    if (inFlight.current > 0) return; // a write is pending; its response is the truth
    setRefreshing(true);
    try {
      const res = await fetch("/api/trip", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const p = (await res.json()) as TripPayload;
      if (inFlight.current === 0) commit(p);
      setOffline(false);
    } catch {
      setOffline(true); // keep showing cached data rather than an error
    } finally {
      setRefreshing(false);
    }
  }, [commit]);

  /* Cache-first paint, then ALWAYS revalidate. The previous version returned
     early whenever a cache existed and so never refetched — against a real
     server that is every phone in the crew showing a permanently frozen ledger. */
  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;

    try {
      const raw = localStorage.getItem(KEY_PAYLOAD);
      if (raw) {
        const cached = JSON.parse(raw) as TripPayload;
        latest.current = cached;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setPayload(cached);
      }
      setMeId(localStorage.getItem(KEY_ME));
      setIsAdmin(localStorage.getItem(KEY_ADMIN) === "1");
    } catch {
      /* private mode, cleared storage — fall through to a fresh load */
    }
    void refresh().finally(() => setReady(true));
  }, [refresh]);

  /* No realtime: the browser holds no Supabase key, by design. This is the
     replacement, and at this group size it's indistinguishable. */
  useEffect(() => {
    const onWake = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("online", onWake);
    const t = setInterval(onWake, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("online", onWake);
      clearInterval(t);
    };
  }, [refresh]);

  /**
   * Optimistic write. Paints immediately, POSTs behind it, lets the server's
   * payload replace the guess. Signature stays `void`, so every call site is
   * unchanged.
   */
  const send = useCallback((
    action: Record<string, unknown>,
    optimistic: (p: TripPayload) => TripPayload,
  ) => {
    const snapshot = latest.current;
    if (!snapshot) return;

    const next = optimistic(structuredClone(snapshot));
    latest.current = next;
    setPayload(next);            // paints now; not cached until the server confirms
    inFlight.current += 1;

    chain.current = chain.current.then(async () => {
      try {
        const res = await fetch("/api/bach", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(action),
        });
        const body = (await res.json().catch(() => ({}))) as {
          ok?: boolean; payload?: TripPayload; error?: string;
        };

        if (!res.ok || !body.ok) {
          if (res.status === 401) {
            setIsAdmin(false);
            try { localStorage.removeItem(KEY_ADMIN); } catch {}
          }
          throw new Error(body.error ?? String(res.status));
        }

        inFlight.current -= 1;
        if (inFlight.current === 0 && body.payload) commit(body.payload); // rule 3
        setOffline(false);
      } catch (err) {
        const reason = String(err);
        inFlight.current = 0;
        chain.current = Promise.resolve();  // rule 4: drop what was queued behind it
        commit(snapshot);                   // back to the last confirmed truth
        toastFromAnywhere(
          reason.includes("locked") ? "Rooms are booked — the list is final"
            : reason.includes("admin") ? "Unlock again"
              : reason.includes("no_database") ? "No server hooked up yet"
                : "Didn't save — try again",
        );
      }
    });
  }, [commit]);

  const setMe = useCallback((id: string | null) => {
    setMeId(id);
    try {
      if (id) localStorage.setItem(KEY_ME, id);
      else localStorage.removeItem(KEY_ME);
    } catch {}
  }, []);

  /* Verified server-side. The passcode never leaves the server, and what comes
     back is an HttpOnly cookie no script can read. */
  const unlockAdmin = useCallback(async (code: string) => {
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const { ok } = (await res.json()) as { ok: boolean };
      if (ok) {
        setIsAdmin(true);
        try { localStorage.setItem(KEY_ADMIN, "1"); } catch {}
      }
      return ok;
    } catch {
      return false;
    }
  }, []);

  const store = useMemo<TripStore>(() => ({
    payload,
    ready,
    refreshing,
    lastUpdated: payload ? new Date(payload.fetchedAt) : null,
    offline,
    refresh,
    meId,
    me: payload?.people.find((p) => p.id === meId) ?? null,
    setMe,
    isAdmin,
    unlockAdmin,
    lockAdmin,

    setHotelRsvp: (personId, state) => {
      if (latest.current?.trip.hotelRsvpLockedAt) return; // booked. can't refund a room.
      send({ action: "rsvp.set", personId, state }, (p) => {
        p.hotelRsvp[personId] = state;
        return p;
      });
    },

    saveTravel: (rows, personId) =>
      send({ action: "travel.save", personId, rows }, (p) => {
        p.travel = p.travel.filter((t) => t.personId !== personId).concat(rows);
        return p;
      }),

    setPersonPhone: (personId, phone) =>
      send({ action: "person.setPhone", personId, phone }, (p) => {
        const person = p.people.find((x) => x.id === personId);
        if (person) person.phone = phone || undefined;
        return p;
      }),

    setExpenseMember: (expenseId, personId, on) =>
      send({ action: "expense.setMember", expenseId, personId, on }, (p) => {
        const e = p.expenses.find((x) => x.id === expenseId);
        if (!e || e.participantsFrom) return p; // the hotel follows the RSVP
        e.participantIds = on
          ? [...new Set([...e.participantIds, personId])]
          : e.participantIds.filter((x) => x !== personId);
        return p;
      }),

    updateExpense: (id, patch) => {
      const current = latest.current?.expenses.find((e) => e.id === id);
      if (!current) return;
      send({ action: "expense.upsert", expense: { ...current, ...patch } }, (p) => {
        const i = p.expenses.findIndex((e) => e.id === id);
        if (i >= 0) p.expenses[i] = { ...p.expenses[i], ...patch };
        return p;
      });
    },

    addExpense: (expense) =>
      send({ action: "expense.upsert", expense },
        (p) => { p.expenses.push(expense); return p; }),

    removeExpense: (id) =>
      send({ action: "expense.remove", id },
        (p) => { p.expenses = p.expenses.filter((e) => e.id !== id); return p; }),

    /* One-way state change. No reconciliation: the moment a price is real, the
       row leaves COMING UP and lands in everyone's balance. */
    setExpenseStatus: (id, status, amountCents) =>
      send({ action: "expense.setStatus", id, status, amountCents }, (p) => {
        const e = p.expenses.find((x) => x.id === id);
        if (!e) return p;
        e.status = status;
        if (amountCents !== undefined) e.amountCents = amountCents;
        if (status === "tbd") e.amountCents = null;
        return p;
      }),

    logPayment: (payment) =>
      send({ action: "payment.add", payment },
        (p) => { p.payments.unshift(payment); return p; }),

    removePayment: (id) =>
      send({ action: "payment.remove", id },
        (p) => { p.payments = p.payments.filter((x) => x.id !== id); return p; }),

    setHotelLock: (locked) =>
      send({ action: "trip.setHotelLock", locked }, (p) => {
        p.trip.hotelRsvpLockedAt = locked ? new Date().toISOString() : null;
        return p;
      }),
  }), [payload, ready, refreshing, offline, refresh, meId, setMe, isAdmin, unlockAdmin, lockAdmin, send]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export const PWA_DISMISS_KEY = KEY_PWA_DISMISSED;

/**
 * Clear this device's cache and re-read from the server.
 *
 * It no longer resets any data — Postgres is the truth now, and one guy's
 * phone can't roll the trip back.
 */
export function resetLocal() {
  try {
    localStorage.removeItem(KEY_PAYLOAD);
    localStorage.removeItem(KEY_ME);
    localStorage.removeItem(KEY_ADMIN);
    localStorage.removeItem(KEY_PWA_DISMISSED);
  } catch {}
  location.reload();
}
