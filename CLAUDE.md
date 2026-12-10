@AGENTS.md

# Bachelor party site — template

A phone-first website for one bachelor party: where to be, who's landing
when, and what everyone owes the organizer. Next.js 16 · React 19 ·
Tailwind v4 · Supabase Postgres · Vercel. Three runtime dependencies.

## Start here

**If the trip isn't set up yet (`lib/mock-data.ts` still says "Your City"),
read `SETUP-GUIDE.md` and follow it from the top.** It walks you through
interviewing the person you're working with, filling in their trip, and
getting the site online. Assume they've never used an AI coding tool.

Once it's live, `SETUP-GUIDE.md` section 10 covers day-to-day changes.

## Read before changing code

- `README.md`: the money rules, how reads and writes work, and the traps
  that broke the original build. Read it before touching `lib/` or `app/`.
- `lib/mock-data.ts`: all trip content, with the rules at the top.
- `lib/site.ts`: branding (name, splash lines, WANTED poster).

## Non-negotiables

- **Money is integer cents.** Never floats, never a cached share.
- **Only `confirmed` expenses touch a balance.** Nobody is asked to pay a guess.
- **Never invent a trip fact.** Unknown is blank or `tbd`.
- **The Supabase service key is server-only.** Never `NEXT_PUBLIC_`, never in git.
- **Custom CSS goes in `@layer base` / `@layer components`**, never unlayered.
- **Wood type (`<Marquee>`) never under 36px, never for a sentence.**
- **Nothing wrapping page content may carry a `transform` at rest.**
- **Typecheck-clean proves little. Look at the page in a phone-sized browser.**
