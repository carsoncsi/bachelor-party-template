import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Admin auth. Server-side only — `node:crypto`, no new dependency.
 *
 * Before this, unlocking set `bp:admin = "1"` in localStorage and every write
 * trusted it. On a public URL that is not a lock: anyone can type that into a
 * console and get the admin UI, and from there flip an expense to confirmed
 * and silently move every balance.
 *
 * Now the unlock route mints a signed, expiring token, delivered as an
 * HttpOnly cookie so no script can read it and `fetch` sends it automatically.
 * `SameSite=Lax` means a form on someone else's page can't post as the organizer.
 */

export const ADMIN_COOKIE = "bp_admin";
export const TTL_SECONDS = 60 * 60 * 24 * 60; // 60 days — well past the trip

function secret(): Buffer {
  const s = process.env.ADMIN_SECRET;
  if (!s || s.length < 32) {
    throw new Error("ADMIN_SECRET is missing or under 32 characters");
  }
  return Buffer.from(s, "utf8");
}

const b64 = (v: string) => Buffer.from(v, "utf8").toString("base64url");
const unb64 = (v: string) => Buffer.from(v, "base64url");

function sign(body: string): string {
  return createHmac("sha256", secret()).update(body).digest("base64url");
}

export function mintToken(now = Date.now()): string {
  const exp = Math.floor(now / 1000) + TTL_SECONDS;
  const body = b64(JSON.stringify({ sub: "admin", exp }));
  return `${body}.${sign(body)}`;
}

export function verifyToken(token: string | undefined | null, now = Date.now()): boolean {
  if (!token) return false;
  const dot = token.indexOf(".");
  if (dot < 1) return false;

  const body = token.slice(0, dot);
  const got = unb64(token.slice(dot + 1));
  let want: Buffer;
  try {
    want = unb64(sign(body));
  } catch {
    return false; // ADMIN_SECRET missing — fail closed
  }
  // timingSafeEqual throws on a length mismatch, so check that first.
  if (got.length !== want.length || !timingSafeEqual(got, want)) return false;

  try {
    const c = JSON.parse(unb64(body).toString("utf8")) as { sub?: string; exp?: number };
    return c.sub === "admin" && typeof c.exp === "number" && c.exp * 1000 > now;
  } catch {
    return false;
  }
}

/**
 * Constant-time passcode check.
 *
 * No default-passcode fallback. A default published anywhere in the
 * repo ships it, so falling back to it would mean an unset env var quietly
 * leaves the ledger unlocked to anyone who read the docs. Fail closed.
 */
export function passcodeMatches(input: unknown): boolean {
  const expected = process.env.ADMIN_PASSCODE;
  if (!expected || typeof input !== "string" || input.length === 0) return false;
  // Digests are always 32 bytes, so this leaks neither length nor content.
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}
