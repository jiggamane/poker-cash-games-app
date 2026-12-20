-- =============================================================================
-- Can open games — 0038 (B154)
-- =============================================================================
-- The host marks a member; the member opens a game in the host's book on their
-- own and records it, exactly as if it had been passed to them. Nobody but the
-- host sets the mark; it never makes anybody a host.
--
-- Run with: npm run db:verify
-- =============================================================================

\set ON_ERROR_STOP on
\set QUIET on

create or replace function expect_rejected(stmt text, label text)
returns void
language plpgsql
as $$
begin
  begin
    execute stmt;
  exception
    when others then
      return;
  end;
  raise exception 'TEST FAILED: % — statement was accepted but should have been rejected', label;
end;
$$;

create or replace function expect_eq(actual bigint, expected bigint, label text)
returns void
language plpgsql
as $$
begin
  if actual is distinct from expected then
    raise exception 'TEST FAILED: % — expected %, got %', label, expected, actual;
  end if;
end;
$$;

create or replace function expect_text(actual text, expected text, label text)
returns void
language plpgsql
as $$
begin
  if actual is distinct from expected then
    raise exception 'TEST FAILED: % — expected %, got %',
      label, coalesce(expected, 'null'), coalesce(actual, 'null');
  end if;
end;
$$;

create or replace function as_user(uid text, anonymous boolean default false)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'is_anonymous', anonymous)::text, false);
end;
$$;


\o /dev/null

-- =============================================================================
-- Fixtures: Marek hosts; Lena (Full) and Ivo (Full) have claimed seats; Petr
-- is a name only; a stranger has nothing to do with the group.
-- =============================================================================

insert into auth.users (id, email) values
  ('a3800000-0000-0000-0000-000000000001', 'marek38@example.com'),
  ('a3800000-0000-0000-0000-000000000002', 'lena38@example.com'),
  ('a3800000-0000-0000-0000-000000000003', 'ivo38@example.com'),
  ('a3800000-0000-0000-0000-000000000004', 'stranger38@example.com'),
  ('a3800000-0000-0000-0000-000000000005', 'free38@example.com');

insert into book (id, host_user_id, group_name) values
  ('b3800000-0000-0000-0000-000000000001', 'a3800000-0000-0000-0000-000000000001', 'Kaklebi 38');

insert into player (id, book_id, display_name, claimed_by_user_id) values
  ('c3800000-0000-0000-0000-000000000001', 'b3800000-0000-0000-0000-000000000001', 'Marek', 'a3800000-0000-0000-0000-000000000001'),
  ('c3800000-0000-0000-0000-000000000002', 'b3800000-0000-0000-0000-000000000001', 'Lena',  'a3800000-0000-0000-0000-000000000002'),
  ('c3800000-0000-0000-0000-000000000003', 'b3800000-0000-0000-0000-000000000001', 'Ivo',   'a3800000-0000-0000-0000-000000000003'),
  ('c3800000-0000-0000-0000-000000000004', 'b3800000-0000-0000-0000-000000000001', 'Petr',  null),
  ('c3800000-0000-0000-0000-000000000005', 'b3800000-0000-0000-0000-000000000001', 'Tomas', 'a3800000-0000-0000-0000-000000000005');

insert into entitlement (user_id, plan, source, note) values
  ('a3800000-0000-0000-0000-000000000001', 'full', 'founder', 'Marek'),
  ('a3800000-0000-0000-0000-000000000002', 'full', 'grant', 'Lena'),
  ('a3800000-0000-0000-0000-000000000003', 'full', 'grant', 'Ivo'),
  ('a3800000-0000-0000-0000-000000000004', 'full', 'grant', 'stranger');

set role authenticated;

-- =============================================================================
-- 1. WITHOUT THE FLAG, ONLY THE HOST OPENS
-- =============================================================================

select as_user('a3800000-0000-0000-0000-000000000002');
select expect_text(may_open_in_book('b3800000-0000-0000-0000-000000000001')::text, 'false',
  'a member the host has not marked cannot open a game');
select expect_rejected(
  $$insert into session (id, book_id, default_buyin, seat_count, started_at, status)
    values ('d3800000-0000-0000-0000-000000000001', 'b3800000-0000-0000-0000-000000000001', 500, 6, now(), 'live')$$,
  'and the insert is refused');

-- =============================================================================
-- 2. ONLY THE HOST SETS IT
-- =============================================================================

-- Row security lets a member update no roster row: the statement changes nothing.
update player set can_open_games = true where id = 'c3800000-0000-0000-0000-000000000002';
reset role;
select expect_eq((select count(*) from player where can_open_games), 0, 'a member cannot mark themselves');
set role authenticated;

select as_user('a3800000-0000-0000-0000-000000000001');
update player set can_open_games = true
 where id in ('c3800000-0000-0000-0000-000000000002', 'c3800000-0000-0000-0000-000000000004',
              'c3800000-0000-0000-0000-000000000005');
select expect_eq((select count(*) from player where can_open_games), 3, 'the host marks Lena, Petr and Tomas');

-- =============================================================================
-- 3. LENA OPENS ONE ON HER OWN, AND RUNS IT
-- =============================================================================

select as_user('a3800000-0000-0000-0000-000000000002');
select expect_text((select can_open_games::text from player where id = 'c3800000-0000-0000-0000-000000000002'),
  'true', 'Lena reads her own mark');
