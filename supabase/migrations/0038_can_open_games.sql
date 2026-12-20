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
