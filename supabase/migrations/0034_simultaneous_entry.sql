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
