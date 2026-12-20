-- =============================================================================
-- The Poker Club — complete schema
-- =============================================================================
-- GENERATED FILE. Do not edit.
--   Regenerate with:  npm run db:bundle
--   Source of truth:  supabase/migrations/*.sql
--
-- Every migration, concatenated in order, so a fresh project can be set up in
-- one paste. Run this ONCE in the Supabase SQL Editor.
--
-- Applying it twice will fail on "type already exists" — that is correct
-- behaviour, not a problem to work around. If you need to change the schema
-- later, add a new numbered migration and run only that.
-- =============================================================================


-- ===== 0001_init.sql =============================================

-- =============================================================================
-- The Poker Club — initial schema
-- =============================================================================
-- Design rules this file enforces (see docs/build-plan.md §2 and §5):
--
--   1. ALL MONEY IS BIGINT, in whole currency units. No cents, no floats,
--      no NUMERIC. If you ever find yourself reaching for a decimal type here,
--      something has gone wrong upstream.
--   2. THE LEDGER IS APPEND-ONLY. ledger_entry rows are INSERTed and never
--      UPDATEd or DELETEd. A mistake is fixed by inserting a correction that
--      points back at the original, so history stays complete and visible.
--      This is enforced three ways: revoked privileges, a blocking trigger,
--      and the absence of any UPDATE/DELETE row-level policy.
--   3. AUTHORIZATION LIVES IN THE DATABASE. The host writes; watchers read a
--      single session via a scoped token claim. Never rely on the app hiding
--      a button.
-- =============================================================================

-- A hosted Supabase project already has an `extensions` schema with pgcrypto in
-- it, so both of these are no-ops there. On a bare Postgres neither exists yet,
-- hence creating the schema first. Functions below put both schemas on their
-- search_path so gen_random_bytes resolves either way.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- =============================================================================
-- Enumerated types
-- =============================================================================

create type book_status    as enum ('open', 'closed');
create type session_status as enum ('setup', 'live', 'counting', 'settled');

-- buyin/rebuy/cashout/expense are money events.
-- correction restates a previous entry's amount; void cancels one to zero.
create type entry_type as enum
  ('buyin', 'rebuy', 'cashout', 'expense', 'correction', 'void');

create type rule_amount_kind as enum ('percent', 'fixed');
create type rule_basis       as enum ('gross', 'net_after_others');
create type rule_charge      as enum ('winners_only', 'everyone_flat');
create type rule_destination as enum ('bill', 'kitty', 'host_fee', 'next_pot');
create type rule_split       as enum ('equal', 'by_win_size', 'across_everyone');

-- =============================================================================
-- Helper: unguessable share tokens
-- =============================================================================
-- 24 random bytes -> 32 url-safe characters, no padding.

create or replace function new_share_token()
returns text
language sql
volatile
set search_path = public, extensions
as $$
  select replace(replace(encode(gen_random_bytes(24), 'base64'), '+', '-'), '/', '_');
$$;

-- =============================================================================
-- book — a group's ledger, opened once and closed manually by the host
-- =============================================================================

create table book (
  id                uuid primary key default gen_random_uuid(),
  host_user_id      uuid not null references auth.users (id) on delete restrict,
  group_name        text not null check (length(trim(group_name)) > 0),
  currency_symbol   text not null default '$',
  status            book_status not null default 'open',
  opened_at         timestamptz not null default now(),
  closed_at         timestamptz,
  created_at        timestamptz not null default now(),

  -- closed_at is set exactly when the book is closed, never otherwise
  constraint book_closed_at_matches_status
    check ((status = 'closed') = (closed_at is not null))
);

create index book_host_idx on book (host_user_id);

-- =============================================================================
-- player — a NAME on a book, not an account
-- =============================================================================
-- The host types "Petr" and a row appears. No invite, no email, no signup.
-- claimed_by_user_id is the v2 hook for a player linking their own account;
-- leaving the column here now means v2 needs no migration.
-- A collector is an ordinary player row that a rule names as its payee — they
-- need not ever sit at a table.

create table player (
  id                  uuid primary key default gen_random_uuid(),
  book_id             uuid not null references book (id) on delete cascade,
  display_name        text not null check (length(trim(display_name)) > 0),
  claimed_by_user_id  uuid references auth.users (id) on delete set null,
  created_at          timestamptz not null default now()
);

-- One "Petr" per book, however it was capitalised
create unique index player_unique_name_per_book
  on player (book_id, lower(trim(display_name)));

create index player_book_idx on player (book_id);

-- =============================================================================
-- session — one night
-- =============================================================================

create table session (
  id             uuid primary key default gen_random_uuid(),
  book_id        uuid not null references book (id) on delete cascade,
  stakes         text,
  default_buyin  bigint not null check (default_buyin > 0),
  seat_count     int    not null check (seat_count > 0 and seat_count <= 30),
  status         session_status not null default 'setup',
  started_at     timestamptz not null,
  ended_at       timestamptz,
  -- the watcher's credential: unguessable, per-session, revocable
  share_token    text not null unique default new_share_token(),
  created_at     timestamptz not null default now(),

  constraint session_ended_at_matches_status
    check ((status = 'settled') = (ended_at is not null))
);

create index session_book_idx on session (book_id);
create index session_share_token_idx on session (share_token);

-- =============================================================================
-- session_seat — who is at THIS table
-- =============================================================================
-- left_at is set when a player cashes out and leaves.

create table session_seat (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references session (id) on delete cascade,
  player_id   uuid not null references player (id) on delete restrict,
  seated_at   timestamptz not null default now(),
  left_at     timestamptz,

  unique (session_id, player_id)
);

create index session_seat_session_idx on session_seat (session_id);

-- =============================================================================
-- ledger_entry — THE APPEND-ONLY RECORD OF MONEY
-- =============================================================================
-- id is generated by the CLIENT so that a retry after a dropped connection
-- collapses to the same row (idempotency key). seq is the host's local
-- monotonic counter, giving a stable order independent of arrival time.
--
-- occurred_at is when the money moved (the host can back-date it).
-- created_at is when the row was actually written. Both are kept: the feed
-- shows one, the audit trail needs the other.

create table ledger_entry (
  id                 uuid primary key,
  session_id         uuid not null references session (id) on delete cascade,
  seq                int  not null,
  type               entry_type not null,

  -- the player the money concerns (buy-in/rebuy/cash-out)
  player_id          uuid references player (id) on delete restrict,
  -- who fronted a shared expense
  payer_id           uuid references player (id) on delete restrict,

  amount             bigint not null check (amount >= 0),
  note               text,

  occurred_at        timestamptz not null,
  created_at         timestamptz not null default now(),

  -- set on correction/void: the entry being restated
  corrects_entry_id  uuid references ledger_entry (id) on delete restrict,

  created_by_user_id uuid not null default auth.uid(),

  unique (session_id, seq),

  -- Each entry type has a different shape, and the database enforces it.
  constraint ledger_entry_shape check (
    case type
      when 'buyin'   then player_id is not null and payer_id is null
                          and amount > 0 and corrects_entry_id is null
      when 'rebuy'   then player_id is not null and payer_id is null
                          and amount > 0 and corrects_entry_id is null
      when 'cashout' then player_id is not null and payer_id is null
                          and corrects_entry_id is null
      when 'expense' then payer_id  is not null and player_id is null
                          and amount > 0 and corrects_entry_id is null
      -- a correction restates an amount; the original stays in the table
      when 'correction' then corrects_entry_id is not null
      -- a void cancels an entry to nothing
      when 'void'       then corrects_entry_id is not null and amount = 0
    end
  )
);

create index ledger_entry_session_seq_idx on ledger_entry (session_id, seq);
create index ledger_entry_player_idx      on ledger_entry (player_id);
create index ledger_entry_corrects_idx    on ledger_entry (corrects_entry_id);

-- --- Append-only enforcement -------------------------------------------------
-- Belt and braces: privileges are revoked below, and this trigger makes an
-- UPDATE or DELETE fail loudly even if someone connects as a wider role.

create or replace function ledger_entry_is_append_only()
returns trigger
language plpgsql
as $$
begin
  raise exception
    'ledger_entry is append-only: % is not permitted. Insert a correction or void entry instead.',
    tg_op;
end;
$$;

create trigger ledger_entry_no_update
  before update on ledger_entry
  for each statement execute function ledger_entry_is_append_only();

create trigger ledger_entry_no_delete
  before delete on ledger_entry
  for each statement execute function ledger_entry_is_append_only();

-- =============================================================================
-- money_rule — what comes off the table at settle-up (never during play)
-- =============================================================================
-- For percent rules, `amount` is a whole percent (10 means 10%).
-- For fixed rules, `amount` is whole currency units.
-- Rules apply in sort_order, which is what makes 'net_after_others' well-defined
-- and the whole settlement reproducible.

create table money_rule (
  id                   uuid primary key default gen_random_uuid(),
  book_id              uuid not null references book (id) on delete cascade,
  name                 text not null check (length(trim(name)) > 0),
  active               boolean not null default true,

  amount_kind          rule_amount_kind not null,
  amount               bigint not null check (amount > 0),
  basis                rule_basis       not null,
  charge               rule_charge      not null,
  destination          rule_destination not null,
  split                rule_split       not null,

  -- exactly one person physically holds this money; need not be playing
  collector_player_id  uuid not null references player (id) on delete restrict,

  sort_order           int not null default 0,
  created_at           timestamptz not null default now(),

  constraint money_rule_percent_in_range
    check (amount_kind <> 'percent' or amount between 1 and 100)
);

create index money_rule_book_idx on money_rule (book_id, sort_order);

-- =============================================================================
-- final_count — the host's end-of-night chip count
-- =============================================================================
-- Only for players still seated. Anyone who cashed out keeps what they left
-- with. The app blocks settlement until counted chips reconcile exactly.

create table final_count (
  id             uuid primary key default gen_random_uuid(),
  session_id     uuid not null references session (id) on delete cascade,
  player_id      uuid not null references player (id) on delete restrict,
  counted_chips  bigint not null check (counted_chips >= 0),
  created_at     timestamptz not null default now(),

  unique (session_id, player_id)
);

-- =============================================================================
-- settlement — the frozen, auditable result of the night's math
-- =============================================================================
-- Snapshots the exact rules and inputs alongside the output, plus the version
-- of the algorithm that produced it. Re-running that version against
-- inputs_snapshot must reproduce computed_transfers exactly — that is what
-- "reproducible and auditable" means in practice.
--
-- computed_transfers is what the app calculated.
-- final_transfers is what the room agreed, if they overrode it.
-- Both are kept. Neither is ever overwritten by the other.

create table settlement (
  id                  uuid primary key default gen_random_uuid(),
  session_id          uuid not null unique references session (id) on delete cascade,

  algorithm_version   text not null,
  rules_snapshot      jsonb not null,
  inputs_snapshot     jsonb not null,
  computed_transfers  jsonb not null,
  final_transfers     jsonb,

  total_off_table     bigint not null check (total_off_table >= 0),
  computed_at         timestamptz not null default now(),
  frozen              boolean not null default true
);

-- =============================================================================
-- Authorization helpers
-- =============================================================================
-- SECURITY DEFINER so a policy can check book ownership without the caller
-- needing to read the book table directly (which would recurse through RLS).

create or replace function is_book_host(target_book_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from book
    where book.id = target_book_id
      and book.host_user_id = auth.uid()
  );
$$;

-- A watcher's token is exchanged (by an edge function) for a scoped JWT
-- carrying share_session_id. Reading it from the JWT — rather than from a
-- request header — means the SAME rule governs REST reads and realtime
-- websocket subscriptions.

create or replace function watcher_session_id()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'share_session_id', '')::uuid;
$$;

-- Can the caller read this session? Either they host its book, or they hold a
-- watcher token scoped to it.
create or replace function can_read_session(target_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    target_session_id = watcher_session_id()
    or exists (
      select 1 from session s
      where s.id = target_session_id
        and is_book_host(s.book_id)
    );
$$;

-- The book behind the caller's watcher token, if any.
create or replace function watcher_book_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select s.book_id from session s where s.id = watcher_session_id();
$$;

-- =============================================================================
-- Row Level Security
-- =============================================================================

alter table book          enable row level security;
alter table player        enable row level security;
alter table session       enable row level security;
alter table session_seat  enable row level security;
alter table ledger_entry  enable row level security;
alter table money_rule    enable row level security;
alter table final_count   enable row level security;
alter table settlement    enable row level security;

-- --- book --------------------------------------------------------------------
create policy book_host_all on book
  for all to authenticated
  using (host_user_id = auth.uid())
  with check (host_user_id = auth.uid());

-- --- player ------------------------------------------------------------------
create policy player_host_all on player
  for all to authenticated
  using (is_book_host(book_id))
  with check (is_book_host(book_id));

create policy player_watcher_read on player
  for select to authenticated, anon
  using (book_id = watcher_book_id());

-- --- session -----------------------------------------------------------------
create policy session_host_all on session
  for all to authenticated
  using (is_book_host(book_id))
  with check (is_book_host(book_id));

create policy session_watcher_read on session
  for select to authenticated, anon
  using (id = watcher_session_id());

-- --- session_seat ------------------------------------------------------------
create policy session_seat_host_all on session_seat
  for all to authenticated
  using (exists (select 1 from session s where s.id = session_id and is_book_host(s.book_id)))
  with check (exists (select 1 from session s where s.id = session_id and is_book_host(s.book_id)));

create policy session_seat_watcher_read on session_seat
  for select to authenticated, anon
  using (session_id = watcher_session_id());

-- --- ledger_entry ------------------------------------------------------------
-- NOTE: only SELECT and INSERT policies exist. There is deliberately no
-- UPDATE or DELETE policy, because the ledger is append-only.

create policy ledger_entry_read on ledger_entry
  for select to authenticated, anon
  using (can_read_session(session_id));

create policy ledger_entry_host_insert on ledger_entry
  for insert to authenticated
  with check (
    exists (select 1 from session s where s.id = session_id and is_book_host(s.book_id))
  );

-- --- money_rule --------------------------------------------------------------
create policy money_rule_host_all on money_rule
  for all to authenticated
  using (is_book_host(book_id))
  with check (is_book_host(book_id));

create policy money_rule_watcher_read on money_rule
  for select to authenticated, anon
  using (book_id = watcher_book_id());

-- --- final_count -------------------------------------------------------------
create policy final_count_host_all on final_count
  for all to authenticated
  using (exists (select 1 from session s where s.id = session_id and is_book_host(s.book_id)))
  with check (exists (select 1 from session s where s.id = session_id and is_book_host(s.book_id)));

create policy final_count_watcher_read on final_count
  for select to authenticated, anon
  using (session_id = watcher_session_id());

-- --- settlement --------------------------------------------------------------
create policy settlement_host_all on settlement
  for all to authenticated
  using (exists (select 1 from session s where s.id = session_id and is_book_host(s.book_id)))
  with check (exists (select 1 from session s where s.id = session_id and is_book_host(s.book_id)));

create policy settlement_watcher_read on settlement
  for select to authenticated, anon
  using (session_id = watcher_session_id());

-- =============================================================================
-- Privileges
-- =============================================================================
-- RLS decides WHICH rows; these decide WHICH VERBS are possible at all.
-- ledger_entry never gets UPDATE or DELETE, by anyone, ever.

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete
  on book, player, session, session_seat, money_rule, final_count, settlement
  to authenticated;

grant select on
  book, player, session, session_seat, money_rule, final_count, settlement
  to anon;

grant select, insert on ledger_entry to authenticated;
grant select            on ledger_entry to anon;
revoke update, delete   on ledger_entry from authenticated, anon;

-- =============================================================================
-- Realtime
-- =============================================================================
-- Watchers subscribe to the ledger of the session they hold a token for.
-- Wrapped in a guard so this migration also runs on a plain Postgres without
-- Supabase's realtime publication.

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table ledger_entry;
    alter publication supabase_realtime add table session;
    alter publication supabase_realtime add table session_seat;
  end if;
end;
$$;

-- ===== 0002_close_gate.sql =============================================

-- =============================================================================
-- The close gate
-- =============================================================================
-- A night may be settled only if the money balances, OR if the host looked at
-- the exact shortfall and confirmed it. This is enforced in three places, on
-- purpose: the UI shows the mismatch live and blocks the button, the settlement
-- engine refuses to compute, and the database refuses to store. The first two
-- can be bypassed by a stale client; this one cannot.
-- =============================================================================

alter table settlement
  -- counted − expected, signed. Negative means money is missing, positive means
  -- there is more on the table than the ledger accounts for. Zero is a night
  -- that balanced, which is the overwhelmingly common case.
  add column discrepancy_amount        bigint not null default 0,
  add column discrepancy_confirmed_by  uuid references auth.users (id) on delete restrict,
  add column discrepancy_confirmed_at  timestamptz,
  add column discrepancy_note          text;

-- A discrepancy exists if and only if somebody put their name to it. This is
-- the rule that stops missing money being recorded quietly, and it is why the
-- confirmation is stored rather than being a transient UI acknowledgement.
alter table settlement
  add constraint settlement_discrepancy_is_confirmed check (
    (discrepancy_amount = 0
      and discrepancy_confirmed_by is null
      and discrepancy_confirmed_at is null)
    or
    (discrepancy_amount <> 0
      and discrepancy_confirmed_by is not null
      and discrepancy_confirmed_at is not null)
  );

comment on column settlement.discrepancy_amount is
  'Counted chips minus the money the ledger says is on the table. Non-zero only with a recorded host confirmation.';

-- A night that has been settled cannot quietly become unsettled, and a frozen
-- settlement's numbers must not move. Corrections are made by adding ledger
-- entries and re-settling, exactly like the ledger itself.
create or replace function settlement_is_immutable_once_frozen()
returns trigger
language plpgsql
as $$
begin
  if old.frozen then
    -- The room is allowed to redistribute who physically pays whom; nothing
    -- else about a frozen settlement may change.
    if new.computed_transfers is distinct from old.computed_transfers
       or new.inputs_snapshot   is distinct from old.inputs_snapshot
       or new.rules_snapshot    is distinct from old.rules_snapshot
       or new.total_off_table   is distinct from old.total_off_table
       or new.algorithm_version is distinct from old.algorithm_version
       or new.discrepancy_amount is distinct from old.discrepancy_amount then
      raise exception
        'This settlement is frozen. Add a correcting ledger entry and settle again rather than editing it.';
    end if;
  end if;
  return new;
end;
$$;

create trigger settlement_frozen_guard
  before update on settlement
  for each row execute function settlement_is_immutable_once_frozen();

-- ===== 0003_split_rules.sql =============================================

-- =============================================================================
-- Money rules, as re-specified by the 12 August handoff
-- =============================================================================
--   M1  bill splits become by_percent / evenly / custom
--   M2  one person covering a bill is a custom split with one non-zero row
--   M3  a percentage may only ever be charged to winners
--   M5  rule order is host-editable
--   M7  rounding granularity is a group rule, now including 1k
--   M7b settlement due — a reminder, never an automatic settlement
-- =============================================================================

-- --- M1/M2: the split values ------------------------------------------------
-- `across_everyone` is gone rather than renamed: it duplicated
-- charge = 'everyone_flat', and two settings competing to decide who pays is
-- how a rule ends up meaning something nobody intended. Existing rows carrying
-- it become an even split, with `charge` left to say who pays.

alter type rule_split rename to rule_split_old;
create type rule_split as enum ('by_percent', 'evenly', 'custom');

alter table money_rule
  alter column split drop default,
  alter column split type rule_split using (
    case split::text
      when 'by_win_size'     then 'by_percent'
      when 'equal'           then 'evenly'
      when 'across_everyone' then 'evenly'
      else 'evenly'
    end::rule_split
  );

drop type rule_split_old;

-- Per-person amounts, only for a custom split. Stored as jsonb rather than a
-- child table: it is written and read whole, always alongside its rule, and
-- never queried across rules.
alter table money_rule
  add column custom_shares jsonb;

alter table money_rule
  add constraint money_rule_custom_shares_match_split check (
    (split = 'custom' and custom_shares is not null)
    or (split <> 'custom' and custom_shares is null)
  );

comment on column money_rule.custom_shares is
  'Only when split = custom: [{"playerId":uuid,"amount":int}]. Must sum to the rule''s resolved amount — for a bill, to the real expense total. Enforced in the settlement engine, which is the only thing that knows the expense total.';

-- --- M3: a percentage is a cut of a win, so only winners can pay it ---------
alter table money_rule
  add constraint money_rule_percent_charges_winners check (
    amount_kind <> 'percent' or charge = 'winners_only'
  );

-- --- M7: rounding granularity, now including 1k -----------------------------
create type rounding_mode as enum
  ('cents', 'dollars', 'tens', 'fifties', 'hundreds', 'thousands');

alter table book
  add column rounding_mode rounding_mode;

comment on column book.rounding_mode is
  'Null means dollars. This changes what people actually pay, so it belongs in the rules snapshot a night settles with — it is not a display setting. cents additionally requires amounts in minor units, which is not built.';

-- --- M7b: settlement due ----------------------------------------------------
-- A reminder only. Nothing in the database or the engine settles a night
-- because a date passed; this exists so the app can nudge.

create type settlement_due_kind as enum
  ('same_night', 'after_days', 'weeks_end', 'months_end');

alter table book
  add column settlement_due_kind      settlement_due_kind not null default 'same_night',
  add column settlement_due_days      int,
  add column settlement_due_next_working_day boolean not null default false,
  -- a night may override the group's default
  add constraint book_settlement_due_days_present check (
    (settlement_due_kind = 'after_days' and settlement_due_days is not null and settlement_due_days > 0)
    or (settlement_due_kind <> 'after_days' and settlement_due_days is null)
  );

alter table session
  add column settlement_due_kind      settlement_due_kind,
  add column settlement_due_days      int,
  add column settlement_due_next_working_day boolean,
  add column settlement_due_at        timestamptz;

comment on column session.settlement_due_kind is
  'Null means inherit the group''s rule. settlement_due_at is the resolved date, computed when the night opens so the reminder does not shift if the group rule changes later.';

-- --- M5: rule order is host-editable ----------------------------------------
-- sortOrder was always stored; it is now user-writable and shown in the list,
-- so ties would surface as rules silently swapping places.
create unique index money_rule_order_unique
  on money_rule (book_id, sort_order);

-- --- E5: what happens to money that is missing -------------------------------
-- Two ways to close a short night, both legitimate:
--
--   RECORD  — the gap is confirmed and noted, nobody is assigned it, and the
--             payouts get adjusted by hand afterwards. This is the default.
--   ABSORB  — somebody takes it on the spot: a player, or whoever holds the
--             kitty. Available, but never the automatic choice; the app must
--             not decide on its own that the kitty eats a shortfall.
alter table settlement
  add column discrepancy_absorbed_by uuid references player (id) on delete restrict;

alter table settlement
  add constraint settlement_absorber_needs_a_discrepancy check (
    discrepancy_absorbed_by is null or discrepancy_amount <> 0
  );

comment on column settlement.discrepancy_absorbed_by is
  'Null means the gap was recorded but left unassigned — the note explains it and the payouts are adjusted by hand. Set means this person took it at settle-up.';

-- ===== 0004_spends.sql =============================================

-- 0004 · A spend is covered by somebody, by the kitty, or by nobody yet
--
-- Rev 12 replaces the B-series bill screens with L1–L6, and with them the idea
-- that every expense has exactly one person to pay back. A spend now has four
-- shapes, and this migration is what makes the last three representable:
--
--   one player       payer_id set. Repaid exactly what they fronted.
--   several players  one row each, sharing spend_group. Each repaid their own.
--   the kitty        payer_id null, covered_by 'kitty'. Nobody is repaid; the
--                    money left the kitty.
--   nobody yet       payer_id null, covered_by 'unpaid'. On the bill, owed to
--                    nobody, and tagged amber until someone is named.
--
-- The money consequence is contained: an expense with no payer still counts
-- towards the bill the winners split, and simply creates no credit at
-- settle-up. That is why the two cases can share one shape.

alter table ledger_entry
  add column covered_by  text,
  add column spend_group uuid;

comment on column ledger_entry.covered_by is
  'Expenses with no person behind them: ''kitty'' or ''unpaid''. Mutually exclusive with payer_id.';
comment on column ledger_entry.spend_group is
  'Ties the several fronters of one spend together. Null when one entry is the whole spend.';

alter table ledger_entry
  add constraint ledger_entry_covered_by_known
  check (covered_by is null or covered_by in ('kitty', 'unpaid'));

-- The shape check is replaced wholesale rather than amended: the expense arm
-- is the only line that changes, but a CHECK constraint cannot be edited in
-- place, and restating it keeps the whole shape readable in one query.
alter table ledger_entry drop constraint ledger_entry_shape;

alter table ledger_entry
  add constraint ledger_entry_shape check (
    case type
      when 'buyin'   then player_id is not null and payer_id is null
                          and amount > 0 and corrects_entry_id is null
                          and covered_by is null
      when 'rebuy'   then player_id is not null and payer_id is null
                          and amount > 0 and corrects_entry_id is null
                          and covered_by is null
      when 'cashout' then player_id is not null and payer_id is null
                          and corrects_entry_id is null
                          and covered_by is null
      -- Exactly one of payer_id and covered_by. A spend always says who is
      -- owed for it, and "nobody" is an answer that has to be written down
      -- rather than left as a missing column.
      when 'expense' then player_id is null
                          and amount > 0 and corrects_entry_id is null
                          and ((payer_id is not null and covered_by is null)
                            or (payer_id is null and covered_by is not null))
      when 'correction' then corrects_entry_id is not null and covered_by is null
      when 'void'       then corrects_entry_id is not null and amount = 0
                          and covered_by is null
    end
  );

create index ledger_entry_spend_group_idx on ledger_entry (spend_group)
  where spend_group is not null;

-- ===== 0005_watcher_access.sql =============================================

-- =============================================================================
-- The watcher's credential
-- =============================================================================
-- 0001 built the read side of this and left the write side unbuilt: every
-- *_watcher_read policy asks watcher_session_id(), which reads a
-- `share_session_id` claim out of the caller's JWT, and nothing yet puts that
-- claim there. The build plan's answer was an edge function that mints a
-- custom-signed token. This file does the same job entirely inside Postgres:
--
--   1. The watcher signs in ANONYMOUSLY. Supabase issues them a real user and a
--      real JWT with no email, no password and no sign-up.
--   2. They call redeem_share_token() with the token from the link. It records
--      a row in share_grant — the only way such a row can ever be created.
--   3. custom_access_token_hook() runs whenever a token is issued for them and
--      stamps their live grant into the JWT as share_session_id.
--
-- The claim ends up in exactly the place 0001 already expects, which matters
-- for one specific reason: a claim inside the JWT governs the realtime
-- websocket as well as ordinary REST reads. A token passed in a header would
-- have authorized only the latter, and a watcher who cannot subscribe is a
-- watcher who cannot watch.
--
-- No edge function, no signing key, and the service_role key stays out of it.
-- =============================================================================

-- =============================================================================
-- share_grant — one watcher, one night
-- =============================================================================
-- Written only by redeem_share_token (below); the table carries no INSERT
-- privilege for anybody, so possession of a valid token is the only route in.
-- Revoking is an UPDATE the host may make, never a delete, so "this phone was
-- let in on the 4th and cut off on the 11th" stays legible afterwards.

create table share_grant (
  user_id     uuid not null references auth.users (id) on delete cascade,
  session_id  uuid not null references session (id) on delete cascade,
  granted_at  timestamptz not null default now(),
  revoked_at  timestamptz,
  primary key (user_id, session_id)
);

-- The hook reads this on every token issue and refresh, so it is the one query
-- here that has to stay cheap.
create index share_grant_live_idx
  on share_grant (user_id, granted_at desc)
  where revoked_at is null;

create index share_grant_session_idx on share_grant (session_id);

comment on table share_grant is
  'A watcher device that redeemed a session''s share link. Created only by redeem_share_token; revoked by the host.';

-- =============================================================================
-- Redeeming a link
-- =============================================================================
-- SECURITY DEFINER because the caller cannot see the session they are asking
-- about — that is the entire point of the token. It looks up by share_token and
-- nothing else, so the token alone decides, and a caller who guesses wrong
-- learns nothing beyond "no".

create or replace function redeem_share_token(token text)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  watcher uuid := auth.uid();
  target  uuid;
begin
  if watcher is null then
    raise exception 'Sign in first — even a watcher needs a device identity to hold the grant.';
  end if;

  -- Only sessions in an open book. Closing the book ends the room's access to
  -- it, which is what a host means by closing a book.
  select s.id into target
  from session s
  join book b on b.id = s.book_id
  where s.share_token = redeem_share_token.token
    and b.status = 'open';

  if target is null then
    -- Deliberately one message for "no such token" and "book is closed": a
    -- stranger holding a guess should not be able to tell those apart.
    raise exception 'That link does not open anything.';
  end if;

  insert into share_grant (user_id, session_id)
  values (watcher, target)
  on conflict (user_id, session_id) do update
    set granted_at = now(),
        revoked_at = null;

  return target;
end;
$$;

comment on function redeem_share_token(text) is
  'Exchange a session share link for a read-only grant. The new claim reaches the JWT on the next token refresh.';

-- =============================================================================
-- Revoking
-- =============================================================================
-- Rotating the token as well as revoking the grants is what makes this final —
-- revoking alone would leave every watcher free to redeem the same link again.
--
-- SECURITY DEFINER, with the ownership check written out in full rather than
-- left to the policies. Rotation calls new_share_token(), which reaches into
-- the extensions schema for gen_random_bytes, and that is not reliably visible
-- to the caller's role. Since the check has to be explicit, it is the first
-- thing the function does and it fails closed.
--
-- One honest gap: a watcher's current access token keeps its claim until it
-- expires (an hour at most). Revocation stops the next refresh, not the current
-- token. For a home game that is the right trade; anything stricter means
-- checking a table on every read.

create or replace function revoke_share_access(target_session_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  owned boolean;
begin
  select is_book_host(s.book_id) into owned
  from session s
  where s.id = target_session_id;

  if not coalesce(owned, false) then
    raise exception 'That night is not yours to revoke.';
  end if;

  update share_grant
     set revoked_at = now()
   where session_id = target_session_id
     and revoked_at is null;

  update session
     set share_token = new_share_token()
   where id = target_session_id;
end;
$$;

comment on function revoke_share_access(uuid) is
  'Cut off every watcher of a night and rotate its link. Existing access tokens keep working until they expire.';

-- =============================================================================
-- The access token hook
-- =============================================================================
-- Supabase calls this each time it issues or refreshes a token, handing it the
-- user and the claims it is about to sign, and signs whatever comes back. It
-- must be enabled once in the dashboard: Authentication -> Hooks -> Customize
-- Access Token. Until it is, this function is inert and watchers read nothing —
-- see docs/auth-test-period.md.
--
-- The claim is a single session: the most recent live grant. A watcher opens
-- tonight's link and sees tonight. Reading back through old nights would need
-- an array claim and a rewrite of the policies in 0001, and no screen asks for
-- it yet.

create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  watched uuid;
  claims  jsonb := event -> 'claims';
begin
  select session_id into watched
  from share_grant
  where user_id = (event ->> 'user_id')::uuid
    and revoked_at is null
  order by granted_at desc
  limit 1;

  if watched is null then
    -- Strip rather than leave alone: a host who is not watching anything must
    -- never carry a stale claim, and nor must a watcher who has been cut off.
    claims := claims - 'share_session_id';
  else
    claims := jsonb_set(claims, '{share_session_id}', to_jsonb(watched::text));
  end if;

  return jsonb_set(event, '{claims}', claims);
end;
$$;

comment on function public.custom_access_token_hook(jsonb) is
  'Stamps the caller''s live share grant into their JWT so RLS and realtime both see it. Enabled in Authentication -> Hooks.';

-- Only the auth server may run the hook, and only it may read the table behind
-- the hook's back. Everyone else goes through the policies below.
revoke execute on function public.custom_access_token_hook(jsonb) from public, anon, authenticated;
grant  execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
grant  usage   on schema public to supabase_auth_admin;
grant  select  on table share_grant to supabase_auth_admin;

-- =============================================================================
-- A watcher is not a host
-- =============================================================================
-- An anonymous user holds the `authenticated` role like anybody else, so
-- without this they could create a book of their own and write into it. Nobody
-- would see it, but it is still a stranger writing rows into the database, and
-- the test period is exactly when that gets discovered by accident.
--
-- Every host policy in 0001 except book's own routes through is_book_host, so
-- teaching that one function to refuse anonymous callers covers all of them.

create or replace function is_anonymous_caller()
returns boolean
language sql
stable
as $$
  select coalesce(
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'is_anonymous')::boolean,
    false
  );
$$;

create or replace function is_book_host(target_book_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not is_anonymous_caller() and exists (
    select 1 from book
    where book.id = target_book_id
      and book.host_user_id = auth.uid()
  );
$$;

drop policy book_host_all on book;

create policy book_host_all on book
  for all to authenticated
  using (host_user_id = auth.uid() and not is_anonymous_caller())
  with check (host_user_id = auth.uid() and not is_anonymous_caller());

-- =============================================================================
-- Row Level Security on the grants themselves
-- =============================================================================

alter table share_grant enable row level security;

-- A watcher can see that they were let in, and to what. Nothing else.
create policy share_grant_own_read on share_grant
  for select to authenticated
  using (user_id = auth.uid());

-- The host of the night can list its watchers and revoke them. INSERT is in the
-- policy for completeness but unreachable: the table grants no INSERT to anyone.
create policy share_grant_host_all on share_grant
  for all to authenticated
  using (exists (select 1 from session s where s.id = session_id and is_book_host(s.book_id)))
  with check (exists (select 1 from session s where s.id = session_id and is_book_host(s.book_id)));

-- The auth server, reading for the hook.
create policy share_grant_auth_admin_read on share_grant
  for select to supabase_auth_admin
  using (true);

-- No INSERT, by anyone. redeem_share_token is the only door.
grant select, update, delete on share_grant to authenticated;

-- ===== 0006_sync_contract_fixes.sql =============================================

-- =============================================================================
-- What replaying the app's own writes turned up
-- =============================================================================
-- `supabase/test/03_sync_contract.sql` sends exactly what the phone sends, in
-- the order it sends it, as the host. Two things in the schema turned out to be
-- reachable only by a caller with privileges the app does not have.
-- =============================================================================

-- --- Minting a share token ---------------------------------------------------
-- Every session row defaults share_token to new_share_token(), which reaches
-- into the extensions schema for gen_random_bytes. Whether the CALLER can see
-- that schema then decides whether a night can be created at all — and the app
-- inserts sessions as `authenticated`, not as the owner.
--
-- Hosted Supabase grants that usage, so this would probably have worked in
-- production and definitely not in any test. "Probably" is the wrong word for
-- the statement that opens a night: SECURITY DEFINER runs it as the function's
-- owner, so the token is minted the same way no matter who asks.

create or replace function new_share_token()
returns text
language sql
volatile
security definer
set search_path = public, extensions
as $$
  select replace(replace(encode(gen_random_bytes(24), 'base64'), '+', '-'), '/', '_');
$$;

-- --- Rule order --------------------------------------------------------------
-- 0003 made (book_id, sort_order) unique so that a host reordering rules could
-- not leave two sharing a position.
--
-- The intent is right and the constraint is in the wrong place. Rules are held
-- PER NIGHT on the phone — a night is settled with the rules it opened with, so
-- each night carries its own copy — while money_rule is per BOOK. Any ordinary
-- act that gives a rule a new id at the same position (deleting one and adding
-- another in its place, or a rule carried forward from a night that predates
-- proper ids) collides with a row that is still holding that position for an
-- older night. The insert fails, and because the outbox halts at its first
-- failure, it takes the whole queue down with it — every subsequent night stops
-- reaching the server, silently.
--
-- The order is still meaningful and still shown; it is now the app's business
-- to keep it contiguous, which it can, rather than the database's to enforce
-- across nights that legitimately disagree.

drop index if exists money_rule_order_unique;

create index money_rule_order_idx on money_rule (book_id, sort_order);

comment on column money_rule.sort_order is
  'The order rules are applied and listed in. Not unique per book: nights carry their own copy of the rules, so two nights can hold the same position with different rows.';

-- ===== 0007_player_identity.sql =============================================

-- =============================================================================
-- Claiming your place
-- =============================================================================
-- A player is a NAME in the host's book first and an account only later, if
-- ever. This is the "later": the host issues a code bound to one member row,
-- and whoever redeems it becomes the person that row has always described.
-- Their seat and their nights are already there — nothing is created, only
-- attached. See `docs/player-identity.md` and X2 on the After-the-night board.
--
-- THE CODE IS THE PRIMITIVE, not the link. A link is a convenience wrapper
-- around the same ten characters, because a link cannot be relied on to arrive:
-- during development it points at a laptop on somebody's wifi, and forever
-- after it is at the mercy of whatever chat app mangles it. A code can be read
-- down a phone.
--
-- WHAT THIS BUYS A PLAYER: read access to the books they belong to. Nothing
-- else. Only the host writes to a book, before and after claiming — that is the
-- single-writer rule the whole sync model rests on, and claiming does not
-- weaken it.
-- =============================================================================

-- --- The code ----------------------------------------------------------------
-- Ten characters from an alphabet with no 0/O, 1/I/L or U in it, because this
-- gets read aloud across a table and typed by somebody who has had a drink.
-- 32^10 is about 50 bits: not guessable, and short enough to say.
--
-- SECURITY DEFINER for the same reason new_share_token is — gen_random_bytes
-- lives in the extensions schema, and whether the CALLER can see it should not
-- decide whether an invite can be made.

create or replace function new_invite_code()
returns text
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKMNPQRSTVWXYZ';
  bytes    bytea := gen_random_bytes(10);
  out      text := '';
  i        int;
begin
  for i in 0..9 loop
    out := out || substr(alphabet, (get_byte(bytes, i) % length(alphabet)) + 1, 1);
  end loop;
  return out;
end;
$$;

-- --- The invite --------------------------------------------------------------
-- One row per code. Kept after it is claimed rather than deleted: who was
-- invited, by whom, when, and whether it was ever used is exactly the history a
-- host wants when somebody says "I never got it".

create table player_invite (
  id             uuid primary key default gen_random_uuid(),
  book_id        uuid not null references book (id) on delete cascade,
  player_id      uuid not null references player (id) on delete cascade,
  code           text not null unique,

  created_by     uuid not null references auth.users (id) on delete restrict,
  created_at     timestamptz not null default now(),
  expires_at     timestamptz not null default now() + interval '7 days',

  claimed_at     timestamptz,
  claimed_by     uuid references auth.users (id) on delete set null,
  revoked_at     timestamptz,

  -- A claim records both facts or neither.
  constraint player_invite_claim_is_whole
    check ((claimed_at is null) = (claimed_by is null))
);

create index player_invite_player_idx on player_invite (player_id);
create index player_invite_book_idx on player_invite (book_id);

comment on table player_invite is
  'A one-use code binding a person to a member row. Kept after use as the record of who was invited and when.';

-- Only ONE live invite per player at a time. Issuing a new one replaces the
-- old, which is what "re-issue" means and what stops two codes for one seat
-- floating around a group chat.
create unique index player_invite_one_live
  on player_invite (player_id)
  where claimed_at is null and revoked_at is null;

-- =============================================================================
-- Issuing
-- =============================================================================

create or replace function create_player_invite(target_player_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  target_book uuid;
  already     uuid;
  code        text;
begin
  select p.book_id into target_book from player p where p.id = target_player_id;
  if target_book is null then
    raise exception 'No such player.';
  end if;

  -- The host of the book, and nobody else. Written out rather than left to a
  -- policy because this function runs as its owner.
  if not is_book_host(target_book) then
    raise exception 'Only the host can invite somebody to their book.';
  end if;

  select p.claimed_by_user_id into already from player p where p.id = target_player_id;
  if already is not null then
    raise exception 'That player has already been claimed.';
  end if;

  -- Re-issuing retires whatever was outstanding, so exactly one code is live.
  update player_invite
     set revoked_at = now()
   where player_id = target_player_id
     and claimed_at is null
     and revoked_at is null;

  code := new_invite_code();

  insert into player_invite (book_id, player_id, code, created_by)
  values (target_book, target_player_id, code, auth.uid());

  return code;
end;
$$;

comment on function create_player_invite(uuid) is
  'Issue a one-use code for a member row. Retires any code still outstanding for that player.';

create or replace function revoke_player_invite(target_player_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  target_book uuid;
begin
  select p.book_id into target_book from player p where p.id = target_player_id;
  if target_book is null or not is_book_host(target_book) then
    raise exception 'That invite is not yours to revoke.';
  end if;

  update player_invite
     set revoked_at = now()
   where player_id = target_player_id
     and claimed_at is null
     and revoked_at is null;
end;
$$;

-- =============================================================================
-- Redeeming
-- =============================================================================
-- SECURITY DEFINER because the caller can see nothing about the book until this
-- succeeds — that is the point of a code. It reports one message for every kind
-- of failure, so somebody holding a guess learns nothing from which way it
-- fails.

create or replace function redeem_player_invite(code text)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  claimant   uuid := auth.uid();
  invite     player_invite;
  mine       uuid;
begin
  if claimant is null then
    raise exception 'Sign in first — a claim has to belong to somebody.';
  end if;

  select * into invite
  from player_invite i
  where upper(trim(i.code)) = upper(trim(redeem_player_invite.code))
    and i.claimed_at is null
    and i.revoked_at is null
    and i.expires_at > now();

  if invite.id is null then
    raise exception 'That code does not open anything.';
  end if;

  -- Somebody else may have been bound to this row in the meantime.
  perform 1 from player p where p.id = invite.player_id and p.claimed_by_user_id is not null;
  if found then
    raise exception 'That code does not open anything.';
  end if;

  -- One person holds at most one seat in a book. Claiming a second would make
  -- "my nights" ambiguous in the one place it must not be.
  select p.id into mine
  from player p
  where p.book_id = invite.book_id
    and p.claimed_by_user_id = claimant;

  if mine is not null then
    raise exception 'You already have a place in this book.';
  end if;

  update player
     set claimed_by_user_id = claimant
   where id = invite.player_id;

  update player_invite
     set claimed_at = now(), claimed_by = claimant
   where id = invite.id;

  return invite.player_id;
end;
$$;

comment on function redeem_player_invite(text) is
  'Attach the signed-in user to the member row a code names. One seat per person per book.';

/**
 * What a code says before it is spent.
 *
 * X2 greets somebody with "Ivo added you as Petr" and the group's name BEFORE
 * they commit to anything, which means reading two strings out of a book they
 * cannot otherwise see. Deliberately narrow: a name, a group, and nothing about
 * the money.
 */
