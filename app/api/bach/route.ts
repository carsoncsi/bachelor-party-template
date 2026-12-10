import { NextResponse } from "next/server";
import { dbConfigured, eq, insert, remove, rpc, select, update, upsert } from "@/lib/db";
import { mockPayload, mockWrite } from "@/lib/mock-writes";
import { ADMIN_COOKIE, verifyToken } from "@/lib/admin-token";
import { loadTripFromDb } from "@/lib/trip-read";

/**
 * THE WRITE. One endpoint, action-dispatched, mirroring the mutators in
 * lib/store.tsx so the components never had to change.
 *
 * Two tiers, and the split is the whole authorisation model:
 *
 *   PUBLIC  — anyone with the link. Flights, phone, first-night RSVP, and
 *             opting yourself out of (or back into) an expense.
 *             There are no accounts, so the server cannot verify that a
 *             `personId` is who sent it. Anyone in the crew can edit any row.
 *             That is the posture PLAN.md already accepted for flights, and
 *             at this size it is arguably a feature.
 *   ADMIN   — everything that touches a balance. Requires a signed, unexpired
 *             token. The anon key reaches no table at all, so this is the door.
 *
 * Every write returns the freshly assembled payload. The client's optimistic
 * update is a ~200ms visual bridge; this response is the truth that replaces
 * it, so a rejected constraint or a differing participant set self-corrects in
 * one round trip instead of living on somebody's phone until they refresh.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ADMIN = new Set([
  "expense.upsert", "expense.setStatus", "expense.remove",
  "payment.add", "payment.remove", "trip.setHotelLock",
]);
const PUBLIC = new Set(["rsvp.set", "travel.save", "person.setPhone", "expense.setMember"]);

type Body = Record<string, unknown> & { action?: string };

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return fail("bad_request", 400);
  }

  const action = String(body.action ?? "");
  if (!PUBLIC.has(action) && !ADMIN.has(action)) return fail("bad_request", 400);

  const isAdmin = verifyToken(cookie(req, ADMIN_COOKIE));
  if (ADMIN.has(action) && !isAdmin) return fail("admin_required", 401);

  /* No database. In dev, write to the in-memory mock so the site is
     drivable. In production, refuse — the client says "No server yet". */
  if (!dbConfigured()) {
    if (process.env.NODE_ENV === "production") return fail("no_database", 503);
    try {
      mockWrite(action, body);
      return NextResponse.json({ ok: true, payload: mockPayload() }, { headers: { "Cache-Control": "no-store" } });
    } catch (err) {
      return fail(String(err).includes("locked") ? "locked" : "server", String(err).includes("locked") ? 409 : 500);
    }
  }

  try {
    // Append-only, before the write. Free-tier Supabase has no PITR, so this
    // is what makes a bad write reconstructible.
    await insert("audit_log", { action, is_admin: isAdmin, payload: body }).catch(() => {});
    await run(action, body);
    return NextResponse.json(
      { ok: true, payload: await loadTripFromDb() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    const message = String(err);
    console.error(`[/api/bach ${action}]`, message);
    if (message.includes("hotel RSVP is locked")) return fail("locked", 409);
    return fail("server", 500);
  }
}

function cookie(req: Request, name: string): string | undefined {
  return req.headers.get("cookie")
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

function fail(error: string, status: number) {
  return NextResponse.json({ ok: false, error }, { status });
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const int = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null;

async function run(action: string, d: Body): Promise<void> {
  switch (action) {
    /* ── public ───────────────────────────────────────────────────── */

    case "rsvp.set": {
      /* Enforced here, not only in the UI: once the organizer books, they can't
         refund a room somebody backs out of. */
      const [trip] = await select<{ hotel_rsvp_locked_at: string | null }>(
        "trip", "select=hotel_rsvp_locked_at&limit=1",
      );
      if (trip?.hotel_rsvp_locked_at) throw new Error("hotel RSVP is locked");

      const personId = str(d.personId);
      if (d.state === "in" || d.state === "out") {
        await upsert("hotel_rsvp", { person_id: personId, state: d.state }, "person_id");
      } else {
        // Back to unanswered — which is not "out". The organizer still has to chase.
        await upsert("hotel_rsvp", { person_id: personId, state: null }, "person_id");
      }
      return;
    }

    case "travel.save":
      // Delete-then-insert in one transaction, so nobody is ever mid-replace.
      await rpc("bach_save_travel", {
        p_person_id: str(d.personId),
        p_rows: Array.isArray(d.rows) ? d.rows : [],
      });
      return;

    case "person.setPhone":
      await update("people", eq("id", str(d.personId)), { phone: str(d.phone).trim() || null });
      return;

    case "expense.setMember": {
      /* A guy opting himself out, or back in. Public like flights — no
         accounts, so the server can't verify who tapped. The share re-splits
         on read; the organizer sees it in EVERYONE and can put him back with the
         picker. The first-night hotel is derived from the RSVP, so it refuses. */
      const expenseId = str(d.expenseId);
      const [e] = await select<{ participants_from: string | null }>(
        "expenses", `select=participants_from&${eq("id", expenseId)}`,
      );
      if (!e) throw new Error("no such expense");
      if (e.participants_from) throw new Error("derived from the RSVP");
      if (d.on) {
        await upsert("expense_shares",
          { expense_id: expenseId, person_id: str(d.personId), weight: 1 }, "expense_id,person_id");
      } else {
        await remove("expense_shares", `${eq("expense_id", expenseId)}&${eq("person_id", str(d.personId))}`);
      }
      return;
    }

    /* ── admin ────────────────────────────────────────────────────── */

    case "expense.upsert": {
      /* Expense and its full share set, atomically. Two HTTP calls would
         leave a window where the expense exists with a partial participant
         list — which is a wrong number in the whole crew's group chat. */
      const e = (d.expense ?? {}) as Record<string, unknown>;
      const weights = (e.weights ?? {}) as Record<string, number>;
      const ids = Array.isArray(e.participantIds) ? (e.participantIds as string[]) : [];
      await rpc("bach_upsert_expense", {
        p_expense: e,
        p_shares: e.participantsFrom
          ? [] // derived from the RSVP; no explicit shares
          : ids.map((id) => ({ personId: id, weight: weights[id] ?? 1 })),
      });
      return;
    }

    case "expense.setStatus": {
      /* `tbd` clears the price. The priced_unless_tbd CHECK refuses anything
         else without one, so the group never gets booked $0. */
      const status = d.status;
      const amount = status === "tbd" ? null : int(d.amountCents);
      if (status !== "tbd" && !(amount && amount > 0)) throw new Error("price required");
      await update("expenses", eq("id", str(d.id)), { status, amount_cents: amount });
      return;
    }

    case "expense.remove":
      await remove("expenses", eq("id", str(d.id))); // shares cascade
      return;

    case "payment.add": {
      const p = (d.payment ?? {}) as Record<string, unknown>;
      // Upsert on a client-minted id, so a double tap over bar wifi writes
      // the same row twice rather than charging him twice.
      await upsert("payments", {
        id: str(p.id), person_id: str(p.personId),
        amount_cents: int(p.amountCents), method: p.method,
        paid_on: str(p.paidOn), note: p.note ?? null,
        expense_id: p.expenseId ? str(p.expenseId) : null,
      }, "id");
      return;
    }

    case "payment.remove":
      await remove("payments", eq("id", str(d.id)));
      return;

    case "trip.setHotelLock":
      await update("trip", "id=eq.true", {
        hotel_rsvp_locked_at: d.locked ? new Date().toISOString() : null,
      });
      return;
  }
}
