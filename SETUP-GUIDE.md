# SETUP GUIDE — for the AI helping set this up

You are helping someone turn this template into the website for **their**
bachelor party. Read this whole file before doing anything, then follow it in
order. It is written to you, the AI, not to them.

This site was built for a real bachelor party (nine guys, four days, a
weekend in Texas) and it worked: the guys paid without being chased, and
nobody texted the organizer asking where to be. Everything trip-specific has
been stripped out. Your job is to put *their* trip back in, get it online, and
hand them a link they can drop in the group chat.

---

## 0. Who you're working with

**Assume they have never used an AI coding tool before.** So:

- Talk plainly. No jargon without a one-line explanation. "Supabase is the
  database: where everyone's flights and payments get saved."
- **One thing at a time.** Ask a question, wait, act on the answer. Never dump
  twenty questions at once.
- **Do the work yourself.** You have the GitHub, Supabase and Vercel plugins
  connected (check in step 1). Click-work in a dashboard is the last resort,
  and when you need it, give exact steps: which page, which button, what to
  copy.
- **Show progress.** After each phase, tell them in a sentence what's done and
  what's next. Show them the site running on their own computer early: it's
  the moment it gets fun.
- **Never invent a fact about their trip.** No made-up prices, addresses,
  times, door codes or phone numbers. If they don't know yet, it stays blank
  or `tbd`, and the site is built to handle that (rows hide themselves).
- Before anything that costs money or is public (buying a domain, sharing the
  link), say so and ask.

The whole setup is about an hour of their time, most of it the interview.

---

## 1. What this is, and how it's put together

A phone-first website with five tabs. No logins: one unguessable link,
everyone sees everything.

| Tab | What it does |
|---|---|
| **Home** | Countdown, today's plan, "your move" to-do list, what you owe |
| **Plan** | The schedule, day by day, plus a list of places (eat, drink, do) |
| **Stays** | Where everyone sleeps: an optional first-night hotel with an RSVP, then the main stay (address, check-in, door code, Wi-Fi) |
| **Crew** | Who's landing when. Each guy adds his own flights and phone number |
| **Money** | The ledger. The organizer fronts the group expenses; everyone sees what they owe and pays with a pre-filled Venmo button |

**The ledger is the product.** It's the only part with real money in it and a
real way to embarrass someone. Be careful there; be fast everywhere else.

### The files that matter

| File | What it is |
|---|---|
| `lib/site.ts` | Branding: site name, the splash screen's three lines, the WANTED poster text |
| `lib/mock-data.ts` | **All the trip content**: dates, people, places, schedule, expenses. The one file the interview fills in |
| `db/schema.sql` | The database tables. Run once on a new Supabase project |
| `scripts/seed-sql.ts` | Turns `lib/mock-data.ts` into `db/seed.sql`. Run with `npm run seed:sql` |
| `public/mascot.svg` | Placeholder mascot (a hat). Gets replaced by a cut-out photo of the groom |
| `public/places/` | Photos of the stays and places |
| `app/globals.css` | The look: colors and fonts (tokens at the top) |
| `README.md` | The technical rules and the traps. **Read it before you change any code in `lib/` or `app/`** |

### How data flows

- **No database configured** (local, before step 5): the site serves
  `lib/mock-data.ts` and saves edits in memory. A restart wipes them. On the
  live site, every save fails with "No server hooked up yet" until the
  database is connected. That's deliberate.
- **Database configured:** Supabase is the truth. `lib/mock-data.ts` is only
  the source you regenerate `db/seed.sql` from.
- **After the link is shared,** money and flights are managed *in the app*
  (Money → Add expense, Crew → Add my info), not in the file. The seed is
  built to never overwrite those (see step 4).

---

## 2. Check the setup (5 minutes)

1. Confirm the GitHub, Supabase and Vercel plugins/MCP servers are connected
   and signed in. If one isn't, walk them through signing it in (`/mcp` in
   Claude Code shows the list).
2. Check Node is installed: `node -v` should be 22 or newer. If not, have them
   install the LTS from nodejs.org.
