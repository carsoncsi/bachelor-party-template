import { NextResponse } from "next/server";
import { loadTripFromDb } from "@/lib/trip-read";
import { dbConfigured } from "@/lib/db";
import { mockPayload } from "@/lib/mock-writes";

/**
 * THE READ. Returns exactly the `TripPayload` in lib/types.ts, so the client
 * store is a single import swap away from the mock it was built against.
 *
 * Falls back to the in-memory mock (lib/mock-writes.ts) only when the env
 * vars are absent — that is local dev before `.env.local` exists.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const payload = dbConfigured()
      ? await loadTripFromDb()
      : mockPayload();
    return NextResponse.json(payload, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("[/api/trip]", err);
    return NextResponse.json({ error: "Could not load the trip" }, { status: 500 });
  }
}
