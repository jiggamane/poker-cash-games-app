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