create or replace function preview_player_invite(code text)
returns table (player_name text, group_name text)
language sql
stable
security definer
set search_path = public
as $$
  select p.display_name, b.group_name
  from player_invite i
  join player p on p.id = i.player_id
  join book b on b.id = i.book_id
  where upper(trim(i.code)) = upper(trim(preview_player_invite.code))
    and i.claimed_at is null
    and i.revoked_at is null
    and i.expires_at > now();
$$;

-- =============================================================================
-- What a claimed player can see
-- =============================================================================
-- Read, and only read. The host is still the only writer.

create or replace function is_book_member(target_book_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from player p
    where p.book_id = target_book_id
      and p.claimed_by_user_id = auth.uid()
  );
$$;

/** The book behind a session, for policies that only hold a session id. */
create or replace function session_book_id(target_session_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select s.book_id from session s where s.id = target_session_id;
$$;

create policy book_member_read on book
  for select to authenticated
  using (is_book_member(id));

create policy player_member_read on player
  for select to authenticated
  using (is_book_member(book_id));

create policy session_member_read on session
  for select to authenticated
  using (is_book_member(book_id));

create policy session_seat_member_read on session_seat
  for select to authenticated
  using (is_book_member(session_book_id(session_id)));

create policy ledger_entry_member_read on ledger_entry
  for select to authenticated
  using (is_book_member(session_book_id(session_id)));

create policy money_rule_member_read on money_rule
  for select to authenticated
  using (is_book_member(book_id));

create policy final_count_member_read on final_count
  for select to authenticated
  using (is_book_member(session_book_id(session_id)));

create policy settlement_member_read on settlement
  for select to authenticated
  using (is_book_member(session_book_id(session_id)));

-- --- The invites themselves --------------------------------------------------
-- The host sees who has been invited and whether they came. A player never
-- reads this table: everything they need arrives through the two functions
-- above, which is what keeps a code from being discoverable by anyone holding
-- an account.

alter table player_invite enable row level security;

create policy player_invite_host_read on player_invite
  for select to authenticated
  using (is_book_host(book_id));

grant select on player_invite to authenticated;

-- ===== 0008_verification.sql =============================================

-- =============================================================================
-- Did the night's arithmetic actually hold?
-- =============================================================================
-- Every settled night arrives with a verdict from `verifyNight()` — a set of
-- identities re-derived from the raw ledger, independently of the engine that
-- produced the figures. See `packages/core/src/verify.ts`.
--
-- WHY IT IS STORED RATHER THAN JUST CHECKED. A check that runs, passes and is
-- forgotten cannot answer the only question worth asking: what percentage of
-- real nights was wrong. And a check that runs and FAILS on somebody's phone at
-- 1am, with no record, is a bug report nobody will ever be able to file.
--
-- IT IS THE PHONE'S CLAIM, NOT A PROOF. The device that computed the settlement
-- also computed this verdict, so a phone that is wrong about the money may be
-- wrong about the check. That is why `npm run audit` re-verifies every stored
-- night from the snapshots, on a machine that was nowhere near the table. This
-- column is what lets the audit compare the two — and a night the phone passed
-- and the audit failed is the most interesting row in the whole system.
-- =============================================================================

alter table settlement
  add column if not exists verification jsonb;

comment on column settlement.verification is
  'The verdict verifyNight() reached on the device at close: {ok, checked, algorithmVersion, codes, detail, at}. Null for nights closed before verification existed.';

-- Finding the broken ones has to stay cheap as the table grows, and the query
-- that matters is always the same one: show me the failures.
create index if not exists settlement_verification_failed_idx
  on settlement ((verification ->> 'ok'))
  where verification is not null;

-- ===== 0009_invite_privacy.sql =============================================

-- =============================================================================
-- The dead invite is one string for four causes
-- =============================================================================
-- Rev 15, S80. X2c renders identically whether a code is unknown, already
-- spent, revoked or expired: same title, same sentence, same single control.
-- The design is explicit that this is a SECURITY PROPERTY AND NOT A COPY
-- PREFERENCE, and it names three build requirements that live down here rather
-- than on the screen:
--
--   1. ONE ERROR SHAPE ON THE WIRE. No cause code the client can read, and no
--      field that differs in length or presence between the four.
--   2. CONSTANT RESPONSE TIME. Pad all four to the slowest path, or the timing
--      is the tell — a revoked code that resolves a member row is otherwise
--      measurably slower than an unknown one that does not.
--   3. NO CAUSE IN ANY CLIENT-REACHABLE LOG. The distinction is kept
--      server-side; nothing returned to the device carries it.
--
-- Why this is worth the trouble: a ten-character code is a bearer credential
-- for somebody's history, and the alphabet is small enough to enumerate given
-- an oracle. "Unknown" versus "expired" IS that oracle — it partitions the
-- guess space, and a guesser who can tell the two apart has been told which
-- half of their list to keep. Timing is the same oracle with the answer
-- arriving a few milliseconds later.
--
-- § 3 of `14-invite-and-watcher.md` recommends governing the share link by the
-- same rule ("a live-feed URL is as enumerable as an invite code"), so
-- redeem_share_token is brought under it here too.
--
-- Nothing about who may do what changes in this file. The policies, the
-- one-live-code index and the one-seat-per-person rule are all as 0007 left
-- them; this is about what a refusal is allowed to say.
-- =============================================================================

-- --- The padding -------------------------------------------------------------
-- Hold a refusal open until a fixed floor has passed since the caller arrived.
--
-- The floor has to sit above the SLOWEST refusal, not the average one, or the
-- padding just moves the tell rather than removing it. The slow path is a
-- revoked or spent code: it matches a row, joins player, and then decides
-- against it, where an unknown code stops at the first index probe. 150ms is
-- comfortably above both on a free-tier instance and is imperceptible to
-- somebody who has just typed ten characters.
--
-- pg_sleep holds the backend, so this costs a connection for the duration. At
-- the scale this app runs at — a handful of claims per group, ever — that is
-- the right trade against an enumeration oracle. If invites are ever issued in
-- volume, this is the line to revisit.

create or replace function invite_refusal_floor()
returns int
language sql
immutable
as $$ select 150 $$;

comment on function invite_refusal_floor() is
  'Milliseconds every invite refusal is padded to, so the four dead causes cannot be told apart by timing. S80.';

create or replace function pad_refusal(started timestamptz)
returns void
language plpgsql
volatile
as $$
declare
  elapsed_ms numeric := extract(epoch from (clock_timestamp() - started)) * 1000;
  floor_ms   int     := invite_refusal_floor();
begin
  if elapsed_ms < floor_ms then
    perform pg_sleep((floor_ms - elapsed_ms) / 1000.0);
  end if;
end;
$$;

comment on function pad_refusal(timestamptz) is
  'Sleep until invite_refusal_floor() ms have passed since `started`. Called on every refusing path before it raises.';

-- --- Where the cause goes instead --------------------------------------------
-- Requirement 3 says the distinction survives server-side. RAISE LOG is what
-- carries it: it is written to the Postgres log, which the project owner reads
-- in the dashboard, and it is NOT sent to the client — LOG sits below NOTICE in
-- the client_min_messages ordering, and a PostgREST caller cannot raise their
-- own client_min_messages to fish it out.
--
-- A table would be the obvious alternative and is the wrong one: every refusing
-- path raises, an exception rolls its transaction back, and the audit row would
-- roll back with it. A log line survives the rollback, which is exactly the
-- property wanted here.

-- =============================================================================
-- Redeeming an invite
-- =============================================================================
-- The four dead causes now raise ONE message, and the message says nothing a
-- guesser would be paid for: not the group, not the host, not the inviter, and
-- not which of the four it was.
--
-- Two conditions stay distinguishable ON PURPOSE, and neither is a code oracle:
--
--   * NOT SIGNED IN is decided before the code is looked at at all. It is a
--     fact about the caller, tells them nothing about any code, and a caller
--     who cannot tell "I have no session" from "your code is dead" cannot be
--     helped by the screen.
--   * ALREADY HAVE A SEAT IN THIS BOOK only fires when the code resolves to a
--     book the caller is ALREADY A MEMBER OF — which they can already read.
--     Learning the code is real tells them nothing they did not have, and the
--     honest message is the difference between a person re-tapping an old link
--     and a person believing their seat has been taken.

create or replace function redeem_player_invite(code text)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  claimant  uuid := auth.uid();
  started   timestamptz := clock_timestamp();
  invite    player_invite;
  found_any player_invite;
  mine      uuid;
  cause     text;
begin
  if claimant is null then
    raise exception 'Sign in first — a claim has to belong to somebody.';
  end if;

  -- The live one. Every clause that can fail is here, so a code that misses on
  -- ANY of them lands on the same branch below.
  select * into invite
  from player_invite i
  where upper(trim(i.code)) = upper(trim(redeem_player_invite.code))
    and i.claimed_at is null
    and i.revoked_at is null
    and i.expires_at > now();

  if invite.id is null then
    -- Work out WHICH of the four it was, for the server log only. Doing this
    -- lookup on every refusal is also what makes the refusals cost the same:
    -- unknown and revoked now run the same queries in the same order, and the
    -- padding below covers what is left.
    select * into found_any
    from player_invite i
    where upper(trim(i.code)) = upper(trim(redeem_player_invite.code));

    cause := case
      when found_any.id is null            then 'unknown'
      when found_any.claimed_at is not null then 'already spent'
      when found_any.revoked_at is not null then 'revoked'
      else                                       'expired'
    end;

    raise log 'redeem_player_invite refused (%): user=%', cause, claimant;
    perform pad_refusal(started);
    raise exception 'This invite cannot be used.';
  end if;

  -- Somebody else may have been bound to this row in the meantime. Same
  -- message, same padding: from outside it is indistinguishable from a spent
  -- code, which is very nearly what it is.
  perform 1 from player p where p.id = invite.player_id and p.claimed_by_user_id is not null;
  if found then
    raise log 'redeem_player_invite refused (seat taken): user=%', claimant;
    perform pad_refusal(started);
    raise exception 'This invite cannot be used.';
  end if;

  -- One person holds at most one seat in a book. Claiming a second would make
  -- "my nights" ambiguous in the one place it must not be.
  select p.id into mine
  from player p
  where p.book_id = invite.book_id
    and p.claimed_by_user_id = claimant;

  if mine is not null then
    raise exception 'You already have a place in this book.';
  end if;

  update player
     set claimed_by_user_id = claimant
   where id = invite.player_id;

  update player_invite
     set claimed_at = now(), claimed_by = claimant
   where id = invite.id;

  return invite.player_id;
end;
$$;

comment on function redeem_player_invite(text) is
  'Attach the signed-in user to the member row a code names. One seat per person per book. Refuses in constant time with one message for every dead cause — S80.';

-- =============================================================================
-- Previewing an invite
-- =============================================================================
-- X2a calls this before anything is spent, which makes it the cheaper half of
-- the same oracle: it is reachable by anyone, it takes a code, and it already
-- answers "nothing" for all four dead causes. What it did not do was take the
-- same time to say so.
--
-- Zero rows stays the answer — the shape was already right. The function only
-- becomes plpgsql so it can hold that answer open.

create or replace function preview_player_invite(code text)
returns table (player_name text, group_name text)
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  started timestamptz := clock_timestamp();
  hit     boolean := false;
begin
  for player_name, group_name in
    select p.display_name, b.group_name
    from player_invite i
    join player p on p.id = i.player_id
    join book b on b.id = i.book_id
    where upper(trim(i.code)) = upper(trim(preview_player_invite.code))
      and i.claimed_at is null
      and i.revoked_at is null
      and i.expires_at > now()
  loop
    hit := true;
    return next;
  end loop;

  -- Only a MISS is padded. A hit is distinguishable by its content anyway —
  -- it returns a name — so slowing it down would buy nothing and would put
  -- 150ms in front of the one path a real person is waiting on.
  if not hit then
    perform pad_refusal(started);
  end if;
end;
$$;

comment on function preview_player_invite(text) is
  'A name and a group, for a live code only. Zero rows for unknown, spent, revoked and expired alike, in constant time — S80.';

-- =============================================================================
-- Redeeming a share link
-- =============================================================================
-- § 3: "X1b is the same line in the share-link voice. Recommendation: govern it
-- by the same rule. A live-feed URL is as enumerable as an invite code."
--
-- 0005 already gave "no such token" and "book is closed" one message for the
-- same reason. What it did not give them was one duration.

create or replace function redeem_share_token(token text)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  watcher uuid := auth.uid();
  started timestamptz := clock_timestamp();
  target  uuid;
  cause   text;
begin
  if watcher is null then
    raise exception 'Sign in first — even a watcher needs a device identity to hold the grant.';
  end if;

  select s.id into target
  from session s
  join book b on b.id = s.book_id
  where s.share_token = redeem_share_token.token
    and b.status = 'open';

  if target is null then
    select case when exists (select 1 from session s where s.share_token = redeem_share_token.token)
                then 'book closed' else 'unknown token' end
      into cause;

    raise log 'redeem_share_token refused (%): user=%', cause, watcher;
    perform pad_refusal(started);
    raise exception 'This link is not live.';
  end if;

  insert into share_grant (user_id, session_id)
  values (watcher, target)
  on conflict (user_id, session_id) do update set granted_at = now(), revoked_at = null;

  return target;
end;
$$;

comment on function redeem_share_token(text) is
  'Grant this device read access to one night. One message and one duration for every refusal — S80.';

-- ===== 0010_night_header.sql =============================================

-- =============================================================================
-- What a watcher is allowed to know ABOUT the night, as opposed to in it
-- =============================================================================
-- X1a's meta line reads "kept by Marek · 3h 17m", X1c's reads "kept by Marek ·
-- 4h 36m · 6 players", and both screens end in the band "Read-only. Only Marek
-- can write to the ledger." Three places on two screens, all naming the host.
--
-- Nothing on the server could answer that. 0001 gives a watcher row-level reads
-- of session, player, ledger_entry and the rest, and deliberately no read of
-- `book` at all — `docs/auth-test-period.md` lists that as a known limit and
-- says "adding one is a two-line policy if it turns out to matter". Rev 15 is
-- it turning out to matter, but a policy on `book` is the wrong shape for what
-- is actually needed: the host's NAME is not in `book`, it is in the host's own
-- player row, and opening the table would hand over host_user_id, the currency
-- and the open/closed state to answer a question about a string.
--
-- So: one function, returning exactly the four values the two meta lines and
-- the band need, for one night, to somebody who can already read that night.
--
-- WHO MAY CALL IT is asked in the same terms the policies use, so this cannot
-- drift away from them: a watcher holding a live grant, a claimed member of the
-- book, or the host. Anybody else gets nothing back — not an error, which would
-- itself say the night exists.
-- =============================================================================

create or replace function night_header(target_session_id uuid)
returns table (
  group_name  text,
  host_name   text,
  player_count int,
  started_at  timestamptz,
  ended_at    timestamptz,
  status      text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    b.group_name,
    -- The host as a person at their own table. A host who never plays has no
    -- player row and no name to give; the screens fall back rather than
    -- inventing one, because "kept by" with nothing after it is a bug a reader
    -- can see and a made-up name is one they cannot.
    (select p.display_name
       from player p
      where p.book_id = b.id
        and p.claimed_by_user_id = b.host_user_id
      limit 1),
    (select count(*)::int from session_seat ss where ss.session_id = s.id),
    s.started_at,
    s.ended_at,
    s.status::text
  from session s
  join book b on b.id = s.book_id
  where s.id = target_session_id
    and (
      -- A watcher, holding the grant 0005 mints and 0001's policies read.
      s.id = watcher_session_id()
      -- A claimed member of this book.
      or is_book_member(s.book_id)
      -- The host themselves — the same screens serve them when they open a
      -- night they kept.
      or is_book_host(s.book_id)
    );
$$;

comment on function night_header(uuid) is
  'The group, the host''s name, the seat count and the times for ONE night, to somebody already entitled to read it. Feeds X1a and X1c''s meta lines and the read-only band. Zero rows for anybody else.';

-- Callable by signed-in users; the function decides for itself who gets an
-- answer. Anonymous watchers are `authenticated` too — an anonymous Supabase
-- user is a real user with a real JWT, which is the whole point of 0005.
grant execute on function night_header(uuid) to authenticated;

-- ===== 0011_preview_host.sql =============================================

-- =============================================================================
-- The preview names the host
-- =============================================================================
-- X2b's first line is "{host} added you as {name}" — the sentence that makes
-- the screen work, because it says who is vouching for the code before the
-- reader spends it. `preview_player_invite` returned a name and a group and
-- could not answer it.
--
-- The narrowness of the preview is deliberate and stays: 0007 calls it "a name,
-- a group, and nothing about the money", and that is the right line. A host's
-- display name sits on the same side of it as the group's — both are facts
-- about whose table this is, neither is a figure, and a holder of a live code
-- was given it by that person. What stays out is everything the reader has not
-- yet been granted: the ledger, the nights, the roster, the amounts.
--
-- The night count X2b also draws is NOT added here, and that is a decision
-- rather than an omission — see the note in `app/claim.tsx`.
--
-- The return type changes, so this is a DROP and CREATE. The constant-time
-- behaviour 0009 gave it is preserved verbatim; the only difference is one more
-- column on the way out and one more join on the way in, and the join sits
-- INSIDE the padded path so it cannot become a timing difference of its own.
-- =============================================================================

drop function if exists preview_player_invite(text);

create function preview_player_invite(code text)
returns table (player_name text, group_name text, host_name text)
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  started timestamptz := clock_timestamp();
  hit     boolean := false;
begin
  for player_name, group_name, host_name in
    select p.display_name,
           b.group_name,
           (select h.display_name
              from player h
             where h.book_id = b.id
               and h.claimed_by_user_id = b.host_user_id
             limit 1)
    from player_invite i
    join player p on p.id = i.player_id
    join book b on b.id = i.book_id
    where upper(trim(i.code)) = upper(trim(preview_player_invite.code))
      and i.claimed_at is null
      and i.revoked_at is null
      and i.expires_at > now()
  loop
    hit := true;
    return next;
  end loop;

  if not hit then
    perform pad_refusal(started);
  end if;
end;
$$;

comment on function preview_player_invite(text) is
  'A name, a group and the host, for a live code only. Zero rows for unknown, spent, revoked and expired alike, in constant time — S80.';

-- ===== 0012_invite_lifetime_and_reset.sql =============================================

-- =============================================================================
-- S84, answered: how long a per-player code lives, and what Reset does to one
-- =============================================================================
-- Rev 15 § 6 raised two questions the drawing could not answer. Both are now
-- decided by the group, and both live here rather than in the app, because both
-- are rules about a credential and the app is not what enforces those.
--
-- 1. A PER-PLAYER CODE EXPIRES AFTER ONE MONTH.
--
--    The seven days on C3a belong to the GROUP link, which is a different
--    mechanism — it creates a member row on join, and it is handed to a room.
--    A per-player code is handed to one person who already has a seat, and the
--    realistic gap between "the host makes it at the table" and "that person
--    gets round to opening it" is weeks, not days. Seven days turned an invite
--    into a chore with a deadline; a month is long enough that it expires
--    because it was forgotten rather than because somebody was busy.
--
--    A month is still a bound, and it is the bound that matters: an
--    unclaimed code is a bearer credential for somebody's history sitting in a
--    group chat, and it should not sit there for ever.
--
-- 2. RESET WORKS ON A CLAIMED SEAT, AND IT DOES NOT DESTROY ANYTHING.
--
--    Before this, Reset only ever retired codes nobody had spent, so a seat
--    that had been claimed had no way back — a player with a new phone, or one
--    who claimed the wrong seat, was stuck, and the host had no control that
--    did anything.
--
--    Now Reset does two things, and the difference between them is exactly the
--    difference between a code and a claim:
--
--      · An UNSPENT code is revoked. The new one is the only live code, which
--        is what "reset" has always meant here and what the one-live-code index
--        has always enforced.
--
--      · A SPENT code is left exactly as it is. It stays in `player_invite`
--        with its claimed_at and its claimed_by, because that row is the record
--        of who was invited and when, and this app does not rewrite history to
--        tidy it up. What is released is the BINDING — `claimed_by_user_id` on
--        the player row — so the seat is free for the new code to attach to.
--
--    WHAT THIS COSTS, stated plainly because a host is about to be asked to
--    confirm it: the person who had the seat stops being able to read the book
--    on their phone until they redeem the new code. WHAT IT DOES NOT COST:
--    anything in the ledger. The member row keeps every night, every buy-in and
--    every settlement — those belong to the seat, never to the account behind
--    it, which is the whole reason a player is a name first and an account
--    later. Nothing here is destructive; it is a re-introduction.
-- =============================================================================

-- --- 1. One month ------------------------------------------------------------
-- The default is what create_player_invite uses; it names no expiry of its own.

alter table player_invite
  alter column expires_at set default now() + interval '1 month';

comment on column player_invite.expires_at is
  'One month for a per-player code (S84). The seven days on C3a belong to the group link, which is a different mechanism.';

-- Codes already outstanding under the old seven days are extended to the new
-- rule rather than left on the old one. They were issued under a policy the
-- group has since changed its mind about, and expiring somebody's invite by an
-- accident of timing is the outcome nobody would choose.
update player_invite
   set expires_at = created_at + interval '1 month'
 where claimed_at is null
   and revoked_at is null;

-- --- 2. Reset ----------------------------------------------------------------

create or replace function revoke_player_invite(target_player_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  target_book uuid;
begin
  select p.book_id into target_book from player p where p.id = target_player_id;
  if target_book is null or not is_book_host(target_book) then
    raise exception 'That invite is not yours to revoke.';
  end if;

  -- An unspent code dies, so only the next one is live. A spent one is left
  -- alone: it is the record of a claim that really happened.
  update player_invite
     set revoked_at = now()
   where player_id = target_player_id
     and claimed_at is null
     and revoked_at is null;

  -- And the seat is released, so a new code has something to attach to. The
  -- ledger is untouched — every night on this member row stays on it.
  update player
     set claimed_by_user_id = null
   where id = target_player_id
     and claimed_by_user_id is not null;
end;
$$;

comment on function revoke_player_invite(uuid) is
  'Retire any unspent code for a seat and release the seat itself, so a new code can be issued. Spent invites and the whole ledger are left untouched — S84.';

-- ===== 0013_night_rounding.sql =============================================

-- =============================================================================
-- The night carries the rounding rule it was settled under
-- =============================================================================
-- `0003_split_rules.sql` put `rounding_mode` on BOOK: how coarsely a group
-- settles. That is the group's standing answer, and it is the right home for
-- it — but it is the wrong thing to settle a night with.
--
-- A night COPIES what it opens with. If a group moves to hundreds in November,
-- re-deriving last March's night against the book would apply November's rule
-- to March's money and "find" a discrepancy that is really just the passage of
-- time. That is exactly the argument `rules_snapshot` on SETTLEMENT already
-- makes for the rules themselves, and rounding is not a display setting: it
-- changes what people actually pay, so it belongs in the same snapshot.
--
-- Hence a column on SESSION. Null means whole dollars, which is what every
-- night recorded before this ran at, so nothing already stored moves.
--
-- WHAT IS NOT HERE, deliberately:
--
--   A hand-typed share (`MoneyRule.manualCharges`) has no column, because
--   `money_rule` belongs to the BOOK and a hand-typed share belongs to one
--   night. It reaches the server inside `settlement.rules_snapshot`, which is
--   jsonb and already carries the night's own copy of every rule — the same
--   route an exemption takes.

alter table session
  add column rounding_mode rounding_mode;

comment on column session.rounding_mode is
  'How coarsely THIS night settles, copied off the book when it opened. Null means whole dollars. It reaches the deductions only: a gross result is chips counted off a table and rounding one would be inventing money. Settling a night with the book''s current value instead of this would restate nights the group has already been paid out on.';


-- --- The watcher has to settle the night the same way -------------------------
-- X1 is "N1/N2 with canWrite: false" — the same data, a different projection —
-- and the watcher's copy of the settlement is computed on their own device from
-- what they can read. If they cannot read the rounding rule they settle in
-- whole dollars while the host settles in hundreds, and two people looking at
-- the same night see two different sets of figures with nothing on either
-- screen to explain it. That is the exact failure this app exists to prevent.
--
-- A watcher cannot read `session` — that is why `night_header` is SECURITY
-- DEFINER in the first place (`0010_night_header.sql`) — so the value goes out
-- through the same function, to the same three readers, and to nobody else.
--
-- The return type changes, so the function is dropped and rebuilt rather than
-- replaced: Postgres will not `create or replace` a function whose OUT columns
-- have moved. The body, the authorization and the grant are otherwise verbatim
-- from 0010.

drop function if exists night_header(uuid);

create function night_header(target_session_id uuid)
returns table (
  group_name    text,
  host_name     text,
  player_count  int,
  started_at    timestamptz,
  ended_at      timestamptz,
  status        text,
  rounding_mode text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    b.group_name,
    (select p.display_name
       from player p
      where p.book_id = b.id
        and p.claimed_by_user_id = b.host_user_id
      limit 1),
    (select count(*)::int from session_seat ss where ss.session_id = s.id),
    s.started_at,
    s.ended_at,
    s.status::text,
    s.rounding_mode::text
  from session s
  join book b on b.id = s.book_id
  where s.id = target_session_id
    and (
      -- A watcher, holding the grant 0005 mints and 0001's policies read.
      s.id = watcher_session_id()
      -- A claimed member of this book.
      or is_book_member(s.book_id)
      -- The host themselves — the same screens serve them when they open a
      -- night they kept.
      or is_book_host(s.book_id)
    );
$$;

comment on function night_header(uuid) is
  'The group, the host''s name, the seat count, the times and the rounding rule for ONE night, to somebody already entitled to read it. Feeds X1a and X1c''s meta lines and the read-only band, and lets a watcher settle the night to the same figures the host does. Zero rows for anybody else.';

grant execute on function night_header(uuid) to authenticated;

-- ===== 0014_the_whole_book.sql =============================================

-- =============================================================================
-- The rest of what the phone knows
-- =============================================================================
-- `docs/storage-and-sync.md` says the server is the record and the phone is a
-- write-ahead log. That was true of the money and of nothing else. Six things
-- the app collects had no column anywhere on the server to land in, so they
-- lived on one device and were lost with it:
--
--   1. WHAT THE GROUP IS SET UP AS. `book` carries a name, a currency GLYPH and
--      a rounding mode. The phone's club carries an ISO code, a default buy-in
--      and the blinds — the three settings GR7 actually writes — and none of
--      them had anywhere to go. A host who reinstalls gets their nights back
--      (0007 saw to that) and their group's settings back at the app defaults,
--      which is worse than an empty screen: it looks right and is not.
--
--   2. WHICH TABLE IS WHICH. A club can run two nights at once and `night`
--      grew `table_name` for exactly that, so the two cards on Home can be told
--      apart. The server had one name for the group and none for the table, so
--      a pulled night comes back called "Tonight" — including the one that is
--      not.
--
--   3. WHO IS ON THE ROSTER, AND ON WHAT TERMS. Removing somebody keeps every
--      night they played and stops them being offered a seat; `pays_kitty` is
--      the same kind of standing answer about one person. Both were flags on
--      `club_member` and nowhere else, so the second phone to read the book
--      seats people the admin took off it a month ago.
--
--   4. WHO HAS ACTUALLY PAID. E7 is a screen in this app: the host taps a name
--      when the cash arrives, over the week after the night. It has always been
--      stored — `night_payment` — and it has never left the phone. See the note
--      on the table below for why storing it does not contradict principle 4.
--
-- Nothing here changes a figure. Every column is nullable or defaulted, so
-- every row already on a project stays exactly as it is, and a phone that never
-- sends any of it is a phone that behaves as it does today.

-- --- 1. The group's own settings ---------------------------------------------
-- `currency_symbol` is a GLYPH ('$', 'CHF', 'zł') and stays what it is: the
-- watcher's page renders with it and nothing on the phone writes it. The club
-- stores an ISO 4217 CODE, which is a different fact — 'USD' and '$' are not
-- interchangeable, and four countries' dollars share the glyph. So the code
-- gets its own column rather than being crammed into the symbol's.

alter table book
  add column currency_code text,
  add column default_buyin bigint,
  add column stakes        text;

alter table book
  add constraint book_currency_code_is_iso
    check (currency_code is null or currency_code ~ '^[A-Z]{3}$');

alter table book
  add constraint book_default_buyin_positive
    check (default_buyin is null or default_buyin > 0);

comment on column book.currency_code is
  'ISO 4217, three upper-case letters. What the group KEEPS ITS BOOK IN, which is the fact the phone stores; currency_symbol is the glyph drawn in front of a figure. Null on every book written before the phone had anywhere to send it.';
comment on column book.default_buyin is
  'What a new night is offered, in whole currency units. The GROUP''s standing answer — a night copies it at birth and settles with its own copy, so changing this never touches a game already played.';
comment on column book.stakes is
  'The blinds and the straddle, as the phone''s Stakes value serialised. Text rather than three columns because it is one setting: a row holding a small blind and no big one is not a state the app has words for.';

-- --- 2. Which table this is --------------------------------------------------
-- Null reads as "Tonight", which is what every night recorded before tables had
-- names was called and still is.

alter table session
  add column table_name text;

comment on column session.table_name is
  'What this table is called, when a group runs two at once. The group''s name is not enough to tell them apart and it is the only thing that does. Null reads as "Tonight".';

-- --- 3. The roster's standing answers ----------------------------------------
-- REMOVING IS NOT DELETING, and the column shape says so: a removed player
-- keeps their id, their name and every entry that points at them. All the flag
-- does is stop them being offered a seat. That is why it is a timestamp and not
-- a delete — `docs/storage-and-sync.md` is explicit that the book keeps the row
-- every night still points at.

alter table player
  add column pays_kitty boolean not null default true,
  add column removed_at timestamptz;

comment on column player.pays_kitty is
  'Whether this person is charged the group''s kitty rule. A standing answer about one player, set on the member screen. True is the answer for almost everybody, which is why it is the default.';
comment on column player.removed_at is
  'When the admin took this person off the roster, or null. They keep every night they played and every entry that names them; this only stops them being offered a seat. Never a delete: the ledger still points here.';

-- --- 4. Who has handed over the money ----------------------------------------
-- WHY THIS DOES NOT CONTRADICT PRINCIPLE 4.
--
-- "The settlement is guidance, not a workflow" is a statement about the
-- FIGURES: a night is final the moment it is counted, deducted and settled, and
-- nothing about payment can move a single number afterwards. That still holds,
-- and this table cannot break it — it is not read by `settle()`, it is not in
-- any snapshot, and a night with every row here and a night with none of them
-- settle identically.
--
-- What was actually being argued in that principle is that the app does not
-- CHASE anybody. It does not. But the host taps these ticks on E7 today, they
-- are the answer to "who still owes me", and they were being kept in one
-- device's SQLite where a reinstall took them. Recording a fact the app already
-- collects is not a workflow; losing it is just a bug with a principle in front
-- of it.
--
-- Keyed on the pair, exactly as the phone is, and safe for the same reason: the
-- settlement gives any debtor and creditor at most one transfer between them,
-- because paying somebody either finishes the debtor or empties the creditor.
--
-- A tick GOES BOTH WAYS — B21 — so un-ticking deletes the row. That is why this
-- table takes a DELETE policy where the ledger never does: it carries one fact,
-- the time of a tap, and it is the tap that was wrong.

create table transfer_payment (
  session_id      uuid not null references session (id) on delete cascade,
  from_player_id  uuid not null references player (id) on delete restrict,
  to_player_id    uuid not null references player (id) on delete restrict,
  paid_at         timestamptz not null,
  created_at      timestamptz not null default now(),

  primary key (session_id, from_player_id, to_player_id),

  constraint transfer_payment_not_to_self
    check (from_player_id <> to_player_id)
);

create index transfer_payment_session_idx on transfer_payment (session_id);

comment on table transfer_payment is
  'Who has actually handed over the money, per settled transfer. Changes no figure and is read by nothing in packages/core: a night settles the same with every row here and with none. It is the E7 ticks, kept somewhere other than one phone.';

alter table transfer_payment enable row level security;

create policy transfer_payment_host_all on transfer_payment
  for all to authenticated
  using (exists (select 1 from session s where s.id = session_id and is_book_host(s.book_id)))
  with check (exists (select 1 from session s where s.id = session_id and is_book_host(s.book_id)));

create policy transfer_payment_member_read on transfer_payment
  for select to authenticated
  using (is_book_member(session_book_id(session_id)));

create policy transfer_payment_watcher_read on transfer_payment
  for select to authenticated, anon
  using (session_id = watcher_session_id());

grant select, insert, update, delete on transfer_payment to authenticated;
grant select                        on transfer_payment to anon;

-- ===== 0015_fees.sql =============================================

-- =============================================================================
-- Fees that are not a share of a win
-- =============================================================================
-- A private game charges for more than the pot. The two rules this schema could
-- express — a percentage of each win and a fixed sum for the table — cannot say
-- the two things hosts actually charge most often:
--
--   BY THE HOUR   "five an hour each" (a rake on time), "twenty an hour for
--                 the room" (the rent, the dealer's shift, the hire of a set).
--   PER HEAD      "ten off everybody for the cards", "five out of every
--                 buy-in" — a stated amount per person, not a pot divided
--                 between them.
--
-- So `rule_amount_kind` gains four values, and they fall into two families that
-- decide everything else about a rule (`packages/core/src/fees.ts`):
--
--   PER PERSON — percent, per_player, per_player_time, per_buyin. `amount` is
--                what ONE person pays, or the rate they pay at. There is no
--                total to divide, so `split` is not read and a split by hand is
--                refused.
--   ROOM TOTAL — fixed, per_time. `amount` (times the periods the table ran) is
--                what the TABLE pays, and `split` decides who carries how much.
--
-- `percent` and `fixed` are unchanged in name and in meaning. Every rule ever
-- stored is one of them and none of them moves.

-- --- The kinds ---------------------------------------------------------------
-- Rebuilt rather than extended with `alter type ... add value`, which cannot
-- run in the same transaction as the constraints below that read it. This is
-- the shape `0003_split_rules.sql` used on `rule_split`, for the same reason.

-- Both existing checks read `amount_kind`, so they are bound to the old type
-- and have to stand aside while the column is retyped. They go back exactly as
-- they were: a percentage is still 1–100 and still charged to winners only.
alter table money_rule drop constraint money_rule_percent_in_range;
alter table money_rule drop constraint money_rule_percent_charges_winners;

alter type rule_amount_kind rename to rule_amount_kind_old;

create type rule_amount_kind as enum (
  'percent',
  'fixed',
  'per_player',
  'per_player_time',
  'per_buyin',
  'per_time'
);

alter table money_rule
  alter column amount_kind type rule_amount_kind
    using amount_kind::text::rule_amount_kind;

drop type rule_amount_kind_old;

alter table money_rule
  add constraint money_rule_percent_in_range
    check (amount_kind <> 'percent' or amount between 1 and 100),
  add constraint money_rule_percent_charges_winners
    check (amount_kind <> 'percent' or charge = 'winners_only');

-- --- What a part period costs ------------------------------------------------
-- Every one of these is in use at some table, and a group that has argued about
-- a time charge has argued about exactly this. None of them is a default the
-- app may pick silently, so a rule charged by time states it.

create type rule_period_rounding as enum ('up', 'nearest', 'down', 'prorate');

alter table money_rule
  -- Minutes in one chargeable period: 60 an hour, 30 a half hour.
  add column period_minutes  int,
  add column period_rounding rule_period_rounding,
  -- Never take more than this off one person. The half of a rake that is always
  -- stated second: "five percent" is never agreed on its own, it is agreed as
  -- "five percent, fifty at most".
  add column max_per_player  bigint check (max_per_player > 0);

comment on column money_rule.period_minutes is
  'Minutes in one chargeable period — 60 an hour, 30 a half hour. Set only on per_player_time and per_time.';
comment on column money_rule.period_rounding is
  'How a part period is charged: up (every period begun, what "time" means in a card room), nearest, down (whole periods only), prorate (the exact fraction, landed on the group''s step).';
comment on column money_rule.max_per_player is
  'Never take more than this off one person. Per-person kinds only — a total for the table has no per-person figure to clamp. The engine applies it to what the RULE works out, never to a share the host typed by hand.';

-- --- The pairs that must hold ------------------------------------------------
-- A time rule with no period would charge nothing and say nothing, which is the
-- one way money goes missing without anybody seeing it happen. A period on a
-- rule that is not charged by time is a setting that does not apply to it,
-- which is how a rule comes to mean two things at once.

alter table money_rule
  add constraint money_rule_period_matches_kind check (
    (amount_kind in ('per_player_time', 'per_time')
       and period_minutes is not null and period_minutes > 0
       and period_rounding is not null)
    or
    (amount_kind not in ('per_player_time', 'per_time')
       and period_minutes is null and period_rounding is null)
  );

-- A ceiling on a total for the table could mean either half of it — the share
-- or the sum — so it is refused rather than guessed at.
alter table money_rule
  add constraint money_rule_cap_is_per_person check (
    max_per_player is null
    or amount_kind in ('percent', 'per_player', 'per_player_time', 'per_buyin')
  );

-- A stated amount per head and an amount typed against a name are two answers
-- to one question. `manual_charges` — which rides on the night's own snapshot,
-- not here — is still the way to overrule one person.
alter table money_rule
  add constraint money_rule_per_person_is_not_split_by_hand check (
    split <> 'custom'
    or amount_kind not in ('per_player', 'per_player_time', 'per_buyin')
  );

comment on type rule_amount_kind is
  'What a rule''s amount means. Per person: percent, per_player, per_player_time, per_buyin — the amount is what ONE person pays and split is not read. For the table: fixed, per_time — the amount is the total and split divides it.';

-- --- The watcher settles the same night --------------------------------------
-- A watcher computes the settlement on their own device from what they can
-- read. A rule whose amount they can read but whose period they cannot would
-- settle an hourly rake as though it charged once, and two people looking at
-- the same night would see two different sets of figures with nothing on
-- either screen to explain it — the exact failure this app exists to prevent.
--
-- Nothing to do: `money_rule_watcher_read` (0001) and `money_rule_member_read`
-- (0007) are row policies over the whole table, so the three columns added
-- above are readable by everyone who could already read the rule. This note is
-- here so that the next person adding a column checks, rather than assuming.

-- ===== 0016_pass_the_book.sql =============================================

-- =============================================================================
-- Pass the book — another phone records tonight
-- =============================================================================
-- Until now the night's writer was the book's host, full stop: every write
-- policy asked `is_book_host`, so the only phone that could record money was the
-- one signed in as the person who created the group. A host who wanted somebody
-- else to run the game had to have them open the night on their own phone at the
-- start of the evening — you could not pass the book across the table at
-- midnight. `docs/somebody-elses-phone.md` Step 3 said so in as many words.
--
-- THIS KEEPS ONE WRITER PER NIGHT. It moves which one. That is the whole design,
-- and it is why nothing about sync changes: `ledger_entry` is still unique on
-- (session_id, seq), there is still exactly one device numbering entries, and
-- the merge rule is still "there is nothing to merge". Two phones writing the
-- same night at once was considered and not built — see
-- `docs/storage-and-sync.md` § Passing the book.
--
-- The shape:
--
--   session.writer_user_id   null  → the book's host writes it (every night
--                                    ever recorded, unchanged)
--                            a uid → that account writes it, and the host
--                                    does not, until it comes back
--
--   night_handover           a ten-character code, minted by whoever holds the
--                            night, good for ten minutes and one use. Redeeming
--                            it moves the night to the redeemer. The host
--                            redeeming one is the night coming home, and sets
--                            the column back to null.
--
--   take_back_night()        the host's own way back, with no code — for the
--                            phone that went flat with the night on it. The
--                            host created the group; a night in it is never
--                            out of their reach.
--
-- The column only moves inside those functions. A trigger refuses every other
-- change to it, because the writer is also allowed to UPDATE the session row
-- (status, table name, rounding) and a policy cannot compare old to new.
-- =============================================================================

alter table session
  add column writer_user_id uuid references auth.users (id) on delete set null;

comment on column session.writer_user_id is
  'Who records this night, when it is not the book''s host. Null — every night recorded before 0016, and every night not passed — is the host. Moves only through redeem_night_handover and take_back_night.';

-- --- Who may write a night ----------------------------------------------------
-- The one question every write policy below asks. Anonymous callers never: an
-- anonymous account is a phone that opened a share link or claimed a seat, and
-- the ledger is not something it records. Same rule as `is_book_host` (0005).

create or replace function can_write_session(target_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not is_anonymous_caller() and exists (
    select 1
      from session s
      join book b on b.id = s.book_id
     where s.id = target_session_id
       and coalesce(s.writer_user_id, b.host_user_id) = auth.uid()
  );
$$;

comment on function can_write_session(uuid) is
  'True when the caller records this night: its writer, or the book''s host while it has none. Every session-scoped write policy asks this.';

-- A night being played brings a few book-level writes with it: a guest seated
-- for the first time is a new `player` row, and tonight's rules are the book's
-- `money_rule` rows (a night carries its own copy on the phone; on the server the
-- current rules ARE the open night's rules). So whoever holds an unsettled night
-- of a book may write those two tables for it — and only while the night is
-- live. Settled, they go back to the host alone.

create or replace function holds_live_night(target_book_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not is_anonymous_caller() and exists (
    select 1 from session s
     where s.book_id = target_book_id
       and s.writer_user_id = auth.uid()
       and s.status <> 'settled'
  );
$$;

comment on function holds_live_night(uuid) is
  'True when the caller has been passed an unsettled night of this book. Grants the roster and rule writes a night in progress needs, and nothing else at book level.';

-- --- The column moves only by handover ---------------------------------------

create or replace function session_writer_moves_only_by_handover()
returns trigger
language plpgsql
as $$
begin
  if coalesce(current_setting('poker.handover', true), '') = 'on' then
    return new;
  end if;

  if tg_op = 'INSERT' and new.writer_user_id is not null then
    raise exception 'A night opens with its host as the writer. It is passed with a code.';
  end if;

  if tg_op = 'UPDATE' and new.writer_user_id is distinct from old.writer_user_id then
    raise exception 'The writer of a night changes only by a handover code or the host taking it back.';
  end if;

  return new;
end;
$$;

create trigger session_writer_guard
  before insert or update of writer_user_id on session
  for each row execute function session_writer_moves_only_by_handover();

-- =============================================================================
-- night_handover — the code
-- =============================================================================

create table night_handover (
  id           uuid primary key default gen_random_uuid(),
  session_id   uuid not null references session (id) on delete cascade,
  code         text not null unique,
  created_by   uuid not null references auth.users (id) on delete cascade,
  created_at   timestamptz not null default now(),
  -- Ten minutes. A code is read across a table and typed straight in; one that
  -- is still live an hour later is one somebody forgot to use, and the phone
  -- that issued it has been recording ever since.
  expires_at   timestamptz not null default now() + interval '10 minutes',
  revoked_at   timestamptz,
  redeemed_at  timestamptz,
  redeemed_by  uuid references auth.users (id) on delete set null,

  constraint night_handover_redeemed_whole
    check ((redeemed_at is null) = (redeemed_by is null))
);

-- Is it redeemable right now? Asked by the functions below and nowhere else.
-- It needs `now()`, which is not immutable, so it cannot be the predicate of the
-- partial index — which is why issuing a code revokes the live one first.
create unique index night_handover_one_live
  on night_handover (session_id)
  where redeemed_at is null and revoked_at is null;

create index night_handover_redeemer_idx on night_handover (redeemed_by);

comment on table night_handover is
  'A code that moves a night to another account: one use, ten minutes, one live per night. Kept after use — who recorded which part of a night is exactly what somebody will ask afterwards.';

alter table night_handover enable row level security;

-- --- A member of the book, for reading ---------------------------------------
-- Whoever holds a night has to be able to read the book it is in — the roster,
-- the rules, the ledger they are about to continue. They need not have claimed a
-- seat: claiming is done anonymously, and recording is not (see above), so the
-- account a night is passed to is usually NOT the one that claimed.
--
-- Read access follows the grant for as long as the account has ever held a night
-- of the book. It is not withdrawn when the night is passed back: they recorded
-- part of it, and the same reasoning as a claimed player's applies — a night you
-- were part of is one you can read.

create or replace function is_book_member(target_book_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from player p
    where p.book_id = target_book_id
      and p.claimed_by_user_id = auth.uid()
  ) or exists (
    select 1 from night_handover h
      join session s on s.id = h.session_id
     where s.book_id = target_book_id
       and h.redeemed_by = auth.uid()
  );
$$;

-- Nobody reads the table. Everything goes through the functions, which say only
-- what the caller needs: whether their own code is still waiting.

-- --- Issue --------------------------------------------------------------------

create or replace function create_night_handover(target_session_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  fresh text;
begin
  if not can_write_session(target_session_id) then
    raise exception 'Only the phone recording this night can pass it on.';
  end if;

  update night_handover
     set revoked_at = now()
   where session_id = target_session_id
     and redeemed_at is null
     and revoked_at is null;

  fresh := new_invite_code();
  insert into night_handover (session_id, code, created_by)
  values (target_session_id, fresh, auth.uid());

  return fresh;
end;
$$;

-- --- Watch it, and withdraw it -----------------------------------------------
-- The phone that issued the code asks these two, and nothing else can: the
-- answer is about the caller's own most recent code for the night.
--
--   waiting — live, unexpired, unused
--   taken   — redeemed: the night is on another phone now
--   gone    — withdrawn, expired, or there never was one

create or replace function night_handover_state(target_session_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select case
             when h.redeemed_at is not null then 'taken'
             when h.revoked_at is null and h.expires_at > now() then 'waiting'
             else 'gone'
           end
      from night_handover h
     where h.session_id = target_session_id
       and h.created_by = auth.uid()
     order by h.created_at desc
     limit 1
  ), 'gone');
$$;

create or replace function revoke_night_handover(target_session_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  update night_handover
     set revoked_at = now()
   where session_id = target_session_id
     and created_by = auth.uid()
     and redeemed_at is null
     and revoked_at is null;

  -- 'taken' if it was redeemed before this arrived: the sheet closing and the
  -- other phone typing the last character are a race, and the answer to it is
  -- whatever the database says happened first.
  return night_handover_state(target_session_id);
end;
$$;

-- --- Redeem -------------------------------------------------------------------

create or replace function redeem_night_handover(code text)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  started  timestamptz := clock_timestamp();
  wanted   text := upper(regexp_replace(coalesce(code, ''), '[^A-Za-z0-9]', '', 'g'));
  h        night_handover%rowtype;
  host     uuid;
begin
  -- Recording is an account's job. The phone has to be signed in.
  if auth.uid() is null or is_anonymous_caller() then
    perform pad_refusal(started);
    raise exception 'Sign in to take over a night.';
  end if;

  select * into h
    from night_handover n
   where n.code = wanted
     and n.redeemed_at is null
     and n.revoked_at is null
     and n.expires_at > now()
   for update;

  -- One sentence for every dead code — unknown, used, withdrawn, expired — for
  -- the same reason invites have one (0009): the difference is only worth
  -- anything to somebody guessing.
  if not found then
    perform pad_refusal(started);
    raise exception 'That code is not live.';
  end if;

  select b.host_user_id into host
    from session s join book b on b.id = s.book_id
   where s.id = h.session_id;

  update night_handover
     set redeemed_at = now(), redeemed_by = auth.uid()
   where id = h.id;

  perform set_config('poker.handover', 'on', true);
  update session
     -- The host redeeming is the night coming home: null, not their own uid, so
     -- there is one way of saying "the host writes this" and not two.
     set writer_user_id = case when auth.uid() = host then null else auth.uid() end
   where id = h.session_id;
  perform set_config('poker.handover', '', true);

  return h.session_id;
end;
$$;

-- --- The host takes it back ---------------------------------------------------
-- No code, because the case it exists for is the one where there is nobody to
-- ask for one: the phone the night was passed to is flat, lost, or gone home.
-- Anything that phone recorded and had not sent is lost with it, and its next
-- send is refused — the app says so on that phone. That is the cost, and it is
-- the only way a night can ever be stranded on a device the group cannot reach.

create or replace function take_back_night(target_session_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from session s where s.id = target_session_id and is_book_host(s.book_id)
  ) then
    raise exception 'Only the host of this group can take a night back.';
  end if;

  update night_handover
     set revoked_at = now()
   where session_id = target_session_id
     and redeemed_at is null
     and revoked_at is null;

  perform set_config('poker.handover', 'on', true);
  update session set writer_user_id = null where id = target_session_id;
  perform set_config('poker.handover', '', true);
end;
$$;

-- --- Where a night is ---------------------------------------------------------
-- What a phone asks to find out whether the night it holds is still its to
-- write. Null when the caller cannot see the night at all — a night that never
-- reached the server, or an account that has nothing to do with it — and the
-- app then leaves its own answer alone rather than guessing.

create or replace function night_hold(target_session_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
           'yours', can_write_session(s.id),
           'host',  is_book_host(s.book_id),
           'book',  s.book_id
         )
    from session s
   where s.id = target_session_id
     and (is_book_host(s.book_id) or is_book_member(s.book_id) or s.writer_user_id = auth.uid());
$$;

grant execute on function can_write_session(uuid)       to authenticated;
grant execute on function create_night_handover(uuid)   to authenticated;
grant execute on function night_handover_state(uuid)    to authenticated;
grant execute on function revoke_night_handover(uuid)   to authenticated;
grant execute on function redeem_night_handover(text)   to authenticated;
grant execute on function take_back_night(uuid)         to authenticated;
grant execute on function night_hold(uuid)              to authenticated;

-- =============================================================================
-- The write policies, re-pointed from the host to the writer
-- =============================================================================
-- Each `*_host_all` below was one policy for reading and writing. It becomes two:
-- the host still READS everything in their book, whoever is writing it, and the
-- WRITE goes to whoever holds the night. While nobody has been passed a night
-- the two are the same person and nothing about any existing night changes.

-- --- session --------------------------------------------------------------
-- Creating a night is the host's (a night opens on the host's phone and is
-- passed from there). Changing one — status, table name, rounding, the close —
-- is the writer's.

drop policy session_host_all on session;

create policy session_host_read on session
  for select to authenticated
  using (is_book_host(book_id));

create policy session_host_insert on session
  for insert to authenticated
  with check (is_book_host(book_id));

create policy session_host_delete on session
  for delete to authenticated
  using (is_book_host(book_id));

create policy session_writer_update on session
  for update to authenticated
  using (can_write_session(id))
  with check (can_write_session(id));

-- --- session_seat -------------------------------------------------------------

drop policy session_seat_host_all on session_seat;

create policy session_seat_host_read on session_seat
  for select to authenticated
  using (exists (select 1 from session s where s.id = session_id and is_book_host(s.book_id)));

create policy session_seat_writer_all on session_seat
  for all to authenticated
  using (can_write_session(session_id))
  with check (can_write_session(session_id));

-- --- ledger_entry -------------------------------------------------------------
-- Insert only, as ever. The ledger is append-only for everybody.

drop policy ledger_entry_host_insert on ledger_entry;

create policy ledger_entry_writer_insert on ledger_entry
  for insert to authenticated
  with check (can_write_session(session_id));

-- --- final_count --------------------------------------------------------------

drop policy final_count_host_all on final_count;

create policy final_count_host_read on final_count
  for select to authenticated
  using (exists (select 1 from session s where s.id = session_id and is_book_host(s.book_id)));

create policy final_count_writer_all on final_count
  for all to authenticated
  using (can_write_session(session_id))
  with check (can_write_session(session_id));

-- --- settlement ---------------------------------------------------------------
-- Whoever holds the night closes it. The frozen-once trigger from 0002 still
-- stands over all of them.

drop policy settlement_host_all on settlement;

create policy settlement_host_read on settlement
  for select to authenticated
  using (exists (select 1 from session s where s.id = session_id and is_book_host(s.book_id)));

create policy settlement_writer_all on settlement
  for all to authenticated
  using (can_write_session(session_id))
  with check (can_write_session(session_id));

-- --- transfer_payment ---------------------------------------------------------

drop policy transfer_payment_host_all on transfer_payment;

create policy transfer_payment_host_read on transfer_payment
  for select to authenticated
  using (exists (select 1 from session s where s.id = session_id and is_book_host(s.book_id)));

create policy transfer_payment_writer_all on transfer_payment
  for all to authenticated
  using (can_write_session(session_id))
  with check (can_write_session(session_id));

-- --- player and money_rule: the book-level writes a live night needs ---------
-- Added beside the host's policies, not in place of them. The host keeps every
-- power over the roster and the rules; the writer gets what a night in progress
-- needs — a guest seated, a name fixed, tonight's rules changed — and never
-- takes a person off the roster.

create policy player_writer_insert on player
  for insert to authenticated
  with check (holds_live_night(book_id));

create policy player_writer_update on player
  for update to authenticated
  using (holds_live_night(book_id))
  with check (holds_live_night(book_id));

create policy money_rule_writer_insert on money_rule
  for insert to authenticated
  with check (holds_live_night(book_id));

create policy money_rule_writer_update on money_rule
  for update to authenticated
  using (holds_live_night(book_id))
  with check (holds_live_night(book_id));

-- A rule taken off tonight is a delete, on the phone that holds the night as on
-- the host's. Unlike a person, a rule has no history hanging off it: a settled
-- night carries the rules it was settled with in its own snapshot.
create policy money_rule_writer_delete on money_rule
  for delete to authenticated
  using (holds_live_night(book_id));

-- ===== 0017_nothing_lost.sql =============================================

-- =============================================================================
-- Nothing lost when a night moves, and the code is enough to take one
-- =============================================================================
-- Two changes to 0016, both about passing the book, both asked for the day it
-- shipped.
--
-- 1. LATE CHANGES ARE KEPT, NOT DROPPED.
--
--    0016 kept one writer per night, and the one place that cost something was
--    the host taking a night back: whatever the other phone had recorded and not
--    yet sent was refused by the server from then on, and the phone threw it
--    away and said how many. That is money somebody at the table handed over,
--    and "your phone says 3 changes were lost" is not an answer to it.
--
--    Now the phone hands them in instead. `hand_in_late_changes` takes the
--    operations it could not send, exactly as they were queued, and keeps them
--    on the server beside the night with a status — waiting, added, or left out.
--    The phone recording the night sees them and adds the ones that belong
--    (`decide_late_change`); adding re-records them on that phone, in its own
--    numbering, so the ledger still has one writer and one sequence. A change
--    that is left out is still there, still says who made it and when, and still
--    says it was left out. Nothing a phone recorded is ever deleted by this.
--
--    Why not append them straight to the ledger: the ledger is numbered by its
--    one writer, and a second writer's entry 7 is the collision the whole design
--    avoids. And a person has to look — the host who took the night back may
--    already have recorded the same rebuy again by hand, and adding both is a
--    second rebuy nobody made.
--
-- 2. THE CODE IS ENOUGH.
--
--    0016 refused an anonymous phone, so taking over a night meant having an
--    email account — and sign-up is closed (`shouldCreateUser: false`), so it
--    meant the owner inviting that person in the Supabase dashboard first. For
--    a friend at the table that is not a step anybody will take mid-game.
--
--    The code is a grant from the phone that holds the night, naming one night,
--    for one use, for ten minutes. That is a better credential than an account
--    for this one purpose, so an anonymous phone may now redeem one and write
--    THAT night — and nothing else. The host's own powers are untouched: every
--    book-level host policy still asks `is_book_host`, which still refuses an
--    anonymous caller (0005).
-- =============================================================================

-- --- 2. Anonymous writers, for a night they were handed ----------------------

-- The explicit grant is the check. A writer is either the account the night was
-- passed to, anonymous or not, or — while it has been passed to nobody — the
-- host, who is never anonymous because `is_book_host` says so.
create or replace function can_write_session(target_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1
      from session s
     where s.id = target_session_id
       and (s.writer_user_id = auth.uid()
            or (s.writer_user_id is null and is_book_host(s.book_id)))
  );
$$;

create or replace function holds_live_night(target_book_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from session s
     where s.book_id = target_book_id
       and s.writer_user_id = auth.uid()
       and s.status <> 'settled'
  );
$$;

create or replace function redeem_night_handover(code text)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  started  timestamptz := clock_timestamp();
  wanted   text := upper(regexp_replace(coalesce(code, ''), '[^A-Za-z0-9]', '', 'g'));
  h        night_handover%rowtype;
  host     uuid;
begin
  -- Somebody has to be on the other end: the app signs a phone in anonymously
  -- before it redeems, exactly as it does for a claimed seat.
  if auth.uid() is null then
    perform pad_refusal(started);
    raise exception 'That code is not live.';
  end if;

  select * into h
    from night_handover n
   where n.code = wanted
     and n.redeemed_at is null
     and n.revoked_at is null
     and n.expires_at > now()
   for update;

  if not found then
    perform pad_refusal(started);
    raise exception 'That code is not live.';
  end if;

  select b.host_user_id into host
    from session s join book b on b.id = s.book_id
   where s.id = h.session_id;

  update night_handover
     set redeemed_at = now(), redeemed_by = auth.uid()
   where id = h.id;

  perform set_config('poker.handover', 'on', true);
  update session
     set writer_user_id = case when auth.uid() = host then null else auth.uid() end
   where id = h.session_id;
  perform set_config('poker.handover', '', true);

  return h.session_id;
end;
$$;

-- --- 1. Late changes ----------------------------------------------------------

create table night_late_change (
  id           uuid primary key default gen_random_uuid(),
  session_id   uuid not null references session (id) on delete cascade,
  -- The queue's own id for the operation. Handing the same one in twice — the
  -- phone lost signal between the server storing it and hearing back — lands
  -- once.
  op_id        text not null,
  -- The operation exactly as it was queued: `entry.append`, `seat.upsert`, …
  -- and its payload. Nothing is interpreted on the way in; the phone that adds
  -- it reads it the way it reads its own queue.
  kind         text not null,
  payload      jsonb not null,
  -- When the phone recorded it, which is its place in the night.
  queued_at    timestamptz not null default now(),
  from_user    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  handed_in_at timestamptz not null default now(),
  status       text not null default 'waiting',
  decided_at   timestamptz,
  decided_by   uuid references auth.users (id) on delete set null,

  unique (session_id, op_id),

  constraint night_late_change_status_known
    check (status in ('waiting', 'added', 'left_out')),
  constraint night_late_change_decided_whole
    check ((status = 'waiting') = (decided_at is null))
);

create index night_late_change_session_idx on night_late_change (session_id, status);

comment on table night_late_change is
  'Changes a phone recorded on a night after the night moved to another phone, kept instead of dropped. The phone recording the night adds them (re-recording them in its own numbering) or leaves them out; neither deletes them.';

alter table night_late_change enable row level security;

-- Read: the phone that handed a change in (to show its status), and whoever may
-- write the night or hosts the book (to decide it).
create policy night_late_change_read on night_late_change
  for select to authenticated
  using (
    from_user = auth.uid()
    or can_write_session(session_id)
    or is_book_host(session_book_id(session_id))
  );

grant select on night_late_change to authenticated;

-- Hand in. Only an account that has written the night — it held it by a code,
-- or it is the book's host — can hand anything in for it. Returns how many were
-- stored, not counting ones already there.
create or replace function hand_in_late_changes(target_session_id uuid, changes jsonb)
returns int
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  stored int;
begin
  if auth.uid() is null or not (
       exists (select 1 from night_handover h
                where h.session_id = target_session_id and h.redeemed_by = auth.uid())
       or exists (select 1 from session s
                   where s.id = target_session_id and is_book_host(s.book_id))
     ) then
    raise exception 'Only a phone that recorded this night can hand changes in for it.';
  end if;

  if jsonb_typeof(changes) <> 'array' then
    raise exception 'Changes arrive as a list.';
  end if;

  insert into night_late_change (session_id, op_id, kind, payload, queued_at, from_user)
  select target_session_id,
         c ->> 'op_id',
         c ->> 'kind',
         coalesce(c -> 'payload', '{}'::jsonb),
         coalesce((c ->> 'queued_at')::timestamptz, now()),
         auth.uid()
    from jsonb_array_elements(changes) c
   where c ->> 'op_id' is not null and c ->> 'kind' is not null
  on conflict (session_id, op_id) do nothing;

  get diagnostics stored = row_count;
  return stored;
end;
$$;

-- Decide. The phone recording the night, only — adding means it has just
-- re-recorded the change, and nobody else can.
create or replace function decide_late_change(target_id uuid, added boolean)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  sid uuid;
begin
  select session_id into sid from night_late_change where id = target_id;
  if sid is null or not can_write_session(sid) then
    raise exception 'Only the phone recording this night can decide what joins it.';
  end if;

  update night_late_change
     set status = case when added then 'added' else 'left_out' end,
         decided_at = now(),
         decided_by = auth.uid()
   where id = target_id
     and status = 'waiting';
end;
$$;

grant execute on function hand_in_late_changes(uuid, jsonb) to authenticated;
grant execute on function decide_late_change(uuid, boolean) to authenticated;

-- ===== 0018_accounts.sql =============================================

-- =============================================================================
-- Who may start a group, and what their account is entitled to
-- =============================================================================
-- Stage 1 of `docs/accounts-roadmap.md`, on the owner's answer of 25 September:
-- *a group can be started by anyone with the minimum paid plan and above.*
--
--   1. THE PLAN. One row per grant of a plan, from any source — a founder, a
--      comp given by hand, a promo code, and later a store purchase — and one
--      function, `my_plan()`, that reads the best live one.
--
--   2. THE PLAN IS THE HOST RIGHT. Until now the only thing standing between
--      the internet and a book of its own was `shouldCreateUser: false` in the
--      app — a word in a client, which anybody holding the public key can leave
--      out of their own request. The project has signups ON (anonymous sign-in,
--      which every watcher and every member needs, will not work otherwise), so
--      the real gate has to be here: a book can only be CREATED by an account
--      whose plan is not `free`. Only created — a book that exists keeps every
--      write it had, whatever happens to the plan afterwards, because a lapsed
--      subscription must never stop a night that is running
--      (`pricing-model.md` §7, rule 1).
--
-- Who has a plan the day this runs: everybody who could already sign in, as a
-- founder, for ever. A dashboard invite still makes a founder, so step 7 of
-- `auth-test-period.md` keeps working unchanged.
--
-- 0016 and 0017 are taken by the pass-the-book branch, which is parked, not
-- abandoned. This file does not touch anything that branch rewrites: it adds a
-- RESTRICTIVE insert policy on `book` beside `book_host_all` rather than
-- replacing it, and leaves every session policy alone.
-- =============================================================================

-- =============================================================================
-- Admins — you
-- =============================================================================
-- Seeded by hand, once, in the SQL editor:
--   insert into app_admin (user_id) select id from auth.users where email = '…';
-- Not seeded here: the address would be in a public repository.

create table app_admin (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  added_at   timestamptz not null default now()
);

alter table app_admin enable row level security;
-- No policies: nobody reads it directly. `am_i_admin()` answers for the caller.

create or replace function is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not is_anonymous_caller()
     and exists (select 1 from app_admin where user_id = auth.uid());
$$;

create or replace function am_i_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select is_app_admin();
$$;

-- =============================================================================
-- The plan
-- =============================================================================

create table entitlement (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  plan           text not null check (plan in ('pro', 'club')),
  source         text not null check (source in ('founder', 'grant', 'promo', 'apple', 'google', 'web')),
  starts_at      timestamptz not null default now(),
  -- Null is forever. A founder and a hand comp are usually forever; a store
  -- subscription is its period end, pushed forward by each renewal.
  ends_at        timestamptz,
  granted_by     uuid references auth.users (id) on delete set null,
  promo_code_id  uuid,
  provider_ref   text,
  note           text,
  created_at     timestamptz not null default now(),
  -- A revoke is a timestamp, never a delete — same rule as the ledger's voids.
  revoked_at     timestamptz,

  constraint entitlement_period_is_forward check (ends_at is null or ends_at > starts_at)
);

create index entitlement_user_idx on entitlement (user_id);

-- One founder row per account. The thing that makes granting it idempotent.
create unique index entitlement_one_founder
  on entitlement (user_id) where source = 'founder';

comment on table entitlement is
  'One row per grant of a plan, from any source. my_plan() reads the best live row. Revoked, never deleted.';

alter table entitlement enable row level security;

create policy entitlement_own_read on entitlement
  for select to authenticated
  using (user_id = auth.uid());

grant select on entitlement to authenticated;

-- Every webhook a store or RevenueCat sends, kept whole. Nothing writes here
-- until Stage 4; the table is here so the unique key exists before the first
-- event does. Webhooks arrive twice, and the second must be a no-op.
create table billing_event (
  id                 uuid primary key default gen_random_uuid(),
  provider           text not null,
  provider_event_id  text not null,
  user_id            uuid references auth.users (id) on delete set null,
  type               text not null,
  payload            jsonb not null,
  received_at        timestamptz not null default now(),
  unique (provider, provider_event_id)
);

alter table billing_event enable row level security;

-- =============================================================================
-- my_plan() — the only reader
-- =============================================================================
-- Club outranks pro; among equals, the one that lasts longest (forever first).
-- `free` when nothing is live. The app asks this and nothing else — never a
-- store, never RevenueCat.

create or replace function my_plan()
returns table (plan text, source text, ends_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(best.plan, 'free'), best.source, best.ends_at
    from (select 1) one
    left join lateral (
      select e.plan, e.source, e.ends_at
        from entitlement e
       where e.user_id = auth.uid()
         and e.revoked_at is null
         and e.starts_at <= now()
         and (e.ends_at is null or e.ends_at > now())
       order by case e.plan when 'club' then 0 else 1 end,
                e.ends_at desc nulls first
       limit 1
    ) best on true;
$$;

-- =============================================================================
-- Founders, and the gate on starting a group
-- =============================================================================

-- The one place a founder's plan is given. Until there is a price everybody
-- who may start a group is a founder, and the day that stops being true is one
-- edit to this function.
create or replace function grant_founder(target uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  insert into entitlement (user_id, plan, source, note)
  values (target, 'pro', 'founder', 'here before there was a price')
  on conflict (user_id) where source = 'founder' do nothing;
end;
$$;

revoke execute on function grant_founder(uuid) from public;

-- Everybody already in keeps what they had. `email is not null` is the
-- difference between an account somebody signs into and an anonymous watcher.
select grant_founder(u.id)
  from auth.users u
 where u.email is not null
    or exists (select 1 from book b where b.host_user_id = u.id);

-- A dashboard invite is still a way in. `invited_at` is set by an invite and by
-- nothing else — a signup made by calling the API with `create_user` left on
-- has no invite, and gets no plan.
create or replace function founder_on_dashboard_invite()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.invited_at is not null and new.email is not null then
    perform grant_founder(new.id);
  end if;
  return new;
end;
$$;

create trigger auth_user_dashboard_invite
  after insert on auth.users
  for each row execute function founder_on_dashboard_invite();

create or replace function can_start_group()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (select plan from my_plan()) <> 'free';
$$;

-- RESTRICTIVE, so it narrows `book_host_all` for inserts and changes nothing
-- else it allows. `book_host_all` still refuses an anonymous account, so a plan
-- bought or redeemed on one waits for its email before it opens a group.
create policy book_insert_needs_plan on book
  as restrictive
  for insert to authenticated
  with check (can_start_group());

-- =============================================================================
-- Promo codes
-- =============================================================================

create table promo_code (
  id               uuid primary key default gen_random_uuid(),
  code             text not null unique,
  plan             text not null check (plan in ('pro', 'club')),
  -- Null is forever.
  grants_days      int check (grants_days is null or grants_days > 0),
  max_redemptions  int not null default 1 check (max_redemptions > 0),
  redeemed_count   int not null default 0,
  expires_at       timestamptz,
  created_by       uuid references auth.users (id) on delete set null,
  created_at       timestamptz not null default now(),
  note             text,
  revoked_at       timestamptz,
  constraint promo_code_count_in_range check (redeemed_count between 0 and max_redemptions)
);

create table promo_redemption (
  promo_code_id  uuid not null references promo_code (id) on delete cascade,
  user_id        uuid not null references auth.users (id) on delete cascade,
  redeemed_at    timestamptz not null default now(),
  primary key (promo_code_id, user_id)
);

alter table promo_code enable row level security;
alter table promo_redemption enable row level security;

alter table entitlement
  add constraint entitlement_promo_code_fk
  foreign key (promo_code_id) references promo_code (id) on delete set null;

-- AN ANONYMOUS CALLER MAY REDEEM, and that is the ordinary case: it is how
-- somebody new gets in. The phone signs in anonymously, spends the code, then
-- attaches an email with `updateUser` — and the user id, with the plan on it,
-- is the same one throughout. What that costs: a code spent on a phone that
-- then never confirms its email is a plan on an account nobody can get back
-- into. Cheap at a dozen friends; revisit when codes go to strangers.
create or replace function redeem_promo_code(code text)
returns table (plan text, ends_at timestamptz)
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  caller  uuid := auth.uid();
  promo   promo_code;
  until   timestamptz;
begin
  if caller is null then
    raise exception 'Sign in first — a code has to belong to somebody.';
  end if;

  select * into promo
    from promo_code p
   where upper(trim(p.code)) = upper(trim(redeem_promo_code.code))
     and p.revoked_at is null
     and (p.expires_at is null or p.expires_at > now())
     and p.redeemed_count < p.max_redemptions
   for update;

  if promo.id is null then
    raise exception 'That code does not open anything.';
  end if;

  if exists (select 1 from promo_redemption r
              where r.promo_code_id = promo.id and r.user_id = caller) then
    raise exception 'That code has already been used on this account.';
  end if;

  until := case when promo.grants_days is null then null
                else now() + make_interval(days => promo.grants_days) end;

  insert into promo_redemption (promo_code_id, user_id) values (promo.id, caller);
  update promo_code set redeemed_count = redeemed_count + 1 where id = promo.id;
  insert into entitlement (user_id, plan, source, ends_at, promo_code_id, note)
  values (caller, promo.plan, 'promo', until, promo.id, promo.note);

  return query select promo.plan, until;
end;
$$;

-- Whether a code would open anything, asked BEFORE anything is spent. The
-- sign-in sheet asks this first, then attaches the email, then redeems: in that
-- order a mistyped code costs a retype, not an email and a half-made account.
-- It says no more than redeeming would, and is one bit.
create or replace function promo_code_opens(code text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from promo_code p
     where upper(trim(p.code)) = upper(trim(promo_code_opens.code))
       and p.revoked_at is null
       and (p.expires_at is null or p.expires_at > now())
       and p.redeemed_count < p.max_redemptions);
$$;

-- =============================================================================
-- The admin's tools — callable from the SQL editor until Settings → Admin exists
-- =============================================================================
-- In the SQL editor you are `postgres` with no role set and no JWT, so
-- `is_app_admin()` is false there. Each of these therefore also lets through a
-- session that has not SET ROLE to one of the two API roles: that is the
-- dashboard. Every request through the API runs as `anon` or `authenticated`
-- (PostgREST sets the role before the query), and those are refused unless the
-- caller is in `app_admin`.
--
-- `current_setting('role')` and not `current_user`: inside a SECURITY DEFINER
-- function `current_user` is the owner, while the role setting is still the
-- one the request was made as.

create or replace function admin_caller_ok()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select is_app_admin()
      or current_setting('role') not in ('anon', 'authenticated');
$$;

revoke execute on function admin_caller_ok() from public;

create or replace function admin_grant(
  email text, plan text default 'pro', days int default null, note text default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  target  uuid;
  made    uuid;
begin
  if not admin_caller_ok() then
    raise exception 'Only an admin can grant a plan.';
  end if;

  select u.id into target from auth.users u where lower(u.email) = lower(trim(admin_grant.email));
  if target is null then
    raise exception 'No account has the address %.', admin_grant.email;
  end if;

  insert into entitlement (user_id, plan, source, ends_at, granted_by, note)
  values (target, admin_grant.plan, 'grant',
          case when days is null then null else now() + make_interval(days => days) end,
          auth.uid(), admin_grant.note)
  returning id into made;
  return made;
end;
$$;

create or replace function admin_revoke(target_entitlement uuid, note text default null)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  if not admin_caller_ok() then
    raise exception 'Only an admin can revoke a plan.';
  end if;
  update entitlement
     set revoked_at = now(),
         note = coalesce(admin_revoke.note, entitlement.note)
   where id = target_entitlement and revoked_at is null;
end;
$$;

-- The code maker takes an optional code, so a friend can be given `FRIDAY`
-- rather than ten random characters. A random one uses `new_invite_code`, the
-- same alphabet a player invite uses — no 0/O, 1/I/L or U.

create or replace function admin_create_promo(
  plan text default 'pro', grants_days int default null, max_redemptions int default 1,
  code text default null, days int default null, note text default null)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  made text := upper(trim(coalesce(admin_create_promo.code, new_invite_code())));
begin
  if not admin_caller_ok() then
    raise exception 'Only an admin can make a promo code.';
  end if;
  insert into promo_code (code, plan, grants_days, max_redemptions, expires_at, created_by, note)
  values (made, admin_create_promo.plan, admin_create_promo.grants_days,
          admin_create_promo.max_redemptions,
          case when days is null then null else now() + make_interval(days => days) end,
          auth.uid(), admin_create_promo.note);
  return made;
end;
$$;

-- ===== 0019_live_feed.sql =============================================

-- =============================================================================
-- Every table a watcher's screen reads, on the live feed — B95
-- =============================================================================
-- The watch screen (X1, `apps/mobile/src/lib/watchNight.ts`) re-reads the night
-- whenever Supabase Realtime says a row it depends on changed. Realtime only
-- says so for tables in the `supabase_realtime` publication, and 0001 added
-- three: ledger_entry, session, session_seat. The screen reads six. Counting a
-- stack (final_count), a guest joining (player), a rule changed mid-game
-- (money_rule) — none of them reached a watcher until something else happened
-- to.
--
-- Realtime still goes through row-level security for inserts and updates, so
-- publishing a table shows a watcher nothing the policies do not already let
-- them read (the *_watcher_read policies in 0001).
--
-- Settlement and the payment ticks are published too. The watch screen does not
-- read them today, and a night's status moving to settled already arrives
-- through `session`; they are here so the next screen that shows either — E7 on
-- a member's phone — is live the day it is built, rather than rediscovering this.
--
-- DELETES. A count cleared by a cash-out, and an un-ticked payment, are
-- deletes. Realtime cannot apply a filter or a policy to a row that no longer
-- exists, so the app listens for deletes on those tables unfiltered and simply
-- re-reads; the event carries only the deleted row's key. REPLICA IDENTITY FULL
-- is not needed for that and is not set.
--
-- Idempotent, and guarded like 0001, so it runs on a plain Postgres too.
-- =============================================================================

do $$
declare
  t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    return;
  end if;

  foreach t in array array[
    'ledger_entry', 'session', 'session_seat',        -- 0001, restated so this
                                                      -- list is the whole feed
    'final_count', 'player', 'money_rule',
    'settlement', 'transfer_payment'
  ] loop
    if not exists (
      select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;

-- ===== 0020_pass_to_a_person.sql =============================================

-- =============================================================================
-- Passing the game to a person — the receiver does nothing
-- =============================================================================
-- `design/handoff-game-admin/`, cut 26 September. 0016 moved a night between
-- phones by a ten-character code that the receiver had to type. The owner's
-- decision since (`docs/design-request-game-admin.md`, 25 September): the admin
-- PICKS A PERSON from the group, and the game arrives on that person's phone as
-- an announcement — no code, no confirm, no tap. This file is that mechanism.
--
-- WHAT DOES NOT CHANGE. One writer per night, named by `session.writer_user_id`
-- (null is the book's host); every write policy from 0016 still asks
-- `can_write_session`; the column still moves only inside these functions,
-- under the `session_writer_guard` trigger. Late changes (0017) are kept
-- exactly as they were: a phone that recorded on a night after it moved hands
-- them in, and the phone recording the night decides each one.
--
-- WHAT DOES.
--
--   night_pass         one row every time a night changes hands by name —
--                      passed, or taken back — with who, to whom, and when.
--                      It is the role line on every phone ("passed to Lena at
--                      23:10"), the announcement on the receiving phone, the
--                      hand-off row on a watcher's feed, and the answer to
--                      "who may take it back".
--
--   pass_night()       whoever writes the night hands it to a CLAIMED player of
--                      the book — a name the host typed has nobody behind it to
--                      receive anything, and the sheet says so before this is
--                      ever called. The game moves on the server the moment
--                      this returns; the receiving phone learns on its next
--                      look (`my_passes`) or, if it is open, from the realtime
--                      feed `night_pass` is on.
--
--   take_back_night()  widened from 0016. The person who passed the game away
--                      can take it back, and so can the book's host, who opened
--                      it — with no code and no membership check: taking a game
--                      BACK is running the game, not taking a new one.
--
--   ack_pass()         the receiving phone saying it has taken the game up, so
--                      the phone that passed it can stop saying WAITING ON LENA.
--
--   night_role()       what one night is, from the caller's side: whether this
--                      phone records it, who does, and the last hand-off.
--
--   my_passes()        every hand-off in the last week that named the caller,
--                      either side — how a phone that has never held a night
--                      discovers one that was just passed to it.
--
-- THE MEMBERSHIP CHECK IS NOT HERE. The handoff gates who may take a game by
-- membership (Free never; Regular once a billing period; Full always), and rev
-- 18 § 4 says to build none of it and keep one policy seam that answers yes —
-- `apps/mobile/src/lib/membership.ts`. `0018_accounts.sql` enforces a plan for
-- STARTING a group and nothing else, so passing to an account with no plan is
-- not refused by the database yet. When it is, it is one check at the top of
-- `pass_night`, against `my_plan()`'s answer for the receiver.
--
-- THE CODE PATH (0016) IS LEFT IN PLACE and no longer called by the app. Its
-- functions are harmless — a code needs the phone recording the night to mint
-- it — and dropping them is a separate, deliberate migration once nothing in
-- the field can still be holding one.
-- =============================================================================

-- --- The log ----------------------------------------------------------------

create table night_pass (
  id            uuid primary key default gen_random_uuid(),
  session_id    uuid not null references session (id) on delete cascade,
  kind          text not null check (kind in ('passed', 'taken_back')),
  -- Who held the night before this row, and who holds it after.
  from_user     uuid not null references auth.users (id) on delete cascade,
  to_user       uuid not null references auth.users (id) on delete cascade,
  -- The roster row the game went to, when it went by name. Null on a take-back
  -- by somebody with no seat in the book (the host, usually).
  to_player_id  uuid references player (id) on delete set null,
  passed_at     timestamptz not null default now(),
  -- When the phone it went to took it up. Null until it has: the passing phone
  -- reads WAITING ON <name> off this, and nothing is recorded in the gap.
  opened_at     timestamptz
);

create index night_pass_session_idx on night_pass (session_id, passed_at desc);
create index night_pass_to_idx on night_pass (to_user, passed_at desc);
create index night_pass_from_idx on night_pass (from_user, passed_at desc);

comment on table night_pass is
  'Every time a night changed hands by name: passed to a claimed player, or taken back by the previous admin or the host. Kept for ever — who recorded which part of a night is exactly what somebody will ask afterwards.';

alter table night_pass enable row level security;

-- Read: either end of the hand-off, anyone who can read the night (a watcher
-- over a share link, a claimed member, the host), and the phone writing it.
create policy night_pass_read on night_pass
  for select to authenticated
  using (
    from_user = auth.uid()
    or to_user = auth.uid()
    or can_read_session(session_id)
    or is_book_member(session_book_id(session_id))
    or can_write_session(session_id)
  );

grant select on night_pass to authenticated;

-- On the live feed, so an open phone hears the game arrive the moment it does
-- and a watcher's feed gains the row as it happens. Guarded like 0019: realtime
-- goes through the read policy above, so nobody hears a hand-off they could
-- not read.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'night_pass'
     ) then
    execute 'alter publication supabase_realtime add table public.night_pass';
  end if;
end;
$$;

-- --- A name for an account, inside one book -----------------------------------
-- The only place a uid becomes a word. A person who claimed no seat in this
-- book has no name here and the caller says so in its own words.

create or replace function name_in_book(target_book_id uuid, target_user uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select p.display_name
    from player p
   where p.book_id = target_book_id
     and p.claimed_by_user_id = target_user
   order by p.created_at
   limit 1;
$$;

-- --- Pass it ------------------------------------------------------------------

create or replace function pass_night(target_session_id uuid, to_player_id uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  book_of   uuid;
  host      uuid;
  receiver  uuid;
  made      uuid;
begin
  if not can_write_session(target_session_id) then
    raise exception 'Only the phone recording this night can pass it on.';
  end if;

  select s.book_id, b.host_user_id into book_of, host
    from session s join book b on b.id = s.book_id
   where s.id = target_session_id;

  select p.claimed_by_user_id into receiver
    from player p
   where p.id = to_player_id
     and p.book_id = book_of
     and p.removed_at is null;

  if not found then
    raise exception 'That person is not in this group.';
  end if;
  -- Copy for the state the sheet already refuses before asking (state 3's
  -- "Name only · no app to send it to"); this is the floor under it.
  if receiver is null then
    raise exception 'That name has no app to send the game to.';
  end if;
  if receiver = auth.uid() then
    raise exception 'The game is already on this phone.';
  end if;

  -- A code out for this night (0016) is withdrawn: the game is going by name.
  update night_handover
     set revoked_at = now()
   where session_id = target_session_id
     and redeemed_at is null
     and revoked_at is null;

  perform set_config('poker.handover', 'on', true);
  update session
     -- The host receiving it is the night coming home: null, not their uid,
     -- so there is one way of saying "the host writes this" and not two.
     set writer_user_id = case when receiver = host then null else receiver end
   where id = target_session_id;
  perform set_config('poker.handover', '', true);

  insert into night_pass (session_id, kind, from_user, to_user, to_player_id)
  values (target_session_id, 'passed', auth.uid(), receiver, to_player_id)
  returning id into made;

  return made;
end;
$$;

comment on function pass_night(uuid, uuid) is
  'Hand the night to a claimed player of its book. Moves the writer on the server at once; the receiving phone does nothing. Refuses a name with nobody behind it, and the caller''s own seat.';

-- --- Take it back -------------------------------------------------------------
-- Replaces 0016's, which let the host alone. The person who passed the game
-- away — the previous admin — can take it back too, and neither is checked for
-- anything: the night finishes on the membership it started with.

create or replace function take_back_night(target_session_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  book_of   uuid;
  host      uuid;
  holder    uuid;
  previous  uuid;
begin
  select s.book_id, b.host_user_id, coalesce(s.writer_user_id, b.host_user_id)
    into book_of, host, holder
    from session s join book b on b.id = s.book_id
   where s.id = target_session_id;

  if book_of is null then
    raise exception 'Only the host of this group, or whoever passed the game away, can take it back.';
  end if;

  -- Whoever last PASSED it away, if it is still where they passed it. A
  -- take-back is not a pass: the person a game was taken back from does not
  -- become somebody who can take it again, or a night would have two people
  -- with a button (`12-the-group.md` § 4.1's argument, kept).
  select case when p.kind = 'passed' then p.from_user end into previous
    from night_pass p
   where p.session_id = target_session_id
   order by p.passed_at desc
   limit 1;

  -- Spelled out against NULL: with no pass on record `previous` is null, and
  -- `auth.uid() = null` is neither true nor false, which `if not` would let
  -- through. Every clause here is a real boolean.
  if not (coalesce(auth.uid() = host, false)
          or (previous is not null
              and coalesce(auth.uid() = previous, false)
              and previous is distinct from holder)) then
    raise exception 'Only the host of this group, or whoever passed the game away, can take it back.';
  end if;

  -- Already here: nothing to move, nothing to log.
  if auth.uid() = holder then
    return;
  end if;

  update night_handover
     set revoked_at = now()
   where session_id = target_session_id
     and redeemed_at is null
     and revoked_at is null;

  perform set_config('poker.handover', 'on', true);
  update session
     set writer_user_id = case when auth.uid() = host then null else auth.uid() end
   where id = target_session_id;
  perform set_config('poker.handover', '', true);

  insert into night_pass (session_id, kind, from_user, to_user, to_player_id, opened_at)
  values (target_session_id, 'taken_back', holder, auth.uid(),
          (select p.id from player p where p.book_id = book_of and p.claimed_by_user_id = auth.uid()
            order by p.created_at limit 1),
          -- The phone taking it back is, by definition, the phone that opened it.
          now());
end;
$$;

comment on function take_back_night(uuid) is
  'The host, or whoever passed the game away, takes it back with no code and no check. Logged as a hand-off the other way.';

-- --- The receiving phone has it ----------------------------------------------

create or replace function ack_pass(target_id uuid)
returns void
language sql
volatile
security definer
set search_path = public
as $$
  update night_pass
     set opened_at = now()
   where id = target_id
     and to_user = auth.uid()
     and opened_at is null;
$$;

-- --- Where a night stands, from this phone ------------------------------------
-- Null when the caller cannot see the night at all, as `night_hold` (0016).
--
--   yours      this phone records it
--   host       this phone hosts the book
--   book       the book's id, for the queue
--   recorder   the name of whoever records it — null when they claimed no seat
--   last       the most recent hand-off: kind, the two names, when, and whether
--              the phone it went to has taken it up. Null on a night that has
--              never changed hands.

create or replace function night_role(target_session_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
           'yours', can_write_session(s.id),
           'host',  is_book_host(s.book_id),
           'book',  s.book_id,
           'recorder', name_in_book(s.book_id, coalesce(s.writer_user_id, b.host_user_id)),
           'recorder_user', coalesce(s.writer_user_id, b.host_user_id),
           'last', (
             select jsonb_build_object(
                      'id', p.id,
                      'kind', p.kind,
                      'from_user', p.from_user,
                      'to_user', p.to_user,
                      'from_name', name_in_book(s.book_id, p.from_user),
                      'to_name', name_in_book(s.book_id, p.to_user),
                      'at', p.passed_at,
                      'opened', p.opened_at is not null
                    )
               from night_pass p
              where p.session_id = s.id
              order by p.passed_at desc
              limit 1
           )
         )
    from session s
    join book b on b.id = s.book_id
   where s.id = target_session_id
     and (is_book_host(s.book_id)
          or is_book_member(s.book_id)
          or s.writer_user_id = auth.uid()
          or can_read_session(s.id));
$$;

grant execute on function name_in_book(uuid, uuid)  to authenticated;
grant execute on function pass_night(uuid, uuid)    to authenticated;
grant execute on function take_back_night(uuid)     to authenticated;
grant execute on function ack_pass(uuid)            to authenticated;
grant execute on function night_role(uuid)          to authenticated;

-- --- Every hand-off that named this phone ------------------------------------
-- One row per hand-off in the last `since`, either side, newest last. A phone
-- polls this to find a night it has never held; `mine_now` says whether the
-- night is this phone's at the moment of asking, which is what decides whether
-- to take it up or merely to announce that it went.

create or replace function my_passes(since interval default interval '7 days')
returns table (
  id          uuid,
  session_id  uuid,
  book_id     uuid,
  kind        text,
  from_user   uuid,
  to_user     uuid,
  from_name   text,
  to_name     text,
  passed_at   timestamptz,
  opened      boolean,
  mine_now    boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id,
         p.session_id,
         s.book_id,
         p.kind,
         p.from_user,
         p.to_user,
         name_in_book(s.book_id, p.from_user),
         name_in_book(s.book_id, p.to_user),
         p.passed_at,
         p.opened_at is not null,
         can_write_session(p.session_id)
    from night_pass p
    join session s on s.id = p.session_id
   where (p.to_user = auth.uid() or p.from_user = auth.uid())
     and p.passed_at > now() - since
   order by p.passed_at asc;
$$;

grant execute on function my_passes(interval) to authenticated;

-- --- Names for the accounts on a night's hand-offs ----------------------------
-- A watcher's feed draws every hand-off by name ("23:10 · Marek passed the game
-- to Lena", state 21), and a watcher cannot read who claimed which seat. So
-- the names are given, inside the book and only to somebody who may read the
-- night, for exactly the accounts asked about.

create or replace function names_in_night(target_session_id uuid, user_ids uuid[])
returns table (user_id uuid, name text)
language sql
stable
security definer
set search_path = public
as $$
  select u, name_in_book(s.book_id, u)
    from session s, unnest(user_ids) as u
   where s.id = target_session_id
     and (is_book_host(s.book_id)
          or is_book_member(s.book_id)
          or s.writer_user_id = auth.uid()
          or can_read_session(s.id));
$$;

grant execute on function names_in_night(uuid, uuid[]) to authenticated;

-- --- Whose phone a late change came from ------------------------------------
-- The review sheet is titled by the phone the changes came from ("From Lena's
-- phone"). A member cannot read `claimed_by_user_id`, so the name is resolved
-- here for whoever may decide the changes.

create or replace function late_change_sources(target_session_id uuid)
returns table (user_id uuid, name text)
language sql
stable
security definer
set search_path = public
as $$
  select distinct c.from_user, name_in_book(session_book_id(target_session_id), c.from_user)
    from night_late_change c
   where c.session_id = target_session_id
     and (can_write_session(target_session_id)
          or is_book_host(session_book_id(target_session_id)));
$$;

grant execute on function late_change_sources(uuid) to authenticated;

-- --- Handing in, for a phone the game went to by name -------------------------
-- 0017 let a phone hand changes in if it had redeemed a code for the night or
-- hosted the book. A phone the game went to by name did neither, so its changes
-- would have been refused — the one way this design could lose something.

create or replace function hand_in_late_changes(target_session_id uuid, changes jsonb)
returns int
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  stored int;
begin
  if auth.uid() is null or not (
       exists (select 1 from night_handover h
                where h.session_id = target_session_id and h.redeemed_by = auth.uid())
       or exists (select 1 from night_pass p
                   where p.session_id = target_session_id
                     and (p.to_user = auth.uid() or p.from_user = auth.uid()))
       or exists (select 1 from session s
                   where s.id = target_session_id and is_book_host(s.book_id))
     ) then
    raise exception 'Only a phone that recorded this night can hand changes in for it.';
  end if;

  if jsonb_typeof(changes) <> 'array' then
    raise exception 'Changes arrive as a list.';
  end if;

  insert into night_late_change (session_id, op_id, kind, payload, queued_at, from_user)
  select target_session_id,
         c ->> 'op_id',
         c ->> 'kind',
         coalesce(c -> 'payload', '{}'::jsonb),
         coalesce((c ->> 'queued_at')::timestamptz, now()),
         auth.uid()
    from jsonb_array_elements(changes) c
   where c ->> 'op_id' is not null and c ->> 'kind' is not null
  on conflict (session_id, op_id) do nothing;

  get diagnostics stored = row_count;
  return stored;
end;
$$;

-- --- The watcher's header names the recorder ---------------------------------
-- X1's band reads "Read-only. Only Marek can write to the ledger", and since
-- 0016 the person who can is not always the host. The header gains the
-- recorder's name beside the host's; the app draws the recorder.

drop function if exists night_header(uuid);

create function night_header(target_session_id uuid)
returns table (
  group_name     text,
  host_name      text,
  player_count   int,
  started_at     timestamptz,
  ended_at       timestamptz,
  status         text,
  rounding_mode  text,
  recorder_name  text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    b.group_name,
    name_in_book(b.id, b.host_user_id),
    (select count(*)::int from session_seat ss where ss.session_id = s.id),
    s.started_at,
    s.ended_at,
    s.status::text,
    s.rounding_mode::text,
    name_in_book(b.id, coalesce(s.writer_user_id, b.host_user_id))
  from session s
  join book b on b.id = s.book_id
  where s.id = target_session_id
    and (
      s.id = watcher_session_id()
      or is_book_member(s.book_id)
      or is_book_host(s.book_id)
      or s.writer_user_id = auth.uid()
    );
$$;

comment on function night_header(uuid) is
  'The group, the host''s name, the recorder''s name, the seat count, the times and the rounding rule for ONE night, to somebody already entitled to read it. Feeds X1''s meta line and read-only band. Zero rows for anybody else.';

grant execute on function night_header(uuid) to authenticated;

-- ===== 0021_membership.sql =============================================

-- =============================================================================
-- Membership — the plan becomes a tier, and Regular's host night is counted
-- =============================================================================
-- Owner, 26 October: pro and club are both Full; the first paid tier,
-- Regular, has ONE host night a billing period, and it is checked and spent
-- before a game is passed to that person — on the server, not on the phone.
--
-- Until now there were two vocabularies and nothing joined them. `0018` named
-- an account's plan free / pro / club and enforced it for one thing, starting
-- a group. `design/handoff-game-admin/` named the tiers Free / Regular / Full
-- and gated TAKING a game — opening one, or being passed one — and the app
-- built every screen against one seam, `apps/mobile/src/lib/membership.ts`,
-- that answered Full for everybody. This file is the join:
--
--   plan → tier       free → free · regular → regular · pro, club → full
--
--   host_night        one row per (person, night) the first time a game lands
--                     on a Regular: opened by them, or passed to them. The
--                     same game coming back to them later costs nothing (the
--                     row already exists); a different game that period is
--                     refused. Passing it away does not refund it.
--
--   The billing period is the person's own, anchored to the day their Regular
--   started, one month at a time — never the calendar month. "Renews on" is
--   the end of the current period; a store subscription (Stage 4) pushes
--   `ends_at` forward and the anchor does not move.
--
--   my_membership()           the caller's tier, whether this period's host
--                             night is spent, and when it comes back. Home's
--                             start card and O1's gate read this.
--   roster_membership(ids)    the same for the roster's claimed seats, by
--                             player id, to whoever hosts the book or records
--                             a night of it — the pass sheet and GR4's "Who
--                             can run a game". Takes the night too, so a row
--                             can say whether THIS game already spent that
--                             person's night.
--
--   pass_night()              now refuses Free, refuses a Regular whose night
--                             is spent (unless it was spent on this very
--                             game), and spends it otherwise — in the same
--                             transaction as the move, so a refused pass moves
--                             nothing and a pass that moves is paid for.
--   opening a night           a trigger on `session` does the same for the
--                             phone opening it. A night a Regular opens is
--                             their host night; a night the host of a book
--                             with no plan at all tries to open is refused.
--                             Taking a game BACK is still unchecked: the night
--                             finishes on the membership it started with.
--
-- WHAT DOES NOT CHANGE. Watching, claiming a seat, reading your own money and
-- settlement are not gated (README § 1). A night that exists keeps every write
-- whatever happens to the plan. Starting a group still needs any plan at all
-- (`book_insert_needs_plan`), and Regular is a plan.
--
-- Starting a group on Regular: allowed, as `can_start_group()` already reads
-- it — a Regular can open one night a month, which is a group. The owner has
-- not said otherwise; the day they do it is one edit to that function.
-- =============================================================================

-- --- Regular is a plan a grant, a code or a store can give ------------------

alter table entitlement drop constraint entitlement_plan_check;
alter table entitlement
  add constraint entitlement_plan_check check (plan in ('regular', 'pro', 'club'));

alter table promo_code drop constraint promo_code_plan_check;
alter table promo_code
  add constraint promo_code_plan_check check (plan in ('regular', 'pro', 'club'));

-- Club over pro over regular; among equals, the one that lasts longest.
create or replace function my_plan()
returns table (plan text, source text, ends_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(best.plan, 'free'), best.source, best.ends_at
    from (select 1) one
    left join lateral (
      select e.plan, e.source, e.ends_at
        from entitlement e
       where e.user_id = auth.uid()
         and e.revoked_at is null
         and e.starts_at <= now()
         and (e.ends_at is null or e.ends_at > now())
       order by case e.plan when 'club' then 0 when 'pro' then 1 else 2 end,
                e.ends_at desc nulls first
       limit 1
    ) best on true;
$$;

-- --- The host-night ledger ---------------------------------------------------

create table host_night (
  user_id     uuid not null references auth.users (id) on delete cascade,
  session_id  uuid not null references session (id) on delete cascade,
  spent_at    timestamptz not null default now(),
  -- Once per game per person. The unique key is what makes "the same game
  -- coming back costs nothing" true, the same way a webhook's event id does.
  primary key (user_id, session_id)
);

create index host_night_user_idx on host_night (user_id, spent_at desc);

comment on table host_night is
  'A Regular''s host night, spent the first time a game lands on them — opened or passed. One row per person per night, kept for ever.';

alter table host_night enable row level security;

create policy host_night_own_read on host_night
  for select to authenticated
  using (user_id = auth.uid());

grant select on host_night to authenticated;
-- Nobody inserts directly: `pass_night` and the session trigger do, as definer.

-- --- One account's membership --------------------------------------------------
-- The period is the person's own: the live Regular row's `starts_at`, stepped
-- forward a month at a time until it passes now(). Interval arithmetic clamps a
-- 31st to the month's last day, which is what a store does too.

create or replace function membership_of(target_user uuid, target_session uuid default null)
returns table (
  tier                   text,
  host_night_used        boolean,
  host_night_renews_on   timestamptz,
  spent_on_this          boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  best         record;
  period_start timestamptz;
  period_end   timestamptz;
  months       int;
begin
  if target_user is null then
    return query select 'free'::text, false, null::timestamptz, false;
    return;
  end if;

  select e.plan, e.starts_at, e.ends_at into best
    from entitlement e
   where e.user_id = target_user
     and e.revoked_at is null
     and e.starts_at <= now()
     and (e.ends_at is null or e.ends_at > now())
   order by case e.plan when 'club' then 0 when 'pro' then 1 else 2 end,
            e.ends_at desc nulls first
   limit 1;

  if best.plan is null then
    return query select 'free'::text, false, null::timestamptz, false;
    return;
  end if;

  if best.plan in ('pro', 'club') then
    return query select 'full'::text, false, null::timestamptz, false;
    return;
  end if;

  -- Regular. Whole months since the plan started, so the period containing
  -- now() is [start + n months, start + n+1 months).
  months := (extract(year from age(now(), best.starts_at)) * 12
             + extract(month from age(now(), best.starts_at)))::int;
  period_start := best.starts_at + make_interval(months => months);
  if period_start > now() then
    months := months - 1;
    period_start := best.starts_at + make_interval(months => months);
  end if;
  period_end := best.starts_at + make_interval(months => months + 1);
  -- A plan that ends before the period does renews when it ends, if at all.
  if best.ends_at is not null and best.ends_at < period_end then
    period_end := best.ends_at;
  end if;

  return query
    select 'regular'::text,
           exists (select 1 from host_night h
                    where h.user_id = target_user
                      and h.spent_at >= period_start
                      and h.spent_at <  period_end),
           period_end,
           target_session is not null
             and exists (select 1 from host_night h
                          where h.user_id = target_user and h.session_id = target_session);
end;
$$;

revoke execute on function membership_of(uuid, uuid) from public;

-- Spend it, for a Regular, once. A no-op for everybody else and for a game
-- that already landed on them. Callers check `can_take_game` first.
create or replace function spend_host_night(target_user uuid, target_session uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  if (select m.tier from membership_of(target_user, target_session) m) = 'regular' then
    insert into host_night (user_id, session_id)
    values (target_user, target_session)
    on conflict do nothing;
  end if;
end;
$$;

revoke execute on function spend_host_night(uuid, uuid) from public;

-- --- The readers the app calls ------------------------------------------------

create or replace function my_membership(target_session uuid default null)
returns table (
  tier                   text,
  host_night_used        boolean,
  host_night_renews_on   timestamptz,
  spent_on_this          boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select * from membership_of(auth.uid(), target_session);
$$;

grant execute on function my_membership(uuid) to authenticated;

-- The roster's claimed seats, by player id, each with its account's
-- membership — to the book's host and to whoever is recording one of its
-- nights, and nobody else. Asked by id like `seatStatuses` (the phone never
-- learns a book's id). The owner's call (26 September): the admin sees each
-- person's tier at the moment of passing, and nowhere else. A member reading
-- GR4 gets no rows, and the app keeps drawing the seam's placeholder for them.
--
-- The host's own seat may have nobody on it (`claimed_by_user_id` null — B48)
-- and is then not here: the host's phone reads its own plan off
-- `my_membership()` for that row.
create or replace function roster_membership(player_ids uuid[], target_session uuid default null)
returns table (
  player_id              uuid,
  tier                   text,
  host_night_used        boolean,
  host_night_renews_on   timestamptz,
  spent_on_this          boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, m.tier, m.host_night_used, m.host_night_renews_on, m.spent_on_this
    from player p
    cross join lateral membership_of(p.claimed_by_user_id, target_session) m
   where p.id = any (player_ids)
     and p.removed_at is null
     and p.claimed_by_user_id is not null
     and (is_book_host(p.book_id)
          or holds_live_night(p.book_id)
          or (target_session is not null
              and session_book_id(target_session) = p.book_id
              and can_write_session(target_session)));
$$;

grant execute on function roster_membership(uuid[], uuid) to authenticated;

comment on function roster_membership(uuid[], uuid) is
  'Each claimed seat''s tier and host night, by player id, to the host or the phone recording a night of the book. The pass sheet and GR4 read it; a member gets no rows.';

-- --- The check at the top of pass_night ---------------------------------------
-- 0020's function, with the membership check it said would come, and the
-- spend in the same transaction as the move.

create or replace function pass_night(target_session_id uuid, to_player_id uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  book_of   uuid;
  host      uuid;
  receiver  uuid;
  made      uuid;
  m         record;
begin
  if not can_write_session(target_session_id) then
    raise exception 'Only the phone recording this night can pass it on.';
  end if;

  select s.book_id, b.host_user_id into book_of, host
    from session s join book b on b.id = s.book_id
   where s.id = target_session_id;

  select p.claimed_by_user_id into receiver
    from player p
   where p.id = to_player_id
     and p.book_id = book_of
     and p.removed_at is null;

  if not found then
    raise exception 'That person is not in this group.';
  end if;
  if receiver is null then
    raise exception 'That name has no app to send the game to.';
  end if;
  if receiver = auth.uid() then
    raise exception 'The game is already on this phone.';
  end if;

  -- THE MEMBERSHIP CHECK. The sheet refuses these before asking (states 3 and
  -- 5); this is the floor under it, for a phone whose list was stale. ⚠ The
  -- three sentences are mine — the board has no server-refusal state.
  select * into m from membership_of(receiver, target_session_id);
  if m.tier = 'free' then
    raise exception 'That person is on Free and can’t run a game.';
  end if;
  if m.tier = 'regular' and m.host_night_used and not m.spent_on_this then
    raise exception 'That person has used their host night. It comes back on %.',
      to_char(m.host_night_renews_on, 'FMDD Mon');
  end if;

  perform spend_host_night(receiver, target_session_id);

  update night_handover
     set revoked_at = now()
   where session_id = target_session_id
     and redeemed_at is null
     and revoked_at is null;

  perform set_config('poker.handover', 'on', true);
  update session
     set writer_user_id = case when receiver = host then null else receiver end
   where id = target_session_id;
  perform set_config('poker.handover', '', true);

  insert into night_pass (session_id, kind, from_user, to_user, to_player_id)
  values (target_session_id, 'passed', auth.uid(), receiver, to_player_id)
  returning id into made;

  return made;
end;
$$;

comment on function pass_night(uuid, uuid) is
  'Hand the night to a claimed player of its book. Refuses a name with nobody behind it, the caller''s own seat, a Free account, and a Regular whose host night is spent; spends a Regular''s host night as it moves the game.';

-- --- Opening a night spends it too --------------------------------------------
-- The phone gates O1 (states 13–15); this is the floor under that. A session
-- is inserted by the book's host, from the phone's queue, so the account
-- checked is the caller's. Off the API roles (the SQL editor, a test fixture —
-- 0018's `admin_caller_ok` draws the same line) there is nobody to charge and
-- nothing is checked; RLS already refuses the insert to anybody who is not the
-- host.

create or replace function session_open_spends_host_night()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  m record;
begin
  if auth.uid() is null or current_setting('role') not in ('anon', 'authenticated') then
    return new;
  end if;
  select * into m from membership_of(auth.uid(), null);
  if m.tier = 'free' then
    raise exception 'host_night_gate: this account has no plan, and opening a game needs one.';
  end if;
  if m.tier = 'regular' and m.host_night_used then
    raise exception 'host_night_gate: this account''s host night is used until %.',
      to_char(m.host_night_renews_on, 'FMDD Mon');
  end if;
  if m.tier = 'regular' then
    insert into host_night (user_id, session_id) values (auth.uid(), new.id)
    on conflict do nothing;
  end if;
  return new;
end;
$$;

create trigger session_open_host_night
  after insert on session
  for each row execute function session_open_spends_host_night();

-- ===== 0022_tier_names.sql =============================================

-- =============================================================================
-- One set of names: Free, Regular, Full — on the server as on the phone
-- =============================================================================
-- Owner, 27 October: "lets unify them — Free, Regular, Full."
--
-- Until now the server spoke a different language from every screen. 0018
-- stored an account's plan as `pro` or `club`, 0021 added `regular` beside
-- them and translated pro and club into "full" on the way out, and the phone
-- translated again for the Settings row. Two words for one thing is how a
-- grant gets made with the wrong one from the SQL editor, and how a document
-- written next month says "Pro" about somebody every screen calls Full.
--
-- So the stored values become the names: `regular` and `full`. No plan is
-- still the absence of a row, and reads `free`. Every `pro` and `club` row
-- becomes `full` — a rename, not a change of what anybody holds: both already
-- read as Full everywhere since 0021. Nothing is revoked, re-dated or
-- re-sourced; a founder is still a founder.
--
-- `club` meant one thing 0018 never built — a plan for a whole group
-- (`accounts-roadmap.md` Stage 5). If that is ever built it is a new thing
-- with a new name, held on a book rather than a person, and not a fourth
-- value here.
--
-- WHAT CHANGES, in order:
--   1. the two check constraints, and the rows, on `entitlement` and
--      `promo_code`
--   2. `my_plan()` — returns free / regular / full
--   3. `membership_of()` — reads `full` directly
--   4. `grant_founder()` — gives `full`
--   5. `admin_grant()` and `admin_create_promo()` — default to `full`
-- Nothing on the phone reads `pro` or `club` after this; the app moves in the
-- same commit.
-- =============================================================================

-- --- 1. The stored values -------------------------------------------------------

alter table entitlement drop constraint entitlement_plan_check;
update entitlement set plan = 'full' where plan in ('pro', 'club');
alter table entitlement
  add constraint entitlement_plan_check check (plan in ('regular', 'full'));

alter table promo_code drop constraint promo_code_plan_check;
update promo_code set plan = 'full' where plan in ('pro', 'club');
alter table promo_code
  add constraint promo_code_plan_check check (plan in ('regular', 'full'));

-- --- 2. The one reader ------------------------------------------------------------
-- Full over Regular; among equals, the one that lasts longest (forever first).

create or replace function my_plan()
returns table (plan text, source text, ends_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(best.plan, 'free'), best.source, best.ends_at
    from (select 1) one
    left join lateral (
      select e.plan, e.source, e.ends_at
        from entitlement e
       where e.user_id = auth.uid()
         and e.revoked_at is null
         and e.starts_at <= now()
         and (e.ends_at is null or e.ends_at > now())
       order by case e.plan when 'full' then 0 else 1 end,
                e.ends_at desc nulls first
       limit 1
    ) best on true;
$$;

-- --- 3. Membership, with nothing left to translate --------------------------------

create or replace function membership_of(target_user uuid, target_session uuid default null)
returns table (
  tier                   text,
  host_night_used        boolean,
  host_night_renews_on   timestamptz,
  spent_on_this          boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  best         record;
  period_start timestamptz;
  period_end   timestamptz;
  months       int;
begin
  if target_user is null then
    return query select 'free'::text, false, null::timestamptz, false;
    return;
  end if;

  select e.plan, e.starts_at, e.ends_at into best
    from entitlement e
   where e.user_id = target_user
     and e.revoked_at is null
     and e.starts_at <= now()
     and (e.ends_at is null or e.ends_at > now())
   order by case e.plan when 'full' then 0 else 1 end,
            e.ends_at desc nulls first
   limit 1;

  if best.plan is null then
    return query select 'free'::text, false, null::timestamptz, false;
    return;
  end if;

  if best.plan = 'full' then
    return query select 'full'::text, false, null::timestamptz, false;
    return;
  end if;

  -- Regular. Whole months since the plan started, so the period containing
  -- now() is [start + n months, start + n+1 months).
  months := (extract(year from age(now(), best.starts_at)) * 12
             + extract(month from age(now(), best.starts_at)))::int;
  period_start := best.starts_at + make_interval(months => months);
  if period_start > now() then
    months := months - 1;
    period_start := best.starts_at + make_interval(months => months);
  end if;
  period_end := best.starts_at + make_interval(months => months + 1);
  if best.ends_at is not null and best.ends_at < period_end then
    period_end := best.ends_at;
  end if;

  return query
    select 'regular'::text,
           exists (select 1 from host_night h
                    where h.user_id = target_user
                      and h.spent_at >= period_start
                      and h.spent_at <  period_end),
           period_end,
           target_session is not null
             and exists (select 1 from host_night h
                          where h.user_id = target_user and h.session_id = target_session);
end;
$$;

-- --- 4. Founders are Full ---------------------------------------------------------

create or replace function grant_founder(target uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  insert into entitlement (user_id, plan, source, note)
  values (target, 'full', 'founder', 'here before there was a price')
  on conflict (user_id) where source = 'founder' do nothing;
end;
$$;

-- --- 5. The admin's tools default to Full ------------------------------------------

create or replace function admin_grant(
  email text, plan text default 'full', days int default null, note text default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  target  uuid;
  made    uuid;
begin
  if not admin_caller_ok() then
    raise exception 'Only an admin can grant a plan.';
  end if;

  select u.id into target from auth.users u where lower(u.email) = lower(trim(admin_grant.email));
  if target is null then
    raise exception 'No account has the address %.', admin_grant.email;
  end if;

  insert into entitlement (user_id, plan, source, ends_at, granted_by, note)
  values (target, admin_grant.plan, 'grant',
          case when days is null then null else now() + make_interval(days => days) end,
          auth.uid(), admin_grant.note)
  returning id into made;
  return made;
end;
$$;

create or replace function admin_create_promo(
  plan text default 'full', grants_days int default null, max_redemptions int default 1,
  code text default null, days int default null, note text default null)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  made text := upper(trim(coalesce(admin_create_promo.code, new_invite_code())));
begin
  if not admin_caller_ok() then
    raise exception 'Only an admin can make a promo code.';
  end if;
  insert into promo_code (code, plan, grants_days, max_redemptions, expires_at, created_by, note)
  values (made, admin_create_promo.plan, admin_create_promo.grants_days,
          admin_create_promo.max_redemptions,
          case when days is null then null else now() + make_interval(days => days) end,
          auth.uid(), admin_create_promo.note);
  return made;
end;
$$;

-- --- And nothing left behind ------------------------------------------------------

do $$
begin
  if exists (select 1 from entitlement where plan not in ('regular', 'full'))
     or exists (select 1 from promo_code where plan not in ('regular', 'full')) then
    raise exception '0022: a plan row still carries an old name';
  end if;
end;
$$;

-- ===== 0023_keep_awake.sql =============================================

-- =============================================================================
-- Keep awake — one row the daily workflow writes, so the project is not idle
-- =============================================================================
-- Owner, 4 November: Supabase emailed that eciozeeqywpgqlxqmprl "has not seen
-- sufficient activity for more than 7 days" and is scheduled to be paused.
--
-- `.github/workflows/keep-awake.yml` had run every day since 26 September and
-- passed every time. What it did was read `book` with the public key and no
-- sign-in, which row-level security answers with an empty list. Whatever
-- Supabase counts as activity, that did not count. Its heuristic is not
-- published, so this does the least ambiguous thing a client can do: a write.
--
-- WHAT IT ADDS:
--   * `keep_awake`, a table of exactly one row — when the last beat landed and
--     how many there have been. RLS on, no policies: nobody reads it through
--     the API, and the state check's row 91 stays true.
--   * `keep_awake()`, which upserts that row and returns the time. Security
--     definer, so the anon key can call it without being able to touch the
--     table. It takes no argument, so the most a stranger with the public key
--     can do is move one timestamp — and the public key is in every copy of
--     the app already.
--
-- Not money, not the ledger, nothing the phone reads. If it is never applied
-- the workflow falls back to the old read and says so in its log.
-- =============================================================================

create table keep_awake (
  id     smallint    primary key default 1 check (id = 1),
  at     timestamptz not null default now(),
  beats  bigint      not null default 1
);

alter table keep_awake enable row level security;
-- Supabase's default privileges grant anon and authenticated everything on a
-- new public table; RLS would then answer them nothing, but there is no reason
-- for them to hold the grant at all.
revoke all on keep_awake from anon, authenticated;

create or replace function keep_awake()
returns timestamptz
language sql
volatile
security definer
set search_path = public
as $$
  insert into keep_awake (id, at, beats) values (1, now(), 1)
  on conflict (id) do update set at = now(), beats = keep_awake.beats + 1
  returning at;
$$;

revoke execute on function keep_awake() from public;
grant execute on function keep_awake() to anon, authenticated;

-- ===== 0024_delete_account.sql =============================================

-- =============================================================================
-- Deleting an account — the person leaves, the record stays
-- =============================================================================
-- App Review refuses an app that creates accounts and cannot delete them
-- (5.1.1 (v); `docs/app-store-launch.md` A1). The mechanics were worked out in
-- `docs/design-request-account-deletion.md` against 0020; this file is them,
-- against 0023. B107 in `docs/bugs.md` is the fault it closes.
--
-- THE RULE. Deleting an account removes the person — their email, their
-- sign-in, every link from their user id to a seat, a grant, a plan. It never
-- removes a figure from a night somebody else played in. The one exception is
-- a group nobody else is in: a private ledger with no other reader goes with
-- its owner.
--
-- WHAT IT ADDS:
--
--   account_deletion_plan()   what deleting would do, for the caller, as one
--                             jsonb — the sheet reads this before the hold, so
--                             it can name every group and what happens to it.
--                             Changes nothing.
--   delete_my_account()       does it. Keyed on auth.uid() and nothing else:
--                             nobody deletes anybody but themselves. Returns
--                             the same shape, with `deleted: true`, or a
--                             refusal naming the night that is running.
--   release_seat()            the one write that turns a claimed seat back into
--                             a name. Internal: deletion calls it for every seat
--                             the person holds, and B57's "Remove from the
--                             group" is meant to be its second caller — one
--                             write, two callers, never a third copy.
--
-- WHAT IT CHANGES — eight things, each of which made a delete fail or lose a
-- record somebody else needs. The design doc found five; the other three are
-- marked ✱ and B107 says how they were found.
--
--   1. book.host_user_id             nullable. A group with members is CLOSED
--                                    and kept with no host. A new check says
--                                    only a closed group may have none.
--                                    `restrict` stays: nothing but this
--                                    function may empty it.
--   2. player_invite.created_by      nullable, `set null`.
--   3. settlement.discrepancy_confirmed_by   `set null`, and ✱ the check that
--                                    says a shortfall has a signer now allows
--                                    a signer whose account is gone.
--   4. player_invite.claimed_by      the claim stays whole unless the claimant
--   5. night_handover.redeemed_by    is gone: same guard as 3.
--   6. night_pass.from_user/to_user  nullable, `set null` — was `cascade`,
--      night_late_change.from_user   which deleted the row that says "passed
--      night_handover.created_by     to Lena at 23:10" and, for the handover,
--                                    the redeemer's membership with it.
--   7. ✱ session_writer_guard        lets the foreign key's own `set null`
--                                    through, inside this function only.
--   8. ✱ ledger_entry_no_delete      lets the cascade of a group deleted with
--                                    its host through, inside this function
--                                    only. Nothing else may delete a ledger row.
--
-- NOT HERE: handing a group to somebody before leaving (not built, and
-- deletion does not wait for it); cancelling an App Store subscription (only
-- Apple can — the plan says when the account has one, so the sheet can say so).
-- =============================================================================

-- =============================================================================
-- 1. A group with no host is a closed group
-- =============================================================================

alter table book alter column host_user_id drop not null;

alter table book
  add constraint book_hostless_is_closed
  check (host_user_id is not null or status = 'closed');

comment on column book.host_user_id is
  'Who runs the group. Null only on a closed group whose host deleted their account while other people had seats in it (0024): kept, read-only, for its members.';

-- =============================================================================
-- 2–5. A record that names a person keeps its shape when the person goes
-- =============================================================================
-- Three checks say "both facts or neither": a claim has a time and a claimant,
-- a redeemed code has a time and a redeemer, a shortfall has a time and a
-- signer. `set null` on the person breaks every one of them. The rule each
-- check was guarding is that nobody writes the time WITHOUT the person — so
-- that is what stays forbidden. A row may lose its person only when the
-- account behind it no longer exists, which is the foreign key acting, never
-- a client.

create or replace function person_stays_unless_gone()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  at_col text := tg_argv[0];
  by_col text := tg_argv[1];
  new_at text := to_jsonb(new) ->> at_col;
  new_by text := to_jsonb(new) ->> by_col;
  old_by text;
begin
  if new_at is null or new_by is not null then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    old_by := to_jsonb(old) ->> by_col;
    -- Emptied just now, by the foreign key, because the account is gone.
    if old_by is not null
       and not exists (select 1 from auth.users u where u.id = old_by::uuid) then
      return new;
    end if;
    -- Emptied earlier and left as it was: some other column of the row is
    -- changing (another person on it is being deleted, say).
    if old_by is null and (to_jsonb(old) ->> at_col) is not distinct from new_at then
      return new;
    end if;
  end if;

  raise exception '%.% is set, so %.% must be too — it may be emptied only when that account has been deleted.',
    tg_table_name, at_col, tg_table_name, by_col;
end;
$$;

comment on function person_stays_unless_gone() is
  'Guard for a time-and-person pair: the person may be null with the time set only after the account was deleted (0024).';

-- 2. Who issued an invite
alter table player_invite alter column created_by drop not null;
alter table player_invite drop constraint player_invite_created_by_fkey;
alter table player_invite
  add constraint player_invite_created_by_fkey
  foreign key (created_by) references auth.users (id) on delete set null;

-- 4. Who claimed it
alter table player_invite drop constraint player_invite_claim_is_whole;
alter table player_invite
  add constraint player_invite_claim_is_whole
  check (claimed_by is null or claimed_at is not null);

create trigger player_invite_claimant_stays
  before insert or update on player_invite
  for each row execute function person_stays_unless_gone('claimed_at', 'claimed_by');

-- 5. Who redeemed a handover code, and who minted it
alter table night_handover drop constraint night_handover_redeemed_whole;
alter table night_handover
  add constraint night_handover_redeemed_whole
  check (redeemed_by is null or redeemed_at is not null);

create trigger night_handover_redeemer_stays
  before insert or update on night_handover
  for each row execute function person_stays_unless_gone('redeemed_at', 'redeemed_by');

alter table night_handover alter column created_by drop not null;
alter table night_handover drop constraint night_handover_created_by_fkey;
alter table night_handover
  add constraint night_handover_created_by_fkey
  foreign key (created_by) references auth.users (id) on delete set null;

-- 3. Who signed for a shortfall
alter table settlement drop constraint settlement_discrepancy_confirmed_by_fkey;
alter table settlement
  add constraint settlement_discrepancy_confirmed_by_fkey
  foreign key (discrepancy_confirmed_by) references auth.users (id) on delete set null;

alter table settlement drop constraint settlement_discrepancy_is_confirmed;
alter table settlement
  add constraint settlement_discrepancy_is_confirmed check (
    (discrepancy_amount = 0
      and discrepancy_confirmed_by is null
      and discrepancy_confirmed_at is null)
    or
    (discrepancy_amount <> 0
      and discrepancy_confirmed_at is not null)
  );

-- The signer half of the old check, now a guard: a shortfall is never STORED
-- without a signer. It can only lose one, to a deleted account.
create trigger settlement_signer_stays
  before insert or update on settlement
  for each row execute function person_stays_unless_gone('discrepancy_confirmed_at', 'discrepancy_confirmed_by');

-- =============================================================================
-- 6. Who passed a night, to whom, and who handed in a late change
-- =============================================================================
-- Were `cascade`: deleting Lena deleted "passed to Lena at 23:10" out of a
-- night's feed, and deleted Lena's waiting late changes before the recording
-- phone had decided them. The row stays; the person is a gap. Every function
-- that reads these compares to auth.uid(), and null equals nobody.

alter table night_pass alter column from_user drop not null;
alter table night_pass alter column to_user drop not null;
alter table night_pass drop constraint night_pass_from_user_fkey;
alter table night_pass drop constraint night_pass_to_user_fkey;
alter table night_pass
  add constraint night_pass_from_user_fkey
  foreign key (from_user) references auth.users (id) on delete set null,
  add constraint night_pass_to_user_fkey
  foreign key (to_user) references auth.users (id) on delete set null;

alter table night_late_change alter column from_user drop not null;
alter table night_late_change drop constraint night_late_change_from_user_fkey;
alter table night_late_change
  add constraint night_late_change_from_user_fkey
  foreign key (from_user) references auth.users (id) on delete set null;

-- =============================================================================
-- 8. The append-only ledger, and the one delete it allows
-- =============================================================================
-- Unchanged for everybody, always, except inside delete_my_account() erasing a
-- group nobody else was in — where the whole group goes, every row of it, and
-- a ledger row left behind would belong to a night that no longer exists.
-- `poker.erasing` is transaction-local and set only there, the same way
-- `poker.handover` is set only inside the handover functions. Updates are
-- never allowed.

create or replace function ledger_entry_is_append_only()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' and coalesce(current_setting('poker.erasing', true), '') = 'on' then
    return null;
  end if;
  raise exception
    'ledger_entry is append-only: % is not permitted. Insert a correction or void entry instead.',
    tg_op;
end;
$$;

-- =============================================================================
-- The seat, released — one write, two callers
-- =============================================================================
-- What Reset already does to a claimed seat (0012): an unspent code dies, the
-- binding is released, the ledger is untouched. Not granted to anybody: it
-- checks nothing, and its callers are the ones that decide who may.

create or replace function release_seat(target_player_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  update player_invite
     set revoked_at = now()
   where player_id = target_player_id
     and claimed_at is null
     and revoked_at is null;

  update player
     set claimed_by_user_id = null
   where id = target_player_id
     and claimed_by_user_id is not null;
end;
$$;

revoke execute on function release_seat(uuid) from public;

comment on function release_seat(uuid) is
  'Turn a claimed seat back into a name: retire its unspent code, release the binding, leave every night on it. Called by delete_my_account(); meant for B57''s removal too. Not callable from the API.';

-- =============================================================================
-- What deleting would do — read by the sheet, and by the delete itself
-- =============================================================================
-- One answer, so the sheet cannot describe a different deletion from the one
-- that happens. For a given account:
--
--   running   the first night that stops it: an unsettled night this account
--             records, or one in a group it hosts (somebody it passed the game
--             to is recording). Null when nothing does.
--   groups    every group it hosts, each `deleted` or `closed`. Closed when
--             anybody else is in it: holds a seat, redeemed a handover code,
--             was passed a night, or watches over a share link still live.
--   seats     every seat it holds in somebody else's group, with the group
--             and that group's host's name for it.
--   store_subscription   whether a plan came from Apple or Google — deleting
--             does not stop the store charging, and the sheet has to say so.

create or replace function deletion_plan_for(target uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with hosted as (
    select b.id, b.group_name, b.created_at,
           (
             exists (select 1 from player p
                      where p.book_id = b.id
                        and p.claimed_by_user_id is not null
                        and p.claimed_by_user_id <> target)
             or exists (select 1 from night_handover h
                          join session s on s.id = h.session_id
                         where s.book_id = b.id
                           and h.redeemed_by is not null
                           and h.redeemed_by <> target)
             or exists (select 1 from night_pass np
                          join session s on s.id = np.session_id
                         where s.book_id = b.id
                           and np.to_user is not null
                           and np.to_user <> target)
             or exists (select 1 from share_grant g
                          join session s on s.id = g.session_id
                         where s.book_id = b.id
                           and g.revoked_at is null
                           and g.user_id <> target)
           ) as others_in_it,
           (select count(distinct p.claimed_by_user_id)
              from player p
             where p.book_id = b.id
               and p.claimed_by_user_id is not null
               and p.claimed_by_user_id <> target) as members
      from book b
     where b.host_user_id = target
  ),
  seats as (
    select p.id as player_id, p.display_name, b.id as book_id, b.group_name,
           (select hp.display_name from player hp
             where hp.book_id = b.id and hp.claimed_by_user_id = b.host_user_id
             order by hp.created_at limit 1) as host_name
      from player p
      join book b on b.id = p.book_id
     where p.claimed_by_user_id = target
       and b.host_user_id is distinct from target
  ),
  running as (
    select s.id as session_id, b.id as book_id, b.group_name, s.started_at
      from session s
      join book b on b.id = s.book_id
     where s.status <> 'settled'
       and (coalesce(s.writer_user_id, b.host_user_id) = target
            or b.host_user_id = target)
     order by s.started_at desc
     limit 1
  )
  select jsonb_build_object(
    'running', (select to_jsonb(r) from running r),
    'groups', coalesce((
      select jsonb_agg(jsonb_build_object(
               'book_id', h.id,
               'group_name', h.group_name,
               'outcome', case when h.others_in_it then 'closed' else 'deleted' end,
               'members', h.members)
             order by h.created_at)
        from hosted h), '[]'::jsonb),
    'seats', coalesce((
      select jsonb_agg(jsonb_build_object(
               'player_id', st.player_id,
               'display_name', st.display_name,
               'book_id', st.book_id,
               'group_name', st.group_name,
               'host_name', st.host_name)
             order by st.group_name)
        from seats st), '[]'::jsonb),
    'store_subscription', exists (
      select 1 from entitlement e
       where e.user_id = target
         and e.source in ('apple', 'google')
         and e.revoked_at is null
         and (e.ends_at is null or e.ends_at > now()))
  );
$$;

revoke execute on function deletion_plan_for(uuid) from public;

create or replace function account_deletion_plan()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case when auth.uid() is null then null
              else deletion_plan_for(auth.uid()) end;
$$;

comment on function account_deletion_plan() is
  'What deleting the caller''s account would do, without doing it: the night that would stop it, each group it hosts (deleted or closed), each seat it holds elsewhere, and whether a store subscription would go on charging.';

-- =============================================================================
-- Delete my account
-- =============================================================================
-- In order, inside one transaction — it all happens or none of it does:
--
--   1. Refuse while a game is running on the account. Finite: settle the
--      night, or take it back and settle it. Returned, not raised, so the
--      sheet can name the night.
--   2. Every seat held in somebody else's group becomes a name again.
--   3. Every hosted group is deleted (nobody else in it) or closed and kept
--      with no host (anybody else is).
--   4. Invites and handover codes this account issued and nobody spent die.
--   5. `delete from auth.users`. Supabase cascades its own tables — identities,
--      sessions, refresh tokens. Here: entitlement, promo_redemption,
--      app_admin, share_grant and host_night go; billing_event, every
--      hand-off and late change, and every claim keep their row with the
--      person emptied. No service_role key anywhere.
--
-- The phone does the rest: forgets the session, drops its SQLite, starts over.

create or replace function delete_my_account()
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, auth
as $$
declare
  me     uuid := auth.uid();
  plan   jsonb;
  g      jsonb;
  s      jsonb;
begin
  if me is null then
    raise exception 'Not signed in.';
  end if;

  -- Hold every group this account hosts while it is decided, so a member
  -- claiming a seat in the same instant cannot land in a group being deleted.
  perform 1 from book where host_user_id = me for update;

  plan := deletion_plan_for(me);

  -- 1. A game is running.
  if plan -> 'running' is not null and jsonb_typeof(plan -> 'running') = 'object' then
    return plan || jsonb_build_object('deleted', false, 'refused', 'game_running');
  end if;

  -- 2. Seats elsewhere.
  for s in select * from jsonb_array_elements(plan -> 'seats') loop
    perform release_seat((s ->> 'player_id')::uuid);
  end loop;

  -- 3. Hosted groups.
  for g in select * from jsonb_array_elements(plan -> 'groups') loop
    if g ->> 'outcome' = 'deleted' then
      -- In dependency order, because several tables point at `player` with
      -- `restrict` and a single cascade from `book` reaches them in no
      -- promised order. The ledger rows go with their nights.
      perform set_config('poker.erasing', 'on', true);
      delete from session    where book_id = (g ->> 'book_id')::uuid;
      delete from money_rule where book_id = (g ->> 'book_id')::uuid;
      delete from player     where book_id = (g ->> 'book_id')::uuid;
      delete from book       where id      = (g ->> 'book_id')::uuid;
      perform set_config('poker.erasing', '', true);
    else
      -- The host's own seat in it, if they claimed one, becomes a name too.
      perform release_seat(p.id)
         from player p
        where p.book_id = (g ->> 'book_id')::uuid
          and p.claimed_by_user_id = me;

      update book
         set status       = 'closed',
             closed_at    = coalesce(closed_at, now()),
             host_user_id = null
       where id = (g ->> 'book_id')::uuid;
    end if;
  end loop;

  -- 4. Codes this account issued that nobody spent.
  update player_invite
     set revoked_at = now()
   where created_by = me and claimed_at is null and revoked_at is null;

  update night_handover
     set revoked_at = now()
   where created_by = me and redeemed_at is null and revoked_at is null;

  -- 5. The account. A settled night this account was passed has it as
  -- `writer_user_id`; the foreign key empties that, and the writer guard lets
  -- the foreign key through only while this flag is on.
  perform set_config('poker.handover', 'on', true);
  delete from auth.users where id = me;
  perform set_config('poker.handover', '', true);

  return plan || jsonb_build_object('deleted', true);
end;
$$;

revoke execute on function delete_my_account() from public;
revoke execute on function account_deletion_plan() from public;
grant execute on function delete_my_account() to authenticated;
grant execute on function account_deletion_plan() to authenticated;

comment on function delete_my_account() is
  'Delete the caller''s account, and only the caller''s. Refuses while a game is running on it; otherwise releases every seat, deletes each hosted group nobody else is in, closes and keeps each one somebody is, and deletes the auth user. Returns the plan it carried out — B107.';

-- ===== 0025_names_stay.sql =============================================

-- =============================================================================
-- A hand-off keeps the name the admin typed, after the account is gone
-- =============================================================================
-- Owner, 28 September, and again 9 November: when somebody deletes their
-- account, their seat keeps its name AS THE ADMIN TYPED IT. The person never
-- gave us that name, and the group's record only balances with every seat in
-- it. 0024 does that for the seat and every figure on it.
--
-- It did not do it for two records that name a person by ACCOUNT rather than
-- by seat: who passed a night to whom (`night_pass`), and whose phone a late
-- change came from (`night_late_change`). Their names were looked up through
-- the account's claimed seat, and after a delete there is neither — so
-- "Marek passed the game to Lena at 23:10" would have lost Lena, and the
-- review sheet titled "From Lena's phone" would have lost its title. The design
-- doc proposed a new string for that, "a former member". This is the answer
-- that needs no new string: each row remembers the SEAT as well as the account,
-- and the name is read off the seat — the name the admin typed, the same one
-- every other screen shows for that night.
--
-- WHAT IT ADDS:
--   night_pass.from_player_id           the seat the night came from
--                                       (`to_player_id` exists since 0020)
--   night_late_change.from_player_id    the seat of the phone that handed it in
--   a trigger on each that fills the seat from the account on insert, so no
--   function that writes these rows has to change
--   a backfill of every row already there
--
-- WHAT IT CHANGES: night_role, my_passes, names_in_night (for rows that still
-- name an account) and late_change_sources read the seat's name first, and the
-- account's only when the row has no seat. A row whose person was deleted has
-- no account and still has its seat.
-- =============================================================================

alter table night_pass
  add column from_player_id uuid references player (id) on delete set null;

alter table night_late_change
  add column from_player_id uuid references player (id) on delete set null;

comment on column night_pass.from_player_id is
  'The seat the night came from, when the account that held it had one. Read for the name, which outlives the account (0025).';
comment on column night_late_change.from_player_id is
  'The seat of the phone that handed this in. Read for "From Lena''s phone", which outlives the account (0025).';

-- --- The seat behind an account, in one book ---------------------------------
-- The same lookup `name_in_book` makes, returning the row instead of the word.

create or replace function seat_in_book(target_book_id uuid, target_user uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select p.id
    from player p
   where p.book_id = target_book_id
     and p.claimed_by_user_id = target_user
   order by p.created_at
   limit 1;
$$;

revoke execute on function seat_in_book(uuid, uuid) from public;

-- --- Filled on the way in -----------------------------------------------------

create or replace function night_pass_remembers_seats()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  b uuid := session_book_id(new.session_id);
begin
  if new.from_player_id is null and new.from_user is not null then
    new.from_player_id := seat_in_book(b, new.from_user);
  end if;
  if new.to_player_id is null and new.to_user is not null then
    new.to_player_id := seat_in_book(b, new.to_user);
  end if;
  return new;
end;
$$;

create trigger night_pass_seats
  before insert on night_pass
  for each row execute function night_pass_remembers_seats();

create or replace function late_change_remembers_seat()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.from_player_id is null and new.from_user is not null then
    new.from_player_id := seat_in_book(session_book_id(new.session_id), new.from_user);
  end if;
  return new;
end;
$$;

create trigger night_late_change_seat
  before insert on night_late_change
  for each row execute function late_change_remembers_seat();

-- --- Every row already there --------------------------------------------------

update night_pass p
   set from_player_id = seat_in_book(s.book_id, p.from_user)
  from session s
 where s.id = p.session_id
   and p.from_player_id is null
   and p.from_user is not null;

update night_pass p
   set to_player_id = seat_in_book(s.book_id, p.to_user)
  from session s
 where s.id = p.session_id
   and p.to_player_id is null
   and p.to_user is not null;

update night_late_change c
   set from_player_id = seat_in_book(s.book_id, c.from_user)
  from session s
 where s.id = c.session_id
   and c.from_player_id is null
   and c.from_user is not null;

-- --- The name of a seat, falling back to the account --------------------------

create or replace function seat_or_account_name(target_book_id uuid, seat uuid, target_user uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select p.display_name from player p where p.id = seat and p.book_id = target_book_id),
    name_in_book(target_book_id, target_user)
  );
$$;

revoke execute on function seat_or_account_name(uuid, uuid, uuid) from public;

-- --- The readers --------------------------------------------------------------
-- Each as 0020 wrote it, with the name read off the seat first.

create or replace function night_role(target_session_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
           'yours', can_write_session(s.id),
           'host',  is_book_host(s.book_id),
           'book',  s.book_id,
           'recorder', name_in_book(s.book_id, coalesce(s.writer_user_id, b.host_user_id)),
           'recorder_user', coalesce(s.writer_user_id, b.host_user_id),
           'last', (
             select jsonb_build_object(
                      'id', p.id,
                      'kind', p.kind,
                      'from_user', p.from_user,
                      'to_user', p.to_user,
                      'from_name', seat_or_account_name(s.book_id, p.from_player_id, p.from_user),
                      'to_name', seat_or_account_name(s.book_id, p.to_player_id, p.to_user),
                      'at', p.passed_at,
                      'opened', p.opened_at is not null
                    )
               from night_pass p
              where p.session_id = s.id
              order by p.passed_at desc
              limit 1
           )
         )
    from session s
    join book b on b.id = s.book_id
   where s.id = target_session_id
     and (is_book_host(s.book_id)
          or is_book_member(s.book_id)
          or s.writer_user_id = auth.uid()
          or can_read_session(s.id));
$$;

create or replace function my_passes(since interval default interval '7 days')
returns table (
  id          uuid,
  session_id  uuid,
  book_id     uuid,
  kind        text,
  from_user   uuid,
  to_user     uuid,
  from_name   text,
  to_name     text,
  passed_at   timestamptz,
  opened      boolean,
  mine_now    boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id,
         p.session_id,
         s.book_id,
         p.kind,
         p.from_user,
         p.to_user,
         seat_or_account_name(s.book_id, p.from_player_id, p.from_user),
         seat_or_account_name(s.book_id, p.to_player_id, p.to_user),
         p.passed_at,
         p.opened_at is not null,
         can_write_session(p.session_id)
    from night_pass p
    join session s on s.id = p.session_id
   where (p.to_user = auth.uid() or p.from_user = auth.uid())
     and p.passed_at > now() - since
   order by p.passed_at asc;
$$;

-- Whose phone each late change came from. Keyed by account, as the review
-- sheet groups them; a deleted account is the null key, named by its seat.
create or replace function late_change_sources(target_session_id uuid)
returns table (user_id uuid, name text)
language sql
stable
security definer
set search_path = public
as $$
  select c.from_user,
         min(seat_or_account_name(session_book_id(target_session_id), c.from_player_id, c.from_user))
    from night_late_change c
   where c.session_id = target_session_id
     and (can_write_session(target_session_id)
          or is_book_host(session_book_id(target_session_id)))
   group by c.from_user;
$$;

-- --- The watcher's feed -------------------------------------------------------
-- A watcher reads `night_pass` straight from the table. It already reads every
-- name on the night's roster (`player_watcher_read`), so `watchNight.ts` names
-- a hand-off by its seat columns from that list, and asks `names_in_night`
-- only for a row that has no seat. Nothing to add here.

-- ===== 0026_close_internal_functions.sql =============================================

-- =============================================================================
-- The functions 0024 and 0025 meant to keep private, kept private on Supabase
-- =============================================================================
-- B108. 0024 and 0025 closed their internal functions with
-- `revoke execute … from public`, which is enough on a bare Postgres and NOT
-- enough on Supabase: a Supabase project's default privileges grant EXECUTE on
-- every new function in `public` to `anon` and `authenticated` by name, and a
-- revoke from PUBLIC leaves those two grants standing. Applied on 9 November,
-- the live project let anybody holding the app's public key call
-- `release_seat` — unclaim any seat in any group — and `deletion_plan_for` —
-- read any account's groups and seats by its id. Closed the same session,
-- minutes after 0024 went in; nothing had called them.
--
-- `db:verify` could not see it, because its Postgres had no such default. The
-- shim (`00_supabase_shim.sql`) now sets the same default privileges Supabase
-- does, and `16_delete_account.sql` asserts that `anon` and `authenticated`
-- cannot execute any of these.
--
-- delete_my_account and account_deletion_plan stay callable by
-- `authenticated` — every signed-in phone, anonymous ones included — and are
-- closed to `anon`, which is a request with no account at all.
-- =============================================================================

revoke execute on function release_seat(uuid)                     from public, anon, authenticated;
revoke execute on function deletion_plan_for(uuid)                from public, anon, authenticated;
revoke execute on function seat_in_book(uuid, uuid)               from public, anon, authenticated;
revoke execute on function seat_or_account_name(uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function person_stays_unless_gone()             from public, anon, authenticated;
revoke execute on function delete_my_account()                    from anon;
revoke execute on function account_deletion_plan()                from anon;

-- ===== 0027_close_grant_founder.sql =============================================

-- =============================================================================
-- grant_founder closed to the API (B108, the part 0026 left open)
-- =============================================================================
-- 0018 closed `grant_founder` with `revoke execute … from public`. On Supabase
-- that leaves the default grants to `anon` and `authenticated` standing (B108),
-- so on 9 November anybody with the app's public key could give any account —
-- their own anonymous one included — a Full plan for ever, which is the gate on
-- starting a group. Owner, 9 November: close it.
--
-- Nothing in the app calls it. Its one caller is the dashboard-invite trigger
-- (`founder_on_dashboard_invite`, security definer), which runs as the
-- function's owner and keeps working.
-- =============================================================================

revoke execute on function grant_founder(uuid) from public, anon, authenticated;

-- ===== 0028_invite_is_free.sql =============================================

-- =============================================================================
-- A dashboard invite makes an account, not a founder
-- =============================================================================
-- Owner, 9 November: somebody invited from the Supabase dashboard gets the
-- default tariff — Free — and the owner gives friends their upgrades by hand.
--
-- Until now 0018's trigger `auth_user_dashboard_invite` made every invited
-- address a founder: Full (`pro` before 0022) for ever, which is the right to
-- start a group of their own. That was the right default on 25 September, when
-- an invite was the only way in and everybody invited was a host. It is not
-- the right default now that an invite is how a friend gets an account to
-- claim a seat with.
--
-- WHAT CHANGES: the trigger and its function go. Nothing else.
-- WHAT DOES NOT: every founder plan already given stays exactly as it is —
-- this only stops new ones. `grant_founder` stays, closed to the API (0027),
-- for the SQL editor. Upgrades are what they were in 0018:
--
--   select admin_grant('friend@example.com');                  -- Full, for ever
--   select admin_grant('friend@example.com', 'regular', 365);  -- once 0021 is on
--   select admin_revoke('<entitlement id>', 'why');
--
-- (On a project without 0022, Full is still spelled `pro` — `admin_grant`'s
-- default there already is.)
-- =============================================================================

drop trigger if exists auth_user_dashboard_invite on auth.users;
drop function if exists founder_on_dashboard_invite();

-- ===== 0029_names.sql =============================================

-- =============================================================================
-- Every group's admin has a name — B48, and the account's own name
-- =============================================================================
-- Owner, 9 November: an email account is asked "Your name" the first time it
-- signs in — by an invite or with a promo code — and it is required. And the
-- admin of a group must never read as a blank: not on the invite screen ("Andro
-- added you as Petr"), not under a past night ("kept by Andro"), not on the
-- delete-account sheet.
--
-- Until now it read as a blank EVERYWHERE, not in a corner case. B48: nothing
-- ever bound the admin's own seat to their account, so every lookup of "the
-- host's seat" — `name_in_book(book, host)`, `preview_player_invite` — found
-- nothing, on every group. On the live project on 9 November: one group, seven
-- seats, none of them the admin's as far as the server knew.
--
-- THE GUARANTEE, in three parts:
--
--   1. Only an email account can run a group (`is_book_host` refuses an
--      anonymous caller; 0018 refuses a group to an account with no plan).
--   2. Every email account has a name — `profile`, asked for at first sign-in.
--      The database cannot refuse the ACCOUNT for having none: a dashboard
--      invite makes it before the person has opened the app. The app refuses to
--      go past sign-in without one; the server-side gate (a group cannot be
--      started without a name) is the next step, switched on once the app can
--      ask — before then it would stop the owner's own phone.
--   3. The admin's name is their SEAT in the group (as they typed it for
--      themselves), and their account name only when they hold no seat in it —
--      an admin who runs the game without playing.
--
-- So, once the app asks: an admin's name is never blank.
--
-- WHAT IT ADDS:
--   profile             one row per account that has told us its name
--   set_my_name(name)   an email account sets or changes its own name
--   my_name()           this account's name, or null
--   bind_my_seat(id)    the admin binds their own seat in their own group — B48.
--                       The phone knows which roster row is the admin's; the
--                       server checks it is the caller's group and a free seat.
--
-- WHAT IT CHANGES:
--   name_in_book        falls back to the account's name for the group's ADMIN
--                       only — never for anybody else, so a member is still
--                       known by the name the admin typed and nothing more
--   preview_player_invite   names the admin through name_in_book
--   deletion_plan_for   the same, for the delete-account sheet
--
-- NOT HERE: a player changing their own seat's name. Owner, 9 November: they
-- should be able to, and it is in the design request with the rule it must keep
-- — deletion puts the admin's original back — because it needs a board, and
-- the sync has to stop the admin's phone writing over it.
-- =============================================================================

create table profile (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  name        text not null,
  updated_at  timestamptz not null default now(),
  constraint profile_name_is_a_name
    check (length(btrim(name)) between 1 and 40 and name = btrim(name))
);

comment on table profile is
  'An account''s own name, asked for at first sign-in (owner, 9 November). Read for a group''s admin when they hold no seat in it; never shown in place of a seat''s name.';

alter table profile enable row level security;

create policy profile_own_read on profile
  for select to authenticated
  using (user_id = auth.uid());

grant select on profile to authenticated;

-- --- Set it, read it ---------------------------------------------------------

create or replace function set_my_name(name text)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  clean text := btrim(regexp_replace(coalesce(name, ''), '\s+', ' ', 'g'));
begin
  if auth.uid() is null then
    raise exception 'Not signed in.';
  end if;
  if is_anonymous_caller() then
    raise exception 'A name belongs to an account with an email.';
  end if;
  if length(clean) = 0 then
    raise exception 'A name cannot be empty.';
  end if;
  if length(clean) > 40 then
    raise exception 'A name is at most 40 characters.';
  end if;

  insert into profile (user_id, name) values (auth.uid(), clean)
  on conflict (user_id) do update set name = excluded.name, updated_at = now();

  return clean;
end;
$$;

create or replace function my_name()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select p.name from profile p where p.user_id = auth.uid();
$$;

revoke execute on function set_my_name(text) from public, anon;
revoke execute on function my_name()         from public, anon;
grant  execute on function set_my_name(text) to authenticated;
grant  execute on function my_name()         to authenticated;

-- --- B48: the admin's own seat is theirs -------------------------------------
-- True when the seat is now the caller's. False, changing nothing, when it is
-- not theirs to take: not their group, somebody else's claimed seat, or they
-- already hold another seat in this group. Never raises for those — the phone
-- calls it on every sync of the admin row and a "no" is an ordinary answer.

create or replace function bind_my_seat(target_player_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  me      uuid := auth.uid();
  b       uuid;
  holder  uuid;
begin
  if me is null or is_anonymous_caller() then
    return false;
  end if;

  select p.book_id, p.claimed_by_user_id into b, holder
    from player p where p.id = target_player_id
    for update;

  if b is null or not is_book_host(b) then
    return false;
  end if;
  if holder = me then
    return true;
  end if;
  if holder is not null then
    return false;
  end if;
  if exists (select 1 from player p
              where p.book_id = b and p.claimed_by_user_id = me) then
    return false;
  end if;

  -- Any code still out for this seat dies: it is somebody's now.
  update player_invite
     set revoked_at = now()
   where player_id = target_player_id and claimed_at is null and revoked_at is null;

  update player set claimed_by_user_id = me where id = target_player_id;
  return true;
end;
$$;

revoke execute on function bind_my_seat(uuid) from public, anon;
grant  execute on function bind_my_seat(uuid) to authenticated;

comment on function bind_my_seat(uuid) is
  'The admin binds their own seat in their own group, so the group knows its admin by name — B48. False, changing nothing, for anything else.';

-- --- The admin's name: their seat, else their account -------------------------

create or replace function name_in_book(target_book_id uuid, target_user uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select p.display_name
       from player p
      where p.book_id = target_book_id
        and p.claimed_by_user_id = target_user
      order by p.created_at
      limit 1),
    -- Only for the group's admin. Anybody else is known in a group by the seat
    -- the admin typed for them, or not at all.
    (select pr.name
       from profile pr
       join book b on b.id = target_book_id and b.host_user_id = pr.user_id
      where pr.user_id = target_user)
  );
$$;

create or replace function preview_player_invite(code text)
returns table (player_name text, group_name text, host_name text)
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  started timestamptz := clock_timestamp();
  hit     boolean := false;
begin
  for player_name, group_name, host_name in
    select p.display_name,
           b.group_name,
           name_in_book(b.id, b.host_user_id)
    from player_invite i
    join player p on p.id = i.player_id
    join book b on b.id = i.book_id
    where upper(trim(i.code)) = upper(trim(preview_player_invite.code))
      and i.claimed_at is null
      and i.revoked_at is null
      and i.expires_at > now()
  loop
    hit := true;
    return next;
  end loop;

  if not hit then
    perform pad_refusal(started);
  end if;
end;
$$;

-- deletion_plan_for, as 0024 wrote it, with the admin named through
-- name_in_book (seat, else account) instead of the seat alone.
create or replace function deletion_plan_for(target uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with hosted as (
    select b.id, b.group_name, b.created_at,
           (
             exists (select 1 from player p
                      where p.book_id = b.id
                        and p.claimed_by_user_id is not null
                        and p.claimed_by_user_id <> target)
             or exists (select 1 from night_handover h
                          join session s on s.id = h.session_id
                         where s.book_id = b.id
                           and h.redeemed_by is not null
                           and h.redeemed_by <> target)
             or exists (select 1 from night_pass np
                          join session s on s.id = np.session_id
                         where s.book_id = b.id
                           and np.to_user is not null
                           and np.to_user <> target)
             or exists (select 1 from share_grant g
                          join session s on s.id = g.session_id
                         where s.book_id = b.id
                           and g.revoked_at is null
                           and g.user_id <> target)
           ) as others_in_it,
           (select count(distinct p.claimed_by_user_id)
              from player p
             where p.book_id = b.id
               and p.claimed_by_user_id is not null
               and p.claimed_by_user_id <> target) as members
      from book b
     where b.host_user_id = target
  ),
  seats as (
    select p.id as player_id, p.display_name, b.id as book_id, b.group_name,
           name_in_book(b.id, b.host_user_id) as host_name
      from player p
      join book b on b.id = p.book_id
     where p.claimed_by_user_id = target
       and b.host_user_id is distinct from target
  ),
  running as (
    select s.id as session_id, b.id as book_id, b.group_name, s.started_at
      from session s
      join book b on b.id = s.book_id
     where s.status <> 'settled'
       and (coalesce(s.writer_user_id, b.host_user_id) = target
            or b.host_user_id = target)
     order by s.started_at desc
     limit 1
  )
  select jsonb_build_object(
    'running', (select to_jsonb(r) from running r),
    'groups', coalesce((
      select jsonb_agg(jsonb_build_object(
               'book_id', h.id,
               'group_name', h.group_name,
               'outcome', case when h.others_in_it then 'closed' else 'deleted' end,
               'members', h.members)
             order by h.created_at)
        from hosted h), '[]'::jsonb),
    'seats', coalesce((
      select jsonb_agg(jsonb_build_object(
               'player_id', st.player_id,
               'display_name', st.display_name,
               'book_id', st.book_id,
               'group_name', st.group_name,
               'host_name', st.host_name)
             order by st.group_name)
        from seats st), '[]'::jsonb),
    'store_subscription', exists (
      select 1 from entitlement e
       where e.user_id = target
         and e.source in ('apple', 'google')
         and e.revoked_at is null
         and (e.ends_at is null or e.ends_at > now()))
  );
$$;

-- create or replace keeps a function's grants; this one stays closed (0026).
revoke execute on function deletion_plan_for(uuid) from public, anon, authenticated;

-- ===== 0030_your_own_name.sql =============================================

-- =============================================================================
-- A player names their own seat; a group needs a named admin
-- =============================================================================
-- Owner, 9 November, approving `design/handoff-account-and-names/` (R1–R3,
-- N1–N5). Two things, both about names:
--
--   1. A PLAYER MAY RENAME THEIR OWN SEAT. Until now a seat's name was
--      whatever the admin typed, and only the admin could change it. Now the
--      person behind a claimed seat can change it from their own phone. The
--      rule it must keep, from deletion (0024, owner 28 September): the admin's
--      original is never lost. If the player deletes their account, or the
--      seat is reset, it goes back to the name the admin gave it.
--
--   2. NO NAME, NO NEW GROUP. The app now asks an email account for its name
--      at first sign-in (N1). This is the server half that makes it required:
--      a group cannot be created by an account with no name (`profile`, 0029).
--      Switched on in the same change as N1, as 0029 said — never before,
--      when it would have stopped the owner's own phone.
--
-- HOW A NAME TRAVELS. Names go UP: the admin's phone sends the roster, and a
-- pull never renames a row on the phone (`importRoster`). A name the player
-- chose is the one exception, and it has to survive the admin's phone, which
-- still holds the old name and sends it on its next sync. So:
--
--   player.admin_name   null while the seat carries the admin's name. Set
--                       when the PLAYER names it: then it holds what the admin
--                       typed, and `display_name` holds the player's choice.
--                       The pull reads it, and a row with it set comes down.
--
--   a trigger           when anybody but the player changes `display_name` on
--                       a seat the player named, the change goes to
--                       `admin_name` instead — the admin's phone renaming it,
--                       or re-sending the old name, changes the name to come
--                       back to, never the name the group sees. Their choice
--                       wins, as R3 says.
--
--   rename_my_seat      the claimant, and only the claimant, renames.
--   use_admin_name      the admin puts their own name back (R3).
--   release_seat        (0024) puts the admin's name back first.
--
-- The flag that lets a function through the trigger is `poker.seat_name`,
-- transaction-local, set only inside these functions — the same pattern as
-- `poker.handover` and `poker.erasing`.
-- =============================================================================

alter table player add column admin_name text;

comment on column player.admin_name is
  'Null while the seat carries the name its admin typed. Set when the player renamed their own seat (0030): it holds the admin''s name, which comes back when they leave, are reset, or the admin says so.';

-- --- One rule for a name ------------------------------------------------------

create or replace function clean_name(raw text)
returns text
language plpgsql
immutable
as $$
declare
  clean text := btrim(regexp_replace(coalesce(raw, ''), '\s+', ' ', 'g'));
begin
  if length(clean) = 0 then
    raise exception 'A name cannot be empty.';
  end if;
  if length(clean) > 40 then
    raise exception 'A name is at most 40 characters.';
  end if;
  return clean;
end;
$$;

revoke execute on function clean_name(text) from public, anon, authenticated;

-- --- The admin's phone cannot write over a player's choice ---------------------

create or replace function seat_name_stays_the_players()
returns trigger
language plpgsql
as $$
begin
  if coalesce(current_setting('poker.seat_name', true), '') = 'on' then
    return new;
  end if;
  if old.admin_name is not null then
    if new.display_name is distinct from old.display_name then
      -- The admin's phone renaming the seat, or re-sending the old name:
      -- that is the name to come back to, not the name the group sees.
      new.admin_name := new.display_name;
      new.display_name := old.display_name;
    else
      new.admin_name := old.admin_name;
    end if;
  else
    -- Nobody but the functions above sets it.
    new.admin_name := null;
  end if;
  return new;
end;
$$;

create trigger player_seat_name
  before update of display_name, admin_name on player
  for each row execute function seat_name_stays_the_players();

revoke execute on function seat_name_stays_the_players() from public, anon, authenticated;

-- --- The player renames their own seat ---------------------------------------

create or replace function rename_my_seat(target_player_id uuid, name text)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  me     uuid := auth.uid();
  seat   player%rowtype;
  clean  text := clean_name(name);
begin
  if me is null then
    raise exception 'Not signed in.';
  end if;

  select * into seat from player where id = target_player_id for update;
  if seat.id is null or seat.claimed_by_user_id is distinct from me then
    raise exception 'That seat is not yours to rename.';
  end if;

  if exists (select 1 from player p
              where p.book_id = seat.book_id and p.id <> seat.id
                and lower(btrim(p.display_name)) = lower(clean)) then
    raise exception 'Somebody in this group is already called %.', clean;
  end if;

  perform set_config('poker.seat_name', 'on', true);
  update player
     set admin_name   = case
                          -- Back to exactly what the admin typed: it is theirs again.
                          when seat.admin_name is not null and lower(seat.admin_name) = lower(clean) then null
                          else coalesce(seat.admin_name, seat.display_name)
                        end,
         display_name = clean
   where id = seat.id;
  perform set_config('poker.seat_name', '', true);

  return clean;
end;
$$;

revoke execute on function rename_my_seat(uuid, text) from public, anon;
grant  execute on function rename_my_seat(uuid, text) to authenticated;

comment on function rename_my_seat(uuid, text) is
  'The person behind a claimed seat renames it. The admin''s name is kept in admin_name and comes back when they leave (0030).';

-- --- The admin puts their own name back (R3) ---------------------------------

create or replace function use_admin_name(target_player_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  seat player%rowtype;
begin
  select * into seat from player where id = target_player_id for update;
  if seat.id is null or not is_book_host(seat.book_id) then
    raise exception 'Only the group''s admin can do that.';
  end if;
  if seat.admin_name is null then
    return seat.display_name;
  end if;
  if exists (select 1 from player p
              where p.book_id = seat.book_id and p.id <> seat.id
                and lower(btrim(p.display_name)) = lower(btrim(seat.admin_name))) then
    raise exception 'Somebody in this group is already called %.', seat.admin_name;
  end if;

  perform set_config('poker.seat_name', 'on', true);
  update player set display_name = seat.admin_name, admin_name = null where id = seat.id;
  perform set_config('poker.seat_name', '', true);
  return seat.admin_name;
end;
$$;

revoke execute on function use_admin_name(uuid) from public, anon;
grant  execute on function use_admin_name(uuid) to authenticated;

-- --- Leaving puts the admin's name back (0024's release_seat) ----------------

create or replace function release_seat(target_player_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  update player_invite
     set revoked_at = now()
   where player_id = target_player_id
     and claimed_at is null
     and revoked_at is null;

  -- The admin's name comes back. If somebody else in the group has taken it
  -- meanwhile, the seat keeps the player's name rather than fail the delete:
  -- a delete must never be refused over a name.
  perform set_config('poker.seat_name', 'on', true);
  update player p
     set display_name = p.admin_name, admin_name = null
   where p.id = target_player_id
     and p.admin_name is not null
     and not exists (select 1 from player q
                      where q.book_id = p.book_id and q.id <> p.id
                        and lower(btrim(q.display_name)) = lower(btrim(p.admin_name)));
  perform set_config('poker.seat_name', '', true);

  update player
     set claimed_by_user_id = null
   where id = target_player_id
     and claimed_by_user_id is not null;
end;
$$;

revoke execute on function release_seat(uuid) from public, anon, authenticated;

-- Reset (0012) releases a claimed seat too, and the same rule holds: the seat
-- goes back to being the admin's name. As 0012 wrote it, plus that.
create or replace function revoke_player_invite(target_player_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  target_book uuid;
begin
  select p.book_id into target_book from player p where p.id = target_player_id;
  if target_book is null or not is_book_host(target_book) then
    raise exception 'That invite is not yours to revoke.';
  end if;

  perform release_seat(target_player_id);
end;
$$;

-- --- No name, no new group ----------------------------------------------------

create policy book_insert_needs_name on book
  as restrictive
  for insert to authenticated
  with check (exists (select 1 from profile pr where pr.user_id = auth.uid()));

-- --- The delete sheet says when a seat's name will change back (S3) ----------
-- deletion_plan_for as 0029 left it, with each seat's admin_name: set, the
-- player renamed it and leaving puts the admin's name back, which the sheet
-- says before the hold.
create or replace function deletion_plan_for(target uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with hosted as (
    select b.id, b.group_name, b.created_at,
           (
             exists (select 1 from player p
                      where p.book_id = b.id
                        and p.claimed_by_user_id is not null
                        and p.claimed_by_user_id <> target)
             or exists (select 1 from night_handover h
                          join session s on s.id = h.session_id
                         where s.book_id = b.id
                           and h.redeemed_by is not null
                           and h.redeemed_by <> target)
             or exists (select 1 from night_pass np
                          join session s on s.id = np.session_id
                         where s.book_id = b.id
                           and np.to_user is not null
                           and np.to_user <> target)
             or exists (select 1 from share_grant g
                          join session s on s.id = g.session_id
                         where s.book_id = b.id
                           and g.revoked_at is null
                           and g.user_id <> target)
           ) as others_in_it,
           (select count(distinct p.claimed_by_user_id)
              from player p
             where p.book_id = b.id
               and p.claimed_by_user_id is not null
               and p.claimed_by_user_id <> target) as members
      from book b
     where b.host_user_id = target
  ),
  seats as (
    select p.id as player_id, p.display_name, p.admin_name, b.id as book_id, b.group_name,
           name_in_book(b.id, b.host_user_id) as host_name
      from player p
      join book b on b.id = p.book_id
     where p.claimed_by_user_id = target
       and b.host_user_id is distinct from target
  ),
  running as (
    select s.id as session_id, b.id as book_id, b.group_name, s.started_at
      from session s
      join book b on b.id = s.book_id
     where s.status <> 'settled'
       and (coalesce(s.writer_user_id, b.host_user_id) = target
            or b.host_user_id = target)
     order by s.started_at desc
     limit 1
  )
  select jsonb_build_object(
    'running', (select to_jsonb(r) from running r),
    'groups', coalesce((
      select jsonb_agg(jsonb_build_object(
               'book_id', h.id,
               'group_name', h.group_name,
               'outcome', case when h.others_in_it then 'closed' else 'deleted' end,
               'members', h.members)
             order by h.created_at)
        from hosted h), '[]'::jsonb),
    'seats', coalesce((
      select jsonb_agg(jsonb_build_object(
               'player_id', st.player_id,
               'display_name', st.display_name,
               'admin_name', st.admin_name,
               'book_id', st.book_id,
               'group_name', st.group_name,
               'host_name', st.host_name)
             order by st.group_name)
        from seats st), '[]'::jsonb),
    'store_subscription', exists (
      select 1 from entitlement e
       where e.user_id = target
         and e.source in ('apple', 'google')
         and e.revoked_at is null
         and (e.ends_at is null or e.ends_at > now()))
  );
$$;

revoke execute on function deletion_plan_for(uuid) from public, anon, authenticated;

-- ===== 0031_close_membership_internals.sql =============================================

-- =============================================================================
-- 0021's two internal functions, kept private on Supabase
-- =============================================================================
-- B108 again, for the file it named as next. 0021 closed `membership_of` and
-- `spend_host_night` with `revoke execute … from public`, which on a Supabase
-- project leaves the default grants to `anon` and `authenticated` standing.
-- Open, `membership_of` reads any account's plan and host night by its id, and
-- `spend_host_night` spends anybody's.
--
-- 0021 and 0022 reached the live project on 29 November, six weeks after they
-- were written — every migration from 0023 to 0030 had gone in before them —
-- and this went in with them, in the same session.
--
-- `pass_night` and the session trigger call both as their owner (security
-- definer), so closing them to the API costs neither anything.
-- =============================================================================

revoke execute on function membership_of(uuid, uuid)  from public, anon, authenticated;
revoke execute on function spend_host_night(uuid, uuid) from public, anon, authenticated;

-- ===== 0032_seats_and_periods.sql =============================================

-- =============================================================================
-- 0032 — seats and periods: the 9 December audit's server fixes
-- =============================================================================
-- docs/audit-2026-12-09-joining.md, rows 3, 4, 5 and 6; docs/bugs.md B124–B127.
-- APPLIED TO THE LIVE PROJECT 9 December 2026, the day it was written, and
-- checked there: the probes, the grants, RLS, and the audit's period case.
--
--   1. A Regular's period for a plan started on the 29th–31st (B124).
--   2. One code, two phones at once: both claims succeeded; and one person
--      could hold two seats in a book by racing two codes (B125).
--   3. my_seats(): which seats are this account's own — so a phone whose claim
--      reply was lost can find out it holds the seat (B126).
--   4. Moving a phone's seats from its anonymous key to the account it signs
--      in to, so signing in no longer orphans a claimed seat (B127).
-- =============================================================================

-- --- 1. The period ---------------------------------------------------------------
-- age() borrows days from the start month: from 31 Jan 10:00 to 28 Feb 12:00
-- it says 0 months 28 days, so the period computed was [31 Jan, 28 Feb 10:00) —
-- already over. The estimate stays; it is now corrected in both directions
-- against the one fact that matters: start + n months <= now() < start + n+1.

create or replace function regular_period(starts_at timestamptz, at_time timestamptz)
returns table (period_start timestamptz, period_end timestamptz)
language plpgsql
stable
set search_path = public
as $$
declare
  months int;
begin
  months := (extract(year from age(at_time, starts_at)) * 12
             + extract(month from age(at_time, starts_at)))::int;
  while months > 0 and starts_at + make_interval(months => months) > at_time loop
    months := months - 1;
  end loop;
  while starts_at + make_interval(months => months + 1) <= at_time loop
    months := months + 1;
  end loop;
  period_start := starts_at + make_interval(months => months);
  period_end   := starts_at + make_interval(months => months + 1);
  return next;
end;
$$;

comment on function regular_period(timestamptz, timestamptz) is
  'The Regular billing period containing `at_time` for a plan started at `starts_at`: [start + n months, start + n+1 months). Pure, so it is tested at any date. 0032.';

create or replace function membership_of(target_user uuid, target_session uuid default null)
returns table (
  tier                   text,
  host_night_used        boolean,
  host_night_renews_on   timestamptz,
  spent_on_this          boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  best         record;
  period_start timestamptz;
  period_end   timestamptz;
begin
  if target_user is null then
    return query select 'free'::text, false, null::timestamptz, false;
    return;
  end if;

  select e.plan, e.starts_at, e.ends_at into best
    from entitlement e
   where e.user_id = target_user
     and e.revoked_at is null
     and e.starts_at <= now()
     and (e.ends_at is null or e.ends_at > now())
   order by case e.plan when 'full' then 0 else 1 end,
            e.ends_at desc nulls first
   limit 1;

  if best.plan is null then
    return query select 'free'::text, false, null::timestamptz, false;
    return;
  end if;

  if best.plan = 'full' then
    return query select 'full'::text, false, null::timestamptz, false;
    return;
  end if;

  select r.period_start, r.period_end into period_start, period_end
    from regular_period(best.starts_at, now()) r;
  if best.ends_at is not null and best.ends_at < period_end then
    period_end := best.ends_at;
  end if;

  return query
    select 'regular'::text,
           exists (select 1 from host_night h
                    where h.user_id = target_user
                      and h.spent_at >= period_start
                      and h.spent_at <  period_end),
           period_end,
           target_session is not null
             and exists (select 1 from host_night h
                          where h.user_id = target_user and h.session_id = target_session);
end;
$$;
-- create or replace keeps 0031's revokes: still closed to the API.

-- --- 2. One code, one seat; one seat per person per book ------------------------

create unique index if not exists player_one_seat_per_person
  on player (book_id, claimed_by_user_id)
  where claimed_by_user_id is not null;

create or replace function redeem_player_invite(code text)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  claimant  uuid := auth.uid();
  started   timestamptz := clock_timestamp();
  invite    player_invite;
  found_any player_invite;
  mine      uuid;
  cause     text;
begin
  if claimant is null then
    raise exception 'Sign in first — a claim has to belong to somebody.';
  end if;

  -- The live one. Every clause that can fail is here, so a code that misses on
  -- ANY of them lands on the same branch below.
  select * into invite
  from player_invite i
  where upper(trim(i.code)) = upper(trim(redeem_player_invite.code))
    and i.claimed_at is null
    and i.revoked_at is null
    and i.expires_at > now()
  -- 0032: held until this transaction ends. A second phone tapping the same
  -- code now waits here, then finds it spent.
  for update;

  if invite.id is null then
    -- Work out WHICH of the four it was, for the server log only. Doing this
    -- lookup on every refusal is also what makes the refusals cost the same:
    -- unknown and revoked now run the same queries in the same order, and the
    -- padding below covers what is left.
    select * into found_any
    from player_invite i
    where upper(trim(i.code)) = upper(trim(redeem_player_invite.code));

    cause := case
      when found_any.id is null            then 'unknown'
      when found_any.claimed_at is not null then 'already spent'
      when found_any.revoked_at is not null then 'revoked'
      else                                       'expired'
    end;

    raise log 'redeem_player_invite refused (%): user=%', cause, claimant;
    perform pad_refusal(started);
    raise exception 'This invite cannot be used.';
  end if;

  -- Somebody else may have been bound to this row in the meantime. Same
  -- message, same padding: from outside it is indistinguishable from a spent
  -- code, which is very nearly what it is.
  perform 1 from player p where p.id = invite.player_id and p.claimed_by_user_id is not null for update;
  if found then
    raise log 'redeem_player_invite refused (seat taken): user=%', claimant;
    perform pad_refusal(started);
    raise exception 'This invite cannot be used.';
  end if;

  -- One person holds at most one seat in a book. Claiming a second would make
  -- "my nights" ambiguous in the one place it must not be.
  select p.id into mine
  from player p
  where p.book_id = invite.book_id
    and p.claimed_by_user_id = claimant;

  if mine is not null then
    raise exception 'You already have a place in this book.';
  end if;

  -- 0032: only an empty seat is taken. With the lock above this cannot miss,
  -- and if it ever does the claim fails rather than moving somebody.
  update player
     set claimed_by_user_id = claimant
   where id = invite.player_id
     and claimed_by_user_id is null;
  if not found then
    perform pad_refusal(started);
    raise exception 'This invite cannot be used.';
  end if;

  update player_invite
     set claimed_at = now(), claimed_by = claimant
   where id = invite.id;

  return invite.player_id;
end;
$$;

-- --- 3. Which seats are mine ------------------------------------------------------
-- A member's read of `player` hides claimed_by_user_id from everybody, the
-- reader included (pullReads.ts). This answers for the caller alone, so it
-- tells nobody anything about anyone else.

create or replace function my_seats()
returns table (book_id uuid, player_id uuid)
language sql
stable
security definer
set search_path = public
as $$
  select p.book_id, p.id from player p
   where auth.uid() is not null and p.claimed_by_user_id = auth.uid();
$$;

revoke execute on function my_seats() from public, anon;
grant  execute on function my_seats() to authenticated;

-- --- 4. Taking a phone's seats into the account it signs in to ------------------
-- A seat claimed while signed out belongs to the phone's anonymous user. Opening
-- an account keeps it (the address is attached to that same user). Signing in
-- to an EXISTING account installs a different user, and the seat stayed on the
-- anonymous one, which nothing can sign in as again. Settings promised the
-- opposite: "Sign in to keep your seat".
--
-- Two steps, because the proof of owning the anonymous user is only held
-- before the switch: while still anonymous the phone asks for a ticket; once
-- signed in, it spends the ticket. A ticket is good for a day, once.

create table if not exists seat_move (
  token      text primary key default new_share_token(),
  from_user  uuid not null,
  created_at timestamptz not null default now(),
  used_at    timestamptz,
  used_by    uuid
);
alter table seat_move enable row level security;
-- No policies and no grants: only the two functions below touch it.
revoke all on seat_move from public, anon, authenticated;

comment on table seat_move is
  'A one-use ticket moving an anonymous user''s claimed seats to the account the same phone signs in to. 0032.';

create or replace function seat_move_ticket()
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  me     uuid := auth.uid();
  ticket text;
begin
  if me is null or not is_anonymous_caller() then
    return null;  -- only an anonymous key has seats worth moving
  end if;
  if not exists (select 1 from player p where p.claimed_by_user_id = me)
     and not exists (select 1 from session s where s.writer_user_id = me and s.ended_at is null) then
    return null;
  end if;
  insert into seat_move (from_user) values (me) returning token into ticket;
  return ticket;
end;
$$;

create or replace function adopt_seats(ticket text)
returns table (book_id uuid, player_id uuid)
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  me   uuid := auth.uid();
  move seat_move;
begin
  if me is null or is_anonymous_caller() then
    raise exception 'Sign in first.';
  end if;

  select * into move from seat_move m
   where m.token = adopt_seats.ticket
     and m.used_at is null
     and m.created_at > now() - interval '1 day'
   for update;
  if move.token is null or move.from_user = me then
    return;  -- nothing to move; not worth an error on a screen
  end if;

  update seat_move set used_at = now(), used_by = me where token = move.token;

  -- A seat moves only into a book where this account has none: one seat per
  -- person per book still holds. The rest stay where they were, still claimed.
  return query
    with moved as (
      update player p
         set claimed_by_user_id = me
       where p.claimed_by_user_id = move.from_user
         and not exists (select 1 from player q
                          where q.book_id = p.book_id and q.claimed_by_user_id = me)
      returning p.book_id as b, p.id as pid
    )
    select moved.b, moved.pid from moved;

  -- A game the anonymous key was holding goes with it.
  update session s
     set writer_user_id = me
   where s.writer_user_id = move.from_user
     and s.ended_at is null;
end;
$$;

revoke execute on function seat_move_ticket() from public, anon;
revoke execute on function adopt_seats(text)  from public, anon;
grant  execute on function seat_move_ticket() to authenticated;
grant  execute on function adopt_seats(text)  to authenticated;

-- ===== 0033_no_watch_links.sql =============================================

-- =============================================================================
-- 0033 — no watch links: only members see the action and the money
-- =============================================================================
-- APPLIED TO THE LIVE PROJECT 9 December 2026: redeem closed, no live grant.
-- Owner, 9 December: "no watch links needed for the app, only members see
-- action and money." docs/bugs.md B130.
--
-- A share link let anyone holding it watch a night — every buy-in, every
-- figure — with no account and no seat (0005). The app no longer offers one
-- (the "Share this night" row is gone from Settings). This closes the door on
-- the server, so a link already sitting in a group chat stops working too:
--
--   1. Nobody can redeem a link: redeem_share_token is closed to the API.
--      It had no grant of its own, so it ran on PUBLIC's default execute.
--   2. Every live grant is revoked — an UPDATE, as revoke_share_access always
--      did, so who was let in and when stays legible. The JWT hook stamps only
--      live grants, so a watcher loses the claim at their next token refresh,
--      within the hour.
--
-- KEPT, ON PURPOSE: share_grant, the hook, and the *_watcher_read policies.
-- With no way to create a live grant they read nothing; dropping them would
-- touch every policy on every money table for no gain, and reopening the door
-- is one GRANT if the owner ever wants it back. The tests that hold those
-- policies (02, 06, 07) reopen it for themselves and close it again.
-- =============================================================================

revoke execute on function redeem_share_token(text) from public, anon, authenticated;

update share_grant set revoked_at = now() where revoked_at is null;

comment on function redeem_share_token(text) is
  'CLOSED by 0033 (owner, 9 December: only members see the action and the money). Not executable through the API.';

-- ===== 0034_simultaneous_entry.sql =============================================

-- =============================================================================
-- 0034 — two taps at the same moment: the three race fixes
-- =============================================================================
-- docs/audit-2026-12-09-joining.md § Simultaneous entry; docs/bugs.md B131.
--
--   1. One Regular opening two nights at once on two phones — or opening one
--      while a pass lands on them — both passed the host-night check before
--      either had written its row, so two host nights landed in one period.
--      Now every check-and-spend takes a lock on that person first, held to
--      the end of the transaction; the second caller waits, then reads the
--      first one's row and gets the ordinary refusal.
--   2. Deleting a night gave its host night back: host_night.session_id was
--      `on delete cascade`. A night is only deleted with its host's account
--      (0024), so the person refunded was a Regular the night had been passed
--      to. It is `on delete set null` now: the night stays spent.
--   3. A pass and a take-back at the same moment could both read the old
--      writer and both act. Both now lock the night's row before reading it,
--      so the second sees the first one's outcome.
--
-- create or replace keeps every grant and revoke the three functions had.
-- APPLIED TO THE LIVE PROJECT 9 December 2026, the day it was written.
-- =============================================================================

-- --- 1. The per-person lock -------------------------------------------------------

create or replace function lock_host_night(target_user uuid)
returns void
language sql
volatile
set search_path = public
as $$
  select pg_advisory_xact_lock(hashtextextended('host_night:' || target_user::text, 0));
$$;

revoke execute on function lock_host_night(uuid) from public, anon, authenticated;

comment on function lock_host_night(uuid) is
  'Serialises the host-night check and spend for one person until the transaction ends. Internal; closed to the API. 0034.';

create or replace function session_open_spends_host_night()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  m record;
begin
  if auth.uid() is null or current_setting('role') not in ('anon', 'authenticated') then
    return new;
  end if;
  -- 0034: wait for any other night opening or pass landing on this person.
  perform lock_host_night(auth.uid());
  select * into m from membership_of(auth.uid(), null);
  if m.tier = 'free' then
    raise exception 'host_night_gate: this account has no plan, and opening a game needs one.';
  end if;
  if m.tier = 'regular' and m.host_night_used then
    raise exception 'host_night_gate: this account''s host night is used until %.',
      to_char(m.host_night_renews_on, 'FMDD Mon');
  end if;
  if m.tier = 'regular' then
    insert into host_night (user_id, session_id) values (auth.uid(), new.id)
    on conflict do nothing;
  end if;
  return new;
end;
$$;

-- --- 2. A deleted night stays spent ----------------------------------------------
-- The key was (user_id, session_id); a key column cannot be null, so the row
-- gets its own id and the pair stays unique for `on conflict do nothing`.

alter table host_night drop constraint host_night_pkey;
alter table host_night add column id bigint generated always as identity primary key;
alter table host_night alter column session_id drop not null;
alter table host_night add constraint host_night_user_session_key unique (user_id, session_id);
alter table host_night drop constraint host_night_session_id_fkey;
alter table host_night add constraint host_night_session_id_fkey
  foreign key (session_id) references session (id) on delete set null;

comment on table host_night is
  'A Regular''s host night, spent the first time a game lands on them — opened or passed. One row per person per night, kept for ever: deleting the night leaves the row with no night (0034).';

-- --- 3. A pass and a take-back queue -----------------------------------------------

create or replace function pass_night(target_session_id uuid, to_player_id uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  book_of   uuid;
  host      uuid;
  receiver  uuid;
  made      uuid;
  m         record;
begin
  -- 0034: the night's row first, so a pass and a take-back queue (fix 3).
  perform 1 from session where id = target_session_id for update;

  if not can_write_session(target_session_id) then
    raise exception 'Only the phone recording this night can pass it on.';
  end if;

  select s.book_id, b.host_user_id into book_of, host
    from session s join book b on b.id = s.book_id
   where s.id = target_session_id;

  select p.claimed_by_user_id into receiver
    from player p
   where p.id = to_player_id
     and p.book_id = book_of
     and p.removed_at is null;

  if not found then
    raise exception 'That person is not in this group.';
  end if;
  if receiver is null then
    raise exception 'That name has no app to send the game to.';
  end if;
  if receiver = auth.uid() then
    raise exception 'The game is already on this phone.';
  end if;

  -- 0034: one person's host night is checked by one caller at a time (fix 1).
  perform lock_host_night(receiver);

  -- THE MEMBERSHIP CHECK. The sheet refuses these before asking (states 3 and
  -- 5); this is the floor under it, for a phone whose list was stale. ⚠ The
  -- three sentences are mine — the board has no server-refusal state.
  select * into m from membership_of(receiver, target_session_id);
  if m.tier = 'free' then
    raise exception 'That person is on Free and can’t run a game.';
  end if;
  if m.tier = 'regular' and m.host_night_used and not m.spent_on_this then
    raise exception 'That person has used their host night. It comes back on %.',
      to_char(m.host_night_renews_on, 'FMDD Mon');
  end if;

  perform spend_host_night(receiver, target_session_id);

  update night_handover
     set revoked_at = now()
   where session_id = target_session_id
     and redeemed_at is null
     and revoked_at is null;

  perform set_config('poker.handover', 'on', true);
  update session
     set writer_user_id = case when receiver = host then null else receiver end
   where id = target_session_id;
  perform set_config('poker.handover', '', true);

  insert into night_pass (session_id, kind, from_user, to_user, to_player_id)
  values (target_session_id, 'passed', auth.uid(), receiver, to_player_id)
  returning id into made;

  return made;
end;
$$;

create or replace function take_back_night(target_session_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  book_of   uuid;
  host      uuid;
  holder    uuid;
  previous  uuid;
begin
  -- 0034: the night's row first, so a pass and a take-back queue (fix 3).
  perform 1 from session where id = target_session_id for update;

  select s.book_id, b.host_user_id, coalesce(s.writer_user_id, b.host_user_id)
    into book_of, host, holder
    from session s join book b on b.id = s.book_id
   where s.id = target_session_id;

  if book_of is null then
    raise exception 'Only the host of this group, or whoever passed the game away, can take it back.';
  end if;

  -- Whoever last PASSED it away, if it is still where they passed it. A
  -- take-back is not a pass: the person a game was taken back from does not
  -- become somebody who can take it again, or a night would have two people
  -- with a button (`12-the-group.md` § 4.1's argument, kept).
  select case when p.kind = 'passed' then p.from_user end into previous
    from night_pass p
   where p.session_id = target_session_id
   order by p.passed_at desc
   limit 1;

  -- Spelled out against NULL: with no pass on record `previous` is null, and
  -- `auth.uid() = null` is neither true nor false, which `if not` would let
  -- through. Every clause here is a real boolean.
  if not (coalesce(auth.uid() = host, false)
          or (previous is not null
              and coalesce(auth.uid() = previous, false)
              and previous is distinct from holder)) then
    raise exception 'Only the host of this group, or whoever passed the game away, can take it back.';
  end if;

  -- Already here: nothing to move, nothing to log.
  if auth.uid() = holder then
    return;
  end if;

  update night_handover
     set revoked_at = now()
   where session_id = target_session_id
     and redeemed_at is null
     and revoked_at is null;

  perform set_config('poker.handover', 'on', true);
  update session
     set writer_user_id = case when auth.uid() = host then null else auth.uid() end
   where id = target_session_id;
  perform set_config('poker.handover', '', true);

  insert into night_pass (session_id, kind, from_user, to_user, to_player_id, opened_at)
  values (target_session_id, 'taken_back', holder, auth.uid(),
          (select p.id from player p where p.book_id = book_of and p.claimed_by_user_id = auth.uid()
            order by p.created_at limit 1),
          -- The phone taking it back is, by definition, the phone that opened it.
          now());
end;
$$;

-- ===== 0035_live_nights_for_the_table.sql =============================================

-- =============================================================================
-- 0035 — a night being played is read by the table, not by the whole group
-- =============================================================================
--
-- Owner, 13 December: "live watching should be available only to those in
-- play (or game admins)".
--
-- Until now every member of a book read every night in it, live ones included
-- (`*_member_read`, 0007). A settled night stays that way: it is the group's
-- history, and a member's stats are read from it. A night NOT YET SETTLED —
-- live or being counted — is read only by:
--
--   * the host of the book,
--   * whoever is recording it (`session.writer_user_id`, 0016/0020),
--   * either side of a hand-off of it (`night_pass`, 0020), or whoever took it
--     with a code (`night_handover`, 0016) — the game admins,
--   * a member in play at it: their claimed seat is seated there
--     (`session_seat`), or named on one of its entries (`ledger_entry`).
--
-- The rule is one function, `can_see_night`, and each member policy on a
-- night's tables becomes that function: one definition, so the six tables
-- cannot disagree about who is at the table. Security definer, like
-- `is_book_member` beside it, so it reads `session_seat` and `player` without
-- their own policies — which would ask this function again.
--
-- What it does not touch: writing (`can_write_session`), the host's own read
-- policies, `night_role` and `night_pass_read` (who records it, no money), and
-- the book's roster and rules, which are the group's.
-- =============================================================================

create or replace function public.can_see_night(target_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1
      from session s
     where s.id = target_session_id
       and (
         is_book_host(s.book_id)
         or s.writer_user_id = auth.uid()
         or (s.status = 'settled' and is_book_member(s.book_id))
         or exists (
           select 1
             from session_seat ss
             join player p on p.id = ss.player_id
            where ss.session_id = s.id
              and p.claimed_by_user_id = auth.uid()
         )
         -- In play by the money, too: a buy-in names the player even where a
         -- seat row is missing, and nobody with money on the table is kept out.
         or exists (
           select 1
             from ledger_entry le
             join player p on p.id = le.player_id
            where le.session_id = s.id
              and p.claimed_by_user_id = auth.uid()
         )
         or exists (
           select 1
             from night_pass np
            where np.session_id = s.id
              and (np.from_user = auth.uid() or np.to_user = auth.uid())
         )
         -- And by 0016's codes, which some nights moved by before 0020.
         or exists (
           select 1
             from night_handover h
            where h.session_id = s.id
              and h.redeemed_by = auth.uid()
         )
       )
  );
$$;

revoke all on function public.can_see_night(uuid) from public, anon;
grant execute on function public.can_see_night(uuid) to authenticated;

drop policy if exists session_member_read on public.session;
create policy session_member_read on public.session
  for select to authenticated using (can_see_night(id));

drop policy if exists session_seat_member_read on public.session_seat;
create policy session_seat_member_read on public.session_seat
  for select to authenticated using (can_see_night(session_id));

drop policy if exists ledger_entry_member_read on public.ledger_entry;
create policy ledger_entry_member_read on public.ledger_entry
  for select to authenticated using (can_see_night(session_id));

drop policy if exists final_count_member_read on public.final_count;
create policy final_count_member_read on public.final_count
  for select to authenticated using (can_see_night(session_id));

drop policy if exists settlement_member_read on public.settlement;
create policy settlement_member_read on public.settlement
  for select to authenticated using (can_see_night(session_id));

drop policy if exists transfer_payment_member_read on public.transfer_payment;
create policy transfer_payment_member_read on public.transfer_payment
  for select to authenticated using (can_see_night(session_id));

-- ===== 0036_four_character_invites.sql =============================================

-- =============================================================================
-- 0036 — an invite code is four characters
-- =============================================================================
--
-- Owner, 13 December: "change the inv code format to 4 symbols". A seat's
-- invite was ten characters from 0007's alphabet of thirty — no I, L, O, U, 0
-- or 1 — and is now four from the same thirty: 810,000 codes.
--
-- WHAT THAT COSTS, written down because it is the whole trade. Ten characters
-- could not be guessed; four can be, given time. Every refusal is already padded
-- to 150 ms (`pad_refusal`, 0009) and says nothing about why, and a group has a
-- handful of unclaimed codes at once, each dying in thirty days. What is not
-- here is a cap on attempts per account — the next thing to add if a group ever
-- has many codes out.
--
-- ONLY THE SEAT'S INVITE. `new_invite_code()` also makes 0016's night codes and
-- 0022's promo codes; those stay ten. A code already issued keeps working at
-- whatever length it was made: `redeem_player_invite` matches what is stored.
--
-- A code is unique across every invite ever made (`player_invite_code_key`), so
-- at four characters a fresh one can collide with an old one: it is drawn again.
-- =============================================================================

create or replace function public.new_seat_code()
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKMNPQRSTVWXYZ';
  bytes    bytea;
  out      text;
  i        int;
  tries    int := 0;
begin
  loop
    bytes := gen_random_bytes(4);
    out := '';
    for i in 0..3 loop
      out := out || substr(alphabet, (get_byte(bytes, i) % length(alphabet)) + 1, 1);
    end loop;
    exit when not exists (select 1 from player_invite where code = out);
    tries := tries + 1;
    if tries > 50 then
      raise exception 'No free invite code — try again.';
    end if;
  end loop;
  return out;
end;
$$;

revoke all on function public.new_seat_code() from public, anon, authenticated;

create or replace function public.create_player_invite(target_player_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  target_book uuid;
  already     uuid;
  code        text;
begin
  select p.book_id into target_book from player p where p.id = target_player_id;
  if target_book is null then
    raise exception 'No such player.';
  end if;

  if not is_book_host(target_book) then
    raise exception 'Only the host can invite somebody to their book.';
  end if;

  select p.claimed_by_user_id into already from player p where p.id = target_player_id;
  if already is not null then
    raise exception 'That player has already been claimed.';
  end if;

  update player_invite
     set revoked_at = now()
   where player_id = target_player_id
     and claimed_at is null
     and revoked_at is null;

  -- Drawn until free, and drawn again if another invite took it in between.
  loop
    code := new_seat_code();
    begin
      insert into player_invite (book_id, player_id, code, created_by)
      values (target_book, target_player_id, code, auth.uid());
      exit;
    exception
      when unique_violation then
        null;
    end;
  end loop;

  return code;
end;
$$;

-- ===== 0037_four_tries.sql =============================================

-- =============================================================================
-- Four tries at a code (owner, 13 December: "lets limit the number of code
-- entry attempts to 4")
-- =============================================================================
-- 0036 made a seat's code four characters: 30^4 is 810,000 codes, with a
-- handful live at any time. Four characters are read down a phone in one
-- breath, and they are also few enough to guess at given an unlimited oracle.
-- preview_player_invite was that oracle, callable by anybody, without limit.
--
-- So:
--
--   1. CHECKING A CODE NEEDS A SESSION. The app signs in anonymously first, as
--      redeem always did, so every check belongs to somebody and can be
--      counted. Anonymous sign-ins are rate-limited per address by Supabase
--      Auth, which is what stops a guesser minting a fresh somebody per guess.
--   2. FOUR WRONG CODES IN A ROW LOCK CHECKING FOR AN HOUR. A code that
--      matches clears the count. The lock is a fact about the CALLER and says
--      nothing about any code, so naming it breaks none of 0009's rules.
--   3. A CLAIM SPENDS ONLY A CODE THE CALLER HAS JUST CHECKED (see redeem).
--
-- What a miss is stays 0009's: unknown, spent, revoked and expired are one
-- answer, padded to one duration, and each counts as one try.
--
-- The count lives in a table, not a log line, because preview's miss path
-- returns zero rows rather than raising — so the row it writes survives.
-- =============================================================================

create table if not exists invite_tries (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  misses       int  not null default 0,
  locked_until timestamptz,
  passed_code  text,
  passed_at    timestamptz
);

-- Read and written only by the functions below.
alter table invite_tries enable row level security;
revoke all on invite_tries from public, anon, authenticated;

create or replace function invite_try_limit() returns int
language sql immutable as $$ select 4 $$;

create or replace function invite_lock_length() returns interval
language sql immutable as $$ select interval '1 hour' $$;

-- How long a checked code stays claimable by the person who checked it.
create or replace function invite_pass_life() returns interval
language sql immutable as $$ select interval '1 hour' $$;

-- When the caller may check again, or null if they may now.
create or replace function invite_locked_until(who uuid) returns timestamptz
language sql stable security definer set search_path = public as $$
  select t.locked_until from invite_tries t
   where t.user_id = who and t.locked_until > now();
$$;

revoke execute on function invite_locked_until(uuid) from public, anon, authenticated;

-- The caller's own count, for the screen: tries left, and the lock if any.
create or replace function my_invite_tries()
returns table (tries_left int, locked_until timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select case
           when t.locked_until > now() then 0
           when t.locked_until is not null then invite_try_limit()  -- the hour is up
           else greatest(invite_try_limit() - coalesce(t.misses, 0), 0)
         end,
         case when t.locked_until > now() then t.locked_until end
    from (select auth.uid() as uid) me
    left join invite_tries t on t.user_id = me.uid
   where me.uid is not null;
$$;

revoke execute on function my_invite_tries() from public, anon;
grant  execute on function my_invite_tries() to authenticated;

create or replace function preview_player_invite(code text)
returns table (player_name text, group_name text, host_name text)
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  caller  uuid := auth.uid();
  started timestamptz := clock_timestamp();
  hit     boolean := false;
  tries   int;
begin
  if caller is null then
    raise exception 'Sign in first — a code is checked for somebody.';
  end if;

  if invite_locked_until(caller) is not null then
    raise exception 'Too many codes tried.';
  end if;

  for player_name, group_name, host_name in
    select p.display_name,
           b.group_name,
           name_in_book(b.id, b.host_user_id)
    from player_invite i
    join player p on p.id = i.player_id
    join book b on b.id = i.book_id
    where upper(trim(i.code)) = upper(trim(preview_player_invite.code))
      and i.claimed_at is null
      and i.revoked_at is null
      and i.expires_at > now()
  loop
    hit := true;
    return next;
  end loop;

  if hit then
    insert into invite_tries as t (user_id, misses, locked_until, passed_code, passed_at)
    values (caller, 0, null, upper(trim(preview_player_invite.code)), now())
    on conflict (user_id) do update
       set misses = 0, locked_until = null,
           passed_code = excluded.passed_code, passed_at = excluded.passed_at;
  else
    -- A lock whose hour is up starts the count again from nothing.
    insert into invite_tries as t (user_id, misses)
    values (caller, 1)
    on conflict (user_id) do update
       set misses = case when t.locked_until is not null then 1 else t.misses + 1 end,
           locked_until = null
    returning t.misses into tries;

    if tries >= invite_try_limit() then
      update invite_tries set locked_until = now() + invite_lock_length()
       where user_id = caller;
    end if;

    raise log 'preview_player_invite miss %: user=%', tries, caller;
    perform pad_refusal(started);
  end if;
end;
$$;

revoke execute on function preview_player_invite(text) from public, anon;
grant  execute on function preview_player_invite(text) to authenticated;

create or replace function redeem_player_invite(code text)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  claimant  uuid := auth.uid();
  started   timestamptz := clock_timestamp();
  invite    player_invite;
  found_any player_invite;
  mine      uuid;
  cause     text;
begin
  if claimant is null then
    raise exception 'Sign in first — a claim has to belong to somebody.';
  end if;

  -- 0037: four tries. A locked caller is told so before the code is read.
  if invite_locked_until(claimant) is not null then
    raise exception 'Too many codes tried.';
  end if;

  -- 0037: a claim spends a code this caller has just CHECKED. Without this,
  -- redeem is a second oracle the try counter never sees: its refusal raises,
  -- the raise rolls back any miss it recorded, and a guess that lands takes
  -- somebody's seat. With it, a code that was not previewed is refused before
  -- it is looked at — the same message, the same padding, nothing learned.
  if not exists (select 1 from invite_tries t
                  where t.user_id = claimant
                    and t.passed_code = upper(trim(redeem_player_invite.code))
                    and t.passed_at > now() - invite_pass_life()) then
    raise log 'redeem_player_invite refused (not checked first): user=%', claimant;
    perform pad_refusal(started);
    raise exception 'This invite cannot be used.';
  end if;

  -- The live one. Every clause that can fail is here, so a code that misses on
  -- ANY of them lands on the same branch below.
  select * into invite
  from player_invite i
  where upper(trim(i.code)) = upper(trim(redeem_player_invite.code))
    and i.claimed_at is null
    and i.revoked_at is null
    and i.expires_at > now()
  -- 0032: held until this transaction ends. A second phone tapping the same
  -- code now waits here, then finds it spent.
  for update;

  if invite.id is null then
    -- Work out WHICH of the four it was, for the server log only. Doing this
    -- lookup on every refusal is also what makes the refusals cost the same:
    -- unknown and revoked now run the same queries in the same order, and the
    -- padding below covers what is left.
    select * into found_any
    from player_invite i
    where upper(trim(i.code)) = upper(trim(redeem_player_invite.code));

    cause := case
      when found_any.id is null            then 'unknown'
      when found_any.claimed_at is not null then 'already spent'
      when found_any.revoked_at is not null then 'revoked'
      else                                       'expired'
    end;

    raise log 'redeem_player_invite refused (%): user=%', cause, claimant;
    perform pad_refusal(started);
    raise exception 'This invite cannot be used.';
  end if;

  -- Somebody else may have been bound to this row in the meantime. Same
  -- message, same padding: from outside it is indistinguishable from a spent
  -- code, which is very nearly what it is.
  perform 1 from player p where p.id = invite.player_id and p.claimed_by_user_id is not null for update;
  if found then
    raise log 'redeem_player_invite refused (seat taken): user=%', claimant;
    perform pad_refusal(started);
    raise exception 'This invite cannot be used.';
  end if;

  -- One person holds at most one seat in a book. Claiming a second would make
  -- "my nights" ambiguous in the one place it must not be.
  select p.id into mine
  from player p
  where p.book_id = invite.book_id
    and p.claimed_by_user_id = claimant;

  if mine is not null then
    raise exception 'You already have a place in this book.';
  end if;

  -- 0032: only an empty seat is taken. With the lock above this cannot miss,
  -- and if it ever does the claim fails rather than moving somebody.
  update player
     set claimed_by_user_id = claimant
   where id = invite.player_id
     and claimed_by_user_id is null;
  if not found then
    perform pad_refusal(started);
    raise exception 'This invite cannot be used.';
  end if;

  update player_invite
     set claimed_at = now(), claimed_by = claimant
   where id = invite.id;

  return invite.player_id;
end;
$$;

revoke execute on function redeem_player_invite(text) from public, anon;
grant  execute on function redeem_player_invite(text) to authenticated;

-- ===== 0038_can_open_games.sql =============================================

-- =============================================================================
-- Can open games — the host lets a member start a game on their own (B154)
-- =============================================================================
-- Owner, 20 December: "once we mark 'can open games' for someone for a given
-- club this should mean they can act on their own to start a game."
--
-- Until now a game in a book could be OPENED only by the book's host
-- (`session_host_insert`); anybody else recorded one only by being passed it
-- (0020). That stays the default. This adds one fact per seat:
--
--   player.can_open_games   set by the HOST alone. A claimed seat with it on,
--                           still on the roster, may open a game in the book.
--
-- What opening means for them is exactly what being passed a game means:
-- the session is born with the opener as its writer, so every rule that
-- already lets a passed recorder seat guests, append entries, count, settle
-- and close (`can_write_session`, `holds_live_night`) holds for them with no
-- change. The host reads the night as any host does (`is_book_host`), and the
-- membership gate on opening (0021's `session_open_spends_host_night`) is
-- asked of the opener, since it already asks `auth.uid()`.
--
-- What it does NOT do: make anybody a host. The book, its roster, its rules
-- and who may open games stay the host's to change.
-- =============================================================================

alter table player add column if not exists can_open_games boolean not null default false;

comment on column player.can_open_games is
  'The host lets this person open a game in the book on their own (0038). Only the book''s host may change it; it means anything only on a claimed seat still on the roster.';

-- `player` is read through column grants since 0007; a new column is not in them.
grant select (can_open_games) on player to authenticated;

-- Only the host changes it. A recorder may update and insert roster rows for
-- the night they hold (`player_writer_update`, `player_writer_insert`), and
-- without this could give themselves the right, or anybody else.
create or replace function can_open_games_is_the_hosts()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or current_setting('role') not in ('anon', 'authenticated') then
    return new;
  end if;
  if (tg_op = 'INSERT' and new.can_open_games)
     or (tg_op = 'UPDATE' and new.can_open_games is distinct from old.can_open_games) then
    if not is_book_host(new.book_id) then
      raise exception 'can_open_games: only the group''s host decides who can open games.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists player_can_open_games on player;
create trigger player_can_open_games
  before insert or update on player
  for each row execute function can_open_games_is_the_hosts();

-- Whether the caller may open a game in this book.
create or replace function may_open_in_book(target_book_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and (
    is_book_host(target_book_id)
    or exists (
      select 1 from player p
       where p.book_id = target_book_id
         and p.claimed_by_user_id = auth.uid()
         and p.can_open_games
         and p.removed_at is null
    )
  );
$$;

grant execute on function may_open_in_book(uuid) to authenticated;

drop policy if exists session_host_insert on session;
drop policy if exists session_opener_insert on session;
create policy session_opener_insert on session
  for insert to authenticated
  with check (may_open_in_book(book_id));

-- And the row they just made is theirs to read. The app inserts with ON
-- CONFLICT DO NOTHING, which holds the new row to the SELECT policies too, and
-- every other one asks about the session by id — which, mid-insert, it is not
-- yet. The host's passes on `is_book_host(book_id)`; this is the recorder's.
-- It shows nobody anything `can_see_night` does not already show them.
drop policy if exists session_writer_read on session;
create policy session_writer_read on session
  for select to authenticated
  using (writer_user_id = auth.uid());

-- A game opened by somebody who is not the host is born with them as its
-- writer. Named to fire before `session_writer_guard` (triggers of one timing
-- run in name order), which is taught below to let exactly this through.
create or replace function session_opener_writes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or current_setting('role') not in ('anon', 'authenticated') then
    return new;
  end if;
  if not is_book_host(new.book_id) and may_open_in_book(new.book_id) then
    new.writer_user_id := auth.uid();
  end if;
  return new;
end;
$$;

drop trigger if exists session_opener_is_writer on session;
create trigger session_opener_is_writer
  before insert on session
  for each row execute function session_opener_writes();

-- SECURITY DEFINER now, as it asks who the caller is (`auth.uid()`) and
-- whether they may open here; it changes nothing it did not change before.
create or replace function session_writer_moves_only_by_handover()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(current_setting('poker.handover', true), '') = 'on' then
    return new;
  end if;

  if tg_op = 'INSERT' and new.writer_user_id is not null then
    -- 0038: the one writer a night may be born with — the member the host
    -- lets open games, opening one. `session_opener_writes` set it.
    if new.writer_user_id = auth.uid()
       and not is_book_host(new.book_id)
       and may_open_in_book(new.book_id) then
      return new;
    end if;
    raise exception 'A night opens with its host as the writer. It is passed with a code.';
  end if;

  if tg_op = 'UPDATE' and new.writer_user_id is distinct from old.writer_user_id then
    raise exception 'The writer of a night changes only by a handover code or the host taking it back.';
  end if;

  return new;
end;
$$;

-- ===== 0039_night_rules.sql =============================================

-- =============================================================================
-- 0039 — the rules a night is being played under travel with the night (B155)
-- =============================================================================
-- APPLIED TO THE LIVE PROJECT 20 December 2026, before any build that reads or
-- writes the column: the pull names it in its select, and a project without it
-- would refuse every pull.
-- It is in that project's migration history as `0038_night_rules`: it was
-- applied an hour before `0038_can_open_games.sql` reached `main` from another
-- session and took the number. Same statement, one column.
--
-- 15 December: Andro opened a night and passed it to Vahicka. Vahicka's phone
-- read the night off the server, as a phone taking a night must — and the
-- server held no rules for it. `money_rule` is the BOOK's standing list, and
-- the two rules every group starts with never reached it (their ids are not
-- uuids, so the phone does not queue them); an exemption and a hand-typed share
-- have no column there by design (0013). Until a night closed, the only copy of
-- the rules it was being played under was on the phone that opened it.
--
-- So the passed night was recorded and closed under no rules at all: no food,
-- no piggy bank, ₾0 off the table. docs/incident-2026-12-15-passed-night.md.
--
-- `session.rules` is the night's own list while it is being played — the same
-- JSON the close later freezes as `settlement.rules_snapshot`, exemptions and
-- hand-typed shares included. Written by whoever records the night, when it
-- opens and whenever a rule changes; read by a phone taking or watching it.
-- Once the night is settled the settlement's snapshot is the authority and
-- this column is history.
--
-- Nothing else moves. The existing policies already say who may write a
-- session row (its host, and whoever it was passed to) and who may read one.
-- =============================================================================

alter table session
  add column rules jsonb
  constraint session_rules_is_a_list check (rules is null or jsonb_typeof(rules) = 'array');

comment on column session.rules is
  'The money rules this night is being played under, as the phone recording it holds them (B155). Null on a night opened before 0039. A settled night''s rules are settlement.rules_snapshot.';
