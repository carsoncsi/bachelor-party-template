import { NextResponse } from "next/server";
import { ADMIN_COOKIE, TTL_SECONDS, mintToken, passcodeMatches } from "@/lib/admin-token";

/**
 * Admin unlock and lock. Verified server-side — never client-side only.
 *
 * POST   → check the passcode, set a signed HttpOnly cookie.
 * DELETE → clear it.
 *
 * The cookie is the authority. `bp:admin` in localStorage survives only as a
 * hint so the UI knows to render the admin controls; forging it gets you a
 * nicer-looking Money tab and a 401 on every write.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { code } = (await req.json().catch(() => ({}))) as { code?: string };

  if (!passcodeMatches(code)) {
    /* A 4-character passcode is fine. At 1.5s per wrong
       guess, 10,000 tries is four hours of hammering one endpoint, and every
       write is audit-logged anyway. */
    await new Promise((r) => setTimeout(r, 1500));
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let token: string;
  try {
    token = mintToken();
  } catch (err) {
    // ADMIN_SECRET missing or too short — fail closed rather than unlock.
    console.error("[/api/admin]", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, token, {
    httpOnly: true,                                  // no script can read it
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",                                 // CSRF protection, free
    path: "/",
    maxAge: TTL_SECONDS,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