insert into session (id, book_id, default_buyin, seat_count, started_at, status)
values ('d3800000-0000-0000-0000-000000000001', 'b3800000-0000-0000-0000-000000000001', 500, 6, now(), 'live')
on conflict (id) do nothing;

reset role;
select expect_text((select writer_user_id::text from session where id = 'd3800000-0000-0000-0000-000000000001'),
  'a3800000-0000-0000-0000-000000000002', 'the game is born with Lena as its writer');
set role authenticated;
select as_user('a3800000-0000-0000-0000-000000000002');

select expect_text(can_write_session('d3800000-0000-0000-0000-000000000001')::text, 'true', 'Lena writes it');
insert into session_seat (session_id, player_id)
values ('d3800000-0000-0000-0000-000000000001', 'c3800000-0000-0000-0000-000000000003');
insert into ledger_entry (id, session_id, seq, type, player_id, amount, occurred_at)
values ('e3800000-0000-0000-0000-000000000001', 'd3800000-0000-0000-0000-000000000001',
        1, 'buyin', 'c3800000-0000-0000-0000-000000000003', 500, now());
-- A guest seated tonight joins the host's roster, as on a passed night.
insert into player (id, book_id, display_name)
values ('c3800000-0000-0000-0000-000000000009', 'b3800000-0000-0000-0000-000000000001', 'Guest');
select expect_rejected(
  $$insert into player (id, book_id, display_name, can_open_games)
    values ('c3800000-0000-0000-0000-000000000010', 'b3800000-0000-0000-0000-000000000001', 'Sneaky', true)$$,
  'a recorder cannot add somebody who can open games');
select expect_rejected(
  $$update player set can_open_games = true where id = 'c3800000-0000-0000-0000-000000000003'$$,
  'nor mark anybody while she holds the night');
select expect_text((night_role('d3800000-0000-0000-0000-000000000001') ->> 'yours'), 'true',
  'the role says the night is hers');

-- The host reads it as a host, and does not write it.
select as_user('a3800000-0000-0000-0000-000000000001');
select expect_text(can_write_session('d3800000-0000-0000-0000-000000000001')::text, 'false',
  'the host does not write a night Lena opened');
select expect_text((night_role('d3800000-0000-0000-0000-000000000001') ->> 'recorder'), 'Lena',
  'and reads Lena as recording it');
select expect_eq((select count(*) from ledger_entry where session_id = 'd3800000-0000-0000-0000-000000000001'), 1,
  'and sees its money');

-- A third member sees nothing to write.
select as_user('a3800000-0000-0000-0000-000000000003');
select expect_text(can_write_session('d3800000-0000-0000-0000-000000000001')::text, 'false',
  'Ivo, unmarked, does not write it');

-- =============================================================================
-- 4. WHAT THE MARK DOES NOT REACH
-- =============================================================================

-- A stranger cannot open in the book, mark or no mark.
select as_user('a3800000-0000-0000-0000-000000000004');
select expect_rejected(
  $$insert into session (id, book_id, default_buyin, seat_count, started_at, status)
    values ('d3800000-0000-0000-0000-000000000002', 'b3800000-0000-0000-0000-000000000001', 500, 6, now(), 'live')$$,
  'a stranger cannot open a game in the book');

-- A marked member with no plan meets the membership gate.
select as_user('a3800000-0000-0000-0000-000000000005');
select expect_rejected(
  $$insert into session (id, book_id, default_buyin, seat_count, started_at, status)
    values ('d3800000-0000-0000-0000-000000000003', 'b3800000-0000-0000-0000-000000000001', 500, 6, now(), 'live')$$,
  'a marked member on Free cannot open one');

-- Nobody opens a game naming another writer: the opener is put in their place.
select as_user('a3800000-0000-0000-0000-000000000002');
insert into session (id, book_id, default_buyin, seat_count, started_at, status, writer_user_id)
values ('d3800000-0000-0000-0000-000000000004', 'b3800000-0000-0000-0000-000000000001', 500, 6, now(), 'live',
        'a3800000-0000-0000-0000-000000000003');
reset role;
select expect_text((select writer_user_id::text from session where id = 'd3800000-0000-0000-0000-000000000004'),
  'a3800000-0000-0000-0000-000000000002', 'a game cannot be born naming somebody else as its writer');
set role authenticated;

-- Removed from the roster: the mark stops counting.
select as_user('a3800000-0000-0000-0000-000000000001');
update player set removed_at = now() where id = 'c3800000-0000-0000-0000-000000000002';
select as_user('a3800000-0000-0000-0000-000000000002');
select expect_text(may_open_in_book('b3800000-0000-0000-0000-000000000001')::text, 'false',
  'a marked member taken off the roster cannot open another');

-- The host still opens as ever, as the writer of nothing (writer null).
select as_user('a3800000-0000-0000-0000-000000000001');
insert into session (id, book_id, default_buyin, seat_count, started_at, status)
values ('d3800000-0000-0000-0000-000000000005', 'b3800000-0000-0000-0000-000000000001', 500, 6, now(), 'live');
reset role;
select expect_text((select coalesce(writer_user_id::text, 'none') from session where id = 'd3800000-0000-0000-0000-000000000005'),
  'none', 'a game the host opens is born with no writer, as before');

\o

select '--------------------------------------------------' as " ";
select 'CAN OPEN GAMES TESTS PASSED' as " ";
