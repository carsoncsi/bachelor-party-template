-- ════════════════════════════════════════════════════════════════════════
--  THE SCHEMA. Run once, on a brand-new Supabase project.
--
--  Pulled from the production database of the trip this site was built
--  for (Postgres 17, Supabase), cleaned up and folded into one file.
--  All-or-nothing: if any line fails, nothing is created, and you can fix
--  it and run the whole file again.
--
--  Then run db/seed.sql (generated from lib/mock-data.ts by
--  `npm run seed:sql`) to put your trip in it. SETUP-GUIDE.md, step 4.
--
--  Money is ALWAYS integer cents. Never a float, never a cached share.
--  Text primary keys throughout: the code and the seed use readable ids
--  ("mike", "the-rental", "e1").
-- ════════════════════════════════════════════════════════════════════════

begin;

-- ── the trip: exactly one row ──────────────────────────────────────────
create table trip (
  id                   boolean primary key default true check (id),  -- singleton
  name                 text not null,
  city                 text not null,
  region               text not null,          -- state, e.g. 'TX'
  start_date           date not null,
  end_date             date not null,          -- at most 6 days after start_date
  venmo_handle         text not null,          -- the organizer's, no @
  hotel_place_id       text,                   -- optional first-night hotel; null = none
  airbnb_place_id      text,                   -- the main stay (rental or hotel)
  airport_place_id     text,
  check_in             text,                   -- main stay, free text: 'Fri · 4 PM'
  check_out            text,
  door_code            text,
  wifi_network         text,
  wifi_password        text,
  group_chat_url       text,
  hotel_check_in       text,                   -- first-night hotel, free text
  hotel_check_out      text,
  hotel_room           text,
  hotel_confirmation   text,
  hotel_rsvp_locked_at timestamptz             -- set by the admin "Lock it" button
);

-- ── the crew ───────────────────────────────────────────────────────────
create table people (
  id           text primary key,               -- lowercase first name: 'mike'
  name         text not null,
  sort_order   int  not null unique,           -- decides who gets the odd penny
  is_groom     boolean not null default false, -- exactly one
  is_payer     boolean not null default false, -- exactly one: the organizer
  phone        text,                           -- each guy adds his own on Crew
  venmo_handle text
);

-- ── every location: stays, food, bars, things to do, the airport ───────
create table places (
  id        text primary key,
  name      text not null,
  category  text not null check (category in ('stay','eat','drink','do','travel')),
  photo_url text not null,                     -- '/places/<id>.jpg' in public/
  photos    text[],                            -- extra shots for the Stays carousel
  address   text not null,
  lat       double precision not null,
  lng       double precision not null,
  place_id  text,                              -- real Google place_id or null. Never invent one.
  note      text,
  url       text,
  phone     text                               -- '+15551234567'
);

-- ── the schedule ───────────────────────────────────────────────────────
create table itinerary (
  id         text primary key,
  day        text not null check (day in ('mon','tue','wed','thu','fri','sat','sun')),
  "time"     text,                             -- 'HH:MM' 24h local; null = no set time
  title      text not null,
  short      text,                             -- what the Home day strip shows
  subtitle   text,
  place_id   text references places(id) on delete set null,
  kind       text not null check (kind in ('event','marker')),  -- marker = context, no detail sheet
  sort_order int not null default 0            -- the order within a day
);

-- ── who's landing when (each guy enters his own on Crew) ───────────────
create table travel (
  id              text primary key,
  person_id       text not null references people(id) on delete cascade,
  direction       text not null check (direction in ('in','out')),
  mode            text not null check (mode in ('fly','drive')),
  local_time      text not null,               -- 'YYYY-MM-DDTHH:MM', local, no zone
  approximate     boolean,
  airline         text,
  flight_no       text,
  airport         text,
  seats_available int,
  with_person_ids text[],
  note            text,
  unique (person_id, direction)
);

-- ── the ledger ─────────────────────────────────────────────────────────
create table expenses (
  id                text primary key,
  title             text not null,
  status            text not null check (status in ('confirmed','estimated','tbd')),
  amount_cents      int check (amount_cents is null or amount_cents >= 0),
  category          text not null,
  occurred_on       date not null,
  participants_from text check (participants_from in ('hotelRsvp')),  -- the first-night hotel only
  receipt_url       text,
  notes             text,
  place_id          text references places(id) on delete set null,
  created_at        timestamptz not null default now(),
  -- The ledger is the product, so its rules live in the database too.
  -- Only `tbd` is unpriced; `confirmed` and `estimated` carry a real price.
  constraint tbd_has_no_amount check (status <> 'tbd' or amount_cents is null),
  constraint priced_unless_tbd check (status = 'tbd' or (amount_cents is not null and amount_cents > 0))
);

-- Who's in on each expense. Shares are rows, never frozen amounts: the
-- split is recomputed on every read, so an opt-out moves everyone's number.
create table expense_shares (
  expense_id text not null references expenses(id) on delete cascade,
  person_id  text not null references people(id)   on delete cascade,
  weight     int  not null default 1 check (weight > 0),
  primary key (expense_id, person_id)
);

