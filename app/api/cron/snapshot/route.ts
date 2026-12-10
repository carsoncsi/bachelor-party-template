import { NextResponse } from "next/server";
import { insert, remove } from "@/lib/db";
import { loadTripFromDb } from "@/lib/trip-read";

/**
 * Daily backup. Vercel cron hits this; see vercel.json.
 *
 * The ledger has no undo and the free tier has no point-in-time recovery,
 * the sharpest edge in the project. A snapshot
 * plus `audit_log` makes a bad write reversible: the log says what happened,
 * the snapshot says what it looked like beforehand.
 *
 * Guarded by CRON_SECRET — Vercel sends it as a bearer token — because this
 * URL is on a public site.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KEEP_DAYS = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  try {
    const payload = await loadTripFromDb();
    await insert("snapshots", { payload });

    // Keep the window tidy; the trip is four days and the run-up is weeks.
    const cutoff = new Date(Date.now() - KEEP_DAYS * 86_400_000).toISOString();
    await remove("snapshots", `at=lt.${cutoff}`).catch(() => {});

    return NextResponse.json({ ok: true, at: payload.fetchedAt });
  } catch (err) {
    console.error("[/api/cron/snapshot]", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
