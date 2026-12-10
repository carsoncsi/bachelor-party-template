/**
 * Postgres, over PostgREST, with the service role. Server-side only.
 *
 * The browser never holds a Supabase key. RLS is on for every table with zero
 * policies and the API roles have no grants, so `anon` reaches nothing at all —
 * see the `enable_rls_deny_all` migration. The service role bypasses both,
 * which is exactly why every write goes through a route handler that decides
 * what is allowed.
 *
 * Plain `fetch`, no SDK: the repo runs on three runtime dependencies and this
 * is a few dozen lines.
 *
 * NEVER import this from a client component. It reads the service-role key,
 * and Next would inline that into the browser bundle. Route handlers only.
 */

function env(name: string): string | undefined {
  if (name.startsWith("NEXT_PUBLIC_")) {
    // A NEXT_PUBLIC_ service key would ship the whole database to every phone in the crew.
    throw new Error(`${name} must not be public`);
  }
  return process.env[name];
}

const URL_ = env("SUPABASE_URL");
const KEY = env("SUPABASE_SERVICE_ROLE_KEY");

/**
 * False in local dev before `.env.local` exists — callers fall back to the
 * mock. Also false when the key is a placeholder: an `.env.local` copied from
 * the README with `<Supabase → …>` still in it must not count as configured,
 * or every request 500s on a header that isn't ASCII and the site goes
 * "Offline" for no visible reason. A real key is long, printable ASCII.
 */
export function dbConfigured(): boolean {
  if (!URL_ || !KEY) return false;
  const looksReal = KEY.length >= 32 && /^[\x21-\x7e]+$/.test(KEY) && !KEY.startsWith("<");
  if (!looksReal && process.env.NODE_ENV !== "production") {
    console.warn("[db] SUPABASE_SERVICE_ROLE_KEY looks like a placeholder — serving the mock");
  }
  return looksReal;
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!dbConfigured()) throw new Error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set");
  const res = await fetch(`${URL_}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: KEY!,
      Authorization: `Bearer ${KEY!}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
    cache: "no-store",
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`postgrest ${init.method ?? "GET"} ${path} → ${res.status} ${text}`);
  }
  return (text ? JSON.parse(text) : null) as T;
}

/** `query` carries the full `select=` and any `order=`. */
export function select<T>(table: string, query = "select=*"): Promise<T[]> {
  return call<T[]>(`${table}?${query}`, { method: "GET" });
}

/** Multi-row writes go through plpgsql so they land in one transaction. */
export function rpc(fn: string, args: Record<string, unknown>): Promise<null> {
  return call<null>(`rpc/${fn}`, { method: "POST", body: JSON.stringify(args) });
}

export function insert(table: string, rows: object | object[]): Promise<null> {
  return call<null>(table, { method: "POST", body: JSON.stringify(rows) });
}

export function upsert(table: string, rows: object | object[], onConflict?: string): Promise<null> {
  const q = onConflict ? `?on_conflict=${onConflict}` : "";
  return call<null>(`${table}${q}`, {
    method: "POST",
    body: JSON.stringify(rows),
    headers: { Prefer: "resolution=merge-duplicates" },
  });
}

/**
 * An unfiltered PATCH or DELETE hits every row in the table. It is the one
 * PostgREST mistake that destroys a ledger in a single request, and no client
 * library refuses it. This one does.
 */
function guard(table: string, filter: string): void {
  if (!filter || !/=(eq|neq|in|is|lt|lte|gt|gte|like|ilike)\./.test(filter)) {
    throw new Error(`Refusing unfiltered write to ${table}: "${filter}"`);
  }
}

export function update(table: string, filter: string, patch: object): Promise<null> {
  guard(table, filter);
  return call<null>(`${table}?${filter}`, { method: "PATCH", body: JSON.stringify(patch) });
}

export function remove(table: string, filter: string): Promise<null> {
  guard(table, filter);
  return call<null>(`${table}?${filter}`, { method: "DELETE" });
}

/** Builds a PostgREST equality filter, e.g. `id=eq.e1`. */
export function eq(column: string, value: string): string {
  return `${column}=eq.${encodeURIComponent(value)}`;
}