3. `npm install`
4. `npm run dev`, then have them open http://localhost:3000 on their computer.
   They'll see a blank trip: "Your City", a hat where the groom's face goes.
   Tell them that's the skeleton, and that you're about to fill it in.

---

## 3. The interview

Ask in this order, a few related questions at a time, conversationally. Write
answers into the files as you go (`lib/site.ts`, `lib/mock-data.ts`). Every
answer has a home in the file; the comments in `lib/mock-data.ts` show the
shape of each.

### A. The basics
- What's the groom's name? And your name, as the organizer?
- What's the trip called? Fine to not have a name; suggest a few fun ones from
  the groom's name and the city ("Mike's Last Ride", "The Final Round"). It
  goes on Home, the browser tab and the Venmo note, so keep it clean enough
  for Venmo.
- Where (city and state) and when (first day, last day)? Trips can be up to
  seven days, any days of the week.
- Your Venmo username (no @). That's where everyone's payments go.

### B. The crew
- Everyone coming, first names, groom included. Nicknames are fine if that's
  what the group chat uses.
- Confirm: **you** front the group costs and collect after? (That's the model.
  They're `isPayer: true`.) The groom is `isGroom: true`.
- ids are lowercase first names (`"mike"`) and must never change after the
  link is shared: each phone remembers who it is by id.
- Don't ask for anyone's phone number. Each guy adds his own on Crew.

### C. Where everyone sleeps
- The main stay: Airbnb, house, hotel? Address. Check-in/out times if known.
  It goes in `places` (category `stay`) and `trip.airbnbPlaceId` points at
  it. (The field says "airbnb" but it means *the main stay*, whatever it is.)
- Is there a **first night somewhere else** that only some guys come for, like
  a hotel the night before? If yes, it's the optional hotel with an RSVP:
  another `stay` place, and `trip.hotelPlaceId` points at it. Its cost splits
  among whoever taps "I'm in" (the groom never pays). If not, leave
  `hotelPlaceId: ""` and Stays skips it.
- Door code, Wi-Fi, hotel confirmation number: only if they have them. Leave
  them out otherwise; they can be added later and the rows hide until then.

### D. The schedule
- Go day by day. "What's happening Friday?" For each thing: what, where, and
  a time **only if there really is one** (a booking, a show). "Dinner
  somewhere downtown" has no time and that's fine.
- Each item gets a `short` label (one or two words) for the Home strip.
- Arrivals and departures are `marker` items ("Everyone lands", "Check out").
  Real stops are `event`s.
- Anything at a specific place links to a `places` entry via `placeId`, which
  makes the item a tile with directions.

### E. Places
- Restaurants, bars and things to do near where they're staying. They might
  have a list; if not, **offer to research** a short list (6–12 spots) for the
  city, and confirm it with them. Verify each address. Use the venue's own
  site or Google Maps, not a guess.
- `lat`/`lng` only need to be close (they drop the Uber pin). Never invent a
  Google `placeId`: a fake one breaks the Maps link; address-only works.
- Photos: save one per place to `public/places/<id>.jpg` (landscape, ~1200px
  wide). Download them; don't hotlink. Ask before using anything that isn't
  clearly fine to use, and record where each came from in
  `public/places/CREDITS.md`.

### F. Money
- What's already been paid or booked, and what did it cost? For each: title,
  total, date, who's in.
- **The groom pays nothing by default**: leave him out of `participantIds`.
  It's per expense, so on one thing he can pay his own share (put him in).
- Known but not priced yet (a dinner): `status: "tbd"`, `amountCents: null`.
  A guess: `status: "estimated"`. **Only `confirmed` ever counts toward what
  anyone owes.** Nobody is ever asked to pay a guess.
- **Money is whole cents**: $1,522.88 is `152288`. Never a decimal.
- If they have nothing priced yet, that's normal. Expenses can all be added
  later from the app.

### G. The fun stuff
- **The splash**: three short lines shown for two seconds every time the site
  opens, in big wood-type letters. The original said "<GROOM>'S A / FUCKIN' /
  COWBOY". Ask what theirs should say. All caps, the 2nd and 3rd lines one or
  two words. Goes in `lib/site.ts`.
- **The WANTED poster**: every empty screen shows a WANTED poster with the
  groom's face. Ask for a "last seen" line ("Last seen · Broadway").
- **The groom's photo** (step 6): ask now so they can find a good one. A
  clear, front-facing shot, ideally in a hat. A dumb one is better.
- **The look**: it's a Western theme (saddle brown, brass, wood type). If the
  trip isn't Western (Vegas, a lake, Miami), offer to re-theme: the colors are
  the tokens at the top of `app/globals.css`, the fonts are one Google Fonts
  link in `app/layout.tsx`. Build them a quick mock to react to before
  restyling everything.

### When the interview's done
1. `npx tsc --noEmit`: fix anything it flags in `lib/mock-data.ts`.
2. Restart `npm run dev` (the local copy only reloads on restart) and have
   them click through all five tabs on their phone-sized browser window.
   Fix what they don't like now. It's the cheapest moment.

---

## 4. The database (Supabase)

1. **Create a project** with the Supabase plugin: `list_organizations`, then
   `create_project` (if it asks you to confirm a cost first, it should be $0
   on the Free plan; tell them before confirming). Free is plenty: the
   original ran on it. Pick the region closest to them. Wait until its
   status is `ACTIVE_HEALTHY`.
2. **Create the tables:** apply `db/schema.sql` as a migration
   (`apply_migration`, name `schema`). It's all-or-nothing, so if it fails,
   nothing was created: fix and re-run.
3. **Load their trip:** `npm run seed:sql`, then run `db/seed.sql` with
   `execute_sql`. The script refuses to write if the content has a problem
   (no organizer, a bad day code, a price in dollars), and tells you what.
4. Check it landed: `select name, start_date from trip; select count(*) from people;`

**Re-running the seed later is safe.** It updates the trip, people, places
and schedule; it only *adds* expenses whose id doesn't exist yet; and it never
touches flights, phone numbers, RSVPs or payments. So the workflow for a
content change after launch (a new restaurant, a schedule change) is: edit
`lib/mock-data.ts` → `npm run seed:sql` → run `db/seed.sql`. Money changes
happen in the app.

---

## 5. Connect the site to the database

The site needs five secret settings ("environment variables"). Locally they
live in a file called `.env.local`, which never gets uploaded anywhere.

1. `SUPABASE_URL`: get it with the Supabase plugin's `get_project_url`.
2. `SUPABASE_SERVICE_ROLE_KEY`: the plugin can't fetch this one. Have them
   open Supabase → their project → **Project Settings → API keys**, copy the
   **service_role** (or **secret**) key and paste it to you. Tell them plainly:
   this key is a master key to the database. It goes in `.env.local` and in
   Vercel, nowhere else, never in the code, never in the group chat.
3. `ADMIN_PASSCODE`: ask them to pick one. It's what they type on their phone
   to unlock adding expenses and marking payments. 4+ characters, not a
   birthday, not 1234.
4. `ADMIN_SECRET` and `CRON_SECRET`: generate them; don't ask. Run
   `openssl rand -base64 48 | tr -d '/+=\n' | head -c 48` twice.

Write `.env.local` in the project root:

```
SUPABASE_URL=https://<ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<the key they pasted>
ADMIN_PASSCODE=<their passcode>
ADMIN_SECRET=<generated>
CRON_SECRET=<generated>
```

Restart `npm run dev`. Check
http://localhost:3000/api/trip shows their trip name: that's the database
answering now, not the local file. Then on Money, tap **"<their name>?
Unlock"**, enter the passcode, and add a $1 test expense. Then delete it.

---

## 6. The groom's face

The mascot shows on the splash, the loading spinner, and every WANTED poster.
It's a big part of why the site gets screenshotted.

1. Get the photo from them (they can drag it into the chat or save it into
   the project folder).
2. Cut him out: transparent background, head and shoulders (hat included if
   there is one), squared to 512×512, no circle crop. Use whatever
   background-removal tool you have. If you have none, ask them to use a free
   one (remove.bg, or Preview on a Mac: Tools → Remove Background) and hand
   you the PNG.
3. Save it as `public/mascot.png` and change `MASCOT_SRC` in
   `components/Mascot.tsx` to `"/mascot.png"`. Delete `public/mascot.svg`.
4. Optional: the app icon (`app/icon.svg`, `app/apple-icon.png`,
   `public/icons/*`) is a hat on brass. Fine to leave; nicer as the groom's
   face on brass.

---

## 7. Put it on GitHub

1. With the GitHub plugin (or `gh`), create a **private** repo under their
   account, e.g. `<groom>-bachelor-party`.
2. `git init` if needed, commit everything, push. Check `.env.local` is **not**
   in the commit (`.gitignore` already excludes it).

---

## 8. Put it online (Vercel)

1. With the Vercel plugin, create a project from the GitHub repo (framework:
   Next.js, all defaults).
2. Add the same five environment variables to **Production**, same values as
   `.env.local`.
3. Deploy. Every push to `main` redeploys from then on.
4. The site gets a free `<project>.vercel.app` address. A custom domain
   (`mikeslastride.com`) is optional and costs ~$10–20/yr. Ask before buying.
5. The daily backup (`vercel.json` → `/api/cron/snapshot`) turns on by itself.
   It also keeps the free Supabase project from going to sleep (free
   projects pause after a week with no activity).

---

## 9. Test it on a real phone, then share

Have them open the live link **on their phone** and go through this together:

- [ ] The splash plays, the groom's face shows, the fonts are the fancy ones
- [ ] Pick a name on "Who's this?". Home shows the countdown and the schedule
- [ ] Plan: every day is there; tapping a place tile opens directions
- [ ] Stays: address copies; Directions opens Apple/Google Maps
- [ ] Crew → Add my info: add a flight and phone, then check it shows
- [ ] If there's a first-night hotel: RSVP in/out works
- [ ] Money: unlock with the passcode, add a real expense (or a $1 test), check
      a non-organizer's share. Tap the Venmo button and check it opens Venmo with
      the right amount and @handle. **Don't send it.** Delete any test expense.
- [ ] Share → Add to Home Screen. It opens like an app, with the icon

When it all checks out, the link goes in the group chat. Suggest a line to
send with it, like: "Everything for the weekend is here. Add your flights on
the Crew tab. Venmo button's on Money."

---

## 10. During the trip and after

- **Adding expenses:** Money → unlock → Add expense. Pick who's in; the split
  happens automatically. Leave the groom out to cover him.
- **Marking someone paid:** Money → tap their name → Mark paid (one line) or
  Lump sum.
- **Someone opts out** of an expense: they can do it themselves by tapping the
  expense. Everyone else's share updates instantly.
- **Hotel booked?** Stays → "Lock it — rooms are booked" freezes the RSVP.
- **Content changes** (new bar, schedule shuffle): edit `lib/mock-data.ts`,
  `npm run seed:sql`, run `db/seed.sql`. Or edit the row in the Supabase table
  editor for something tiny.
- **Testing a date:** add `?now=2027-06-11T10:00` to any URL to see the site
  as it'll look then.
- **Undo:** every save is logged in the `audit_log` table, and there's a daily
  copy of everything in `snapshots`. A mistake is always recoverable.
- **After the trip:** export what they want to keep, then pause or delete the
  Supabase project.

---

## Rules that are not up for negotiation

These all bit the original build at least once. `README.md` has the reasons.

- **Money is whole cents.** Never floats, never a stored share. `lib/money.ts`.
- **Only `confirmed` expenses touch a balance.**
- **The Supabase service key never goes in browser code** and never gets a
  `NEXT_PUBLIC_` prefix (`lib/db.ts` refuses to start if it does).
- **Custom CSS goes in `@layer base` or `@layer components`** in
  `app/globals.css`, never unlayered.
- **Wood type (`<Marquee>`) only for big titles and numbers**: never under
  36px, never a sentence.
- **Nothing wrapping page content gets a CSS `transform` at rest.** It breaks
  every sheet and fixed button on the page.
- **A clean typecheck proves very little here.** After any UI change, look at
  the page in a browser, phone-sized.
- **This is Next.js 16.** APIs differ from what you may remember. Read the
  docs in `node_modules/next/dist/docs/` before writing Next.js code.
