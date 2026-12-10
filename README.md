# Bachelor party site

Mobile-first site for one bachelor party: where to be, who's landing when,
and **what you owe the organizer**. Next.js (App Router) + Tailwind, five
tabs, one look: saddle brown, brass, wood type.

**Setting it up for a new trip? Start with `SETUP-GUIDE.md`.** This file is
the technical reference: the rules, how it's wired, and the traps.

```bash
npm install
npm run dev        # http://localhost:3000
npm run seed:sql   # lib/mock-data.ts → db/seed.sql
npm run build
```

---

## How it's wired

Everything renders from one object, the `TripPayload` in `lib/types.ts`.

| | Where | What |
|---|---|---|
| **The read** | `app/api/trip/route.ts` → `lib/trip-read.ts` | Postgres rows → `TripPayload`. Falls back to `lib/mock-data.ts` when the Supabase env vars aren't set. |
| **Every write** | `lib/store.tsx` → `POST /api/bach` | Action-dispatched, optimistic, the server's payload wins. Public: RSVP, flights, phone, opting in/out of an expense. Admin: anything that sets a price or logs a payment. |
| **Admin unlock** | `app/api/admin/route.ts` | Passcode checked server-side, signed HttpOnly cookie. `ADMIN_PASSCODE` has **no default**: unset means nobody can unlock. |

`lib/db.ts` is plain `fetch` against Supabase's REST API with the service
role, server-side only. **The browser never holds a Supabase key.** Every
table has row-level security on with zero policies, and the public API roles
have no grants, so the anon key reaches nothing (`db/schema.sql`).

**Without a database:** local dev writes to an in-memory copy of the mock
(`lib/mock-writes.ts`; a restart resets it), and production refuses every
write with 503, "No server hooked up yet." A write that seems to work and
then evaporates is worse than one that fails in your face.

**Content vs. state.** `lib/mock-data.ts` holds the content (trip, people,
places, schedule, starting expenses). `npm run seed:sql` turns it into
`db/seed.sql`, which is safe to re-run: it upserts content, only inserts
expenses that don't exist yet, and never touches flights, phones, RSVPs or
payments. After launch, money lives in the app.

**Days** are derived from `trip.start_date..end_date` (`daysFrom()` in
`lib/trip-time.ts`), keyed by weekday code (`mon`..`sun`). A trip is one to
seven days.

**Lodging** is a sequence: an optional first-night hotel (`hotelPlaceId`,
split by RSVP) and the main stay (`airbnbPlaceId`, which means "the main
stay", rental or hotel). Either hides when empty.

**Branding** that has to exist before the database is read (tab title,
manifest, splash, WANTED poster) is in `lib/site.ts`.

---

## The money rules

**Integer cents, everywhere.** `splitCents()` in `lib/money.ts` hands leftover
pennies out one each by `sortOrder`, so shares always sum to the exact total:
`$412.18` across nine is seven shares of `$45.80` and two of `$45.79`. **Never
store a computed share.** The hotel re-splits the moment anyone changes their
RSVP, and every other balance moves with it.

**Only `confirmed` expenses touch a balance.** `estimated` and `tbd` render in
COMING UP and nowhere else: not the total, not Home, not the Venmo prefill.
The database enforces it too: `tbd` has no price, everything else has one > 0.

**The organizer is `isPayer`.** They fronted it, so they aren't a debtor: their
Money tab shows what's still out there, and they're absent from EVERYONE.

**The groom pays nothing by default**, per expense: leave him out of the
participants. The hotel's RSVP split drops him automatically
(`participantsOf()`), so he can sleep there for free.

**Payments can name a line item** (`payments.expense_id`, nullable). In the
admin payment sheet, **By line** marks one share paid; **Lump sum** logs
against the balance. The balance is always net: owed on confirmed lines minus
*every* payment. An early payment on an estimate shows as credit and gets
used up when the price is confirmed.

**Opting out is self-serve and public.** `expense.setMember` adds or removes
one `expense_shares` row and the split recomputes on read. The hotel refuses
it; that one follows the RSVP.

**Public balances are the point.** Everyone sees who's paid. Don't hide the
paid/unpaid column: it's what collects the money.

---

## Traps (each one bit the original build)

**Transforms.** A transformed ancestor becomes the containing block for its
`position: fixed` descendants. `#app-shell` scales when a sheet opens, so
`Sheet` portals to `document.body`; `PullToRefresh` sets `transform: none` at
rest so the docking header and sticky buttons stay pinned. The splash lives
outside `#app-shell` for the same reason. Don't put a transform on anything
wrapping page content.

**CSS layers.** Unlayered rules beat every Tailwind utility. `app/globals.css`
puts element styles in `@layer base` and the design system in
`@layer components`. Keep it that way.

**Contrast.** Secondary text is `--text-2`. `--text-3` is for chevrons and
dots only; it fails contrast as text. The ratios are at the top of
`app/globals.css`.

**Type.** Rye (wood type) via `<Marquee>` for titles, the countdown and the
big money number: never under 36px, never a sentence. `<Marquee>` draws it
twice (brass face over a red shade) and shrinks itself to fit, so long money
never runs off a phone. Lexend Exa for labels, rows, buttons, the tab bar.
The system font for anything you read. Faces stay brass and the shade red:
the other way round is unreadable. Fonts are one Google Fonts link in
`app/layout.tsx`; `FontGate` hides the top layer until the font has loaded.

**Cache keys.** `lib/store.tsx` keys `localStorage` by version (`bp:payload:v3`,
`bp:me:v2`). It paints from cache then always revalidates, but **bump `bp:me`
if person ids ever change**: a saved id that no longer exists crashes the
pages that assert on it. Better: never change an id after launch.

**Next.js 16.** Read `node_modules/next/dist/docs/` before writing Next code;
APIs have moved.

---

## Environment

Five variables, all server-only, in `.env.local` locally and in Vercel →
Production. `SETUP-GUIDE.md` step 5 explains each.

| | |
|---|---|
| `SUPABASE_URL` | Not secret. The project's REST endpoint. |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret.** Master key; server-only. |
| `ADMIN_PASSCODE` | What the organizer types to unlock admin. |
| `ADMIN_SECRET` | Signs the admin cookie. 32+ random chars. |
| `CRON_SECRET` | Guards the daily backup route. |

## Testing the states

- `?now=<YYYY-MM-DDTHH:MM>` on any page freezes the clock: the day before
  (hours-out countdown), mid-trip (today's plan), after ("That happened.").
- Money → **"<organizer>? Unlock"** → the passcode unlocks admin inline.
  **Refetch** in the admin bar clears this device's cache; it doesn't touch
  data.
- Only a real phone can verify the Maps/Uber/Venmo links open their apps and
  that the tab bar sits right. Test on an iPhone *and* an Android before the
  link goes in the group chat.

## Backups

The free Supabase plan has no point-in-time recovery. Every write lands in
`audit_log` first, and the Vercel cron (`vercel.json`) saves a full snapshot
to `snapshots` daily, keeping 60 days. Together they make a bad write
reversible. They live in the same project, so for a true off-site copy, save
`/api/trip`'s JSON somewhere.