create table payments (
  id           text primary key,
  person_id    text not null references people(id) on delete cascade,
  amount_cents int  not null check (amount_cents > 0),
  method       text not null check (method in ('venmo','cash','zelle','other')),
  paid_on      date not null,
  note         text,
  expense_id   text references expenses(id) on delete set null,  -- null = lump sum
  created_at   timestamptz not null default now()
);

create table hotel_rsvp (
  person_id text primary key references people(id) on delete cascade,
  state     text check (state in ('in','out'))   -- null = unanswered, which is not "no"
);

-- ── safety nets: free Supabase has no point-in-time recovery ───────────
-- Every write lands here first, so a bad edit is always reconstructible.
create table audit_log (
  id       bigint generated always as identity primary key,
  at       timestamptz not null default now(),
  action   text not null,
  is_admin boolean not null,
  payload  jsonb not null
);

-- A full copy of the trip, once a day, from the Vercel cron.
create table snapshots (
  id      bigint generated always as identity primary key,
  at      timestamptz not null default now(),
  payload jsonb not null
);

create index on itinerary (day, "time", sort_order);
create index on travel (direction, local_time);
create index on expense_shares (person_id);
create index on payments (person_id);
create index on audit_log (at desc);
create index on snapshots (at desc);

-- ── atomic multi-row writes ────────────────────────────────────────────
-- PostgREST has no transaction across two HTTP calls. These write an
-- expense and its shares (or a person's whole travel) in one go, so there
-- is never a moment with a half-written split.

create or replace function bach_upsert_expense(p_expense jsonb, p_shares jsonb)
returns void
language plpgsql
set search_path = public, pg_temp
as $$
declare v_id text := p_expense->>'id';
begin
  insert into expenses as e (
    id, title, status, amount_cents, category, occurred_on,
    participants_from, receipt_url, notes, place_id
  ) values (
    v_id,
    p_expense->>'title',
    p_expense->>'status',
    nullif(p_expense->>'amountCents','')::integer,
    coalesce(p_expense->>'category','Other'),
    (p_expense->>'occurredOn')::date,
    nullif(p_expense->>'participantsFrom',''),
    nullif(p_expense->>'receiptUrl',''),
    nullif(p_expense->>'notes',''),
    nullif(p_expense->>'placeId','')
  )
  on conflict (id) do update set
    title             = excluded.title,
    status            = excluded.status,
    amount_cents      = excluded.amount_cents,
    category          = excluded.category,
    occurred_on       = excluded.occurred_on,
    participants_from = excluded.participants_from,
    receipt_url       = excluded.receipt_url,
    notes             = excluded.notes,
    place_id          = excluded.place_id;

  delete from expense_shares where expense_id = v_id;
  insert into expense_shares (expense_id, person_id, weight)
  select v_id, s->>'personId', coalesce((s->>'weight')::integer, 1)
  from jsonb_array_elements(coalesce(p_shares, '[]'::jsonb)) s;
end $$;

create or replace function bach_save_travel(p_person_id text, p_rows jsonb)
returns void
language plpgsql
set search_path = public, pg_temp
as $$
begin
  delete from travel where person_id = p_person_id;
  insert into travel (
    id, person_id, direction, mode, local_time, approximate,
    airline, flight_no, airport, seats_available, with_person_ids, note
  )
  select
    r->>'id', p_person_id, r->>'direction', r->>'mode', r->>'localTime',
    coalesce((r->>'approximate')::boolean, false),
    nullif(r->>'airline',''), nullif(r->>'flightNo',''), nullif(r->>'airport',''),
    nullif(r->>'seatsAvailable','')::int,
    coalesce(array(select jsonb_array_elements_text(r->'withPersonIds')), '{}'::text[]),
    nullif(r->>'note','')
  from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) r;
end $$;

-- ── lock it down ───────────────────────────────────────────────────────
-- The browser never holds a Supabase key: every read and write goes through
-- a Next.js route with the service role, which bypasses RLS. So: RLS on,
-- forced, with NO policies, and no grants for the public API roles. The
-- anon key reaches nothing. Partial policies are where people get hurt;
-- having none removes that whole class of mistake.

do $$
declare t text;
begin
  foreach t in array array[
    'trip','people','places','itinerary','travel','expenses',
    'expense_shares','payments','hotel_rsvp','audit_log','snapshots'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
  end loop;
end $$;

revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- Functions are executable by PUBLIC by default; take that away too.
revoke all on function bach_upsert_expense(jsonb, jsonb) from public, anon, authenticated;
revoke all on function bach_save_travel(text, jsonb)      from public, anon, authenticated;
grant execute on function bach_upsert_expense(jsonb, jsonb) to service_role;
grant execute on function bach_save_travel(text, jsonb)      to service_role;

commit;
