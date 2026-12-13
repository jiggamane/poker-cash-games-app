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
