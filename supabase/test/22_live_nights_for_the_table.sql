-- =============================================================================
-- A night being played is read by the table — 0035
-- =============================================================================
--   Hana    hosts "Saturdays"
--   Sami    a member, seated at tonight's game
--   Una     a member, NOT seated tonight
--   Ari     a member, not seated, the game was passed to them (a game admin)
--
-- What it holds (owner, 13 December: "live watching should be available only
-- to those in play, or game admins"):
--   * the live night: the host, the seated member and the admin read every one
--     of its six tables; the unseated member reads none of them
--   * a settled night is still the whole group's, the unseated member included
--   * nobody without an account reaches the rule at all
--
-- Run with: npm run db:verify
-- =============================================================================

\set ON_ERROR_STOP on
\set QUIET on

create or replace function expect_count_0035(actual bigint, expected bigint, label text)
returns void
language plpgsql
as $$
begin
  if actual is distinct from expected then
    raise exception 'TEST FAILED: % — expected %, got %', label, expected, actual;
  end if;
end;
$$;

create or replace function as_member(uid text)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'is_anonymous', false)::text, false);
end;
$$;

-- Rows of one night this caller can read, across the six tables 0035 covers.
create or replace function rows_seen_0035(night uuid)
returns bigint
language sql
as $$
  select (select count(*) from session where id = night)
       + (select count(*) from session_seat where session_id = night)
       + (select count(*) from ledger_entry where session_id = night)
       + (select count(*) from final_count where session_id = night)
       + (select count(*) from settlement where session_id = night)
       + (select count(*) from transfer_payment where session_id = night);
$$;

\o /dev/null

insert into auth.users (id, email) values
  ('31000000-0000-0000-0000-000000000001', 'hana@example.com'),
  ('31000000-0000-0000-0000-000000000002', 'sami@example.com'),
  ('31000000-0000-0000-0000-000000000003', 'una@example.com'),
  ('31000000-0000-0000-0000-000000000004', 'ari@example.com');

insert into book (id, host_user_id, group_name) values
  ('32000000-0000-0000-0000-000000000001', '31000000-0000-0000-0000-000000000001', 'Saturdays');

insert into player (id, book_id, display_name, claimed_by_user_id) values
  ('33000000-0000-0000-0000-000000000001', '32000000-0000-0000-0000-000000000001', 'Hana', '31000000-0000-0000-0000-000000000001'),
  ('33000000-0000-0000-0000-000000000002', '32000000-0000-0000-0000-000000000001', 'Sami', '31000000-0000-0000-0000-000000000002'),
  ('33000000-0000-0000-0000-000000000003', '32000000-0000-0000-0000-000000000001', 'Una',  '31000000-0000-0000-0000-000000000003'),
  ('33000000-0000-0000-0000-000000000004', '32000000-0000-0000-0000-000000000001', 'Ari',  '31000000-0000-0000-0000-000000000004');

-- Tonight, live: Hana and Sami seated, one buy-in each.
insert into session (id, book_id, default_buyin, seat_count, started_at) values
  ('34000000-0000-0000-0000-000000000001', '32000000-0000-0000-0000-000000000001', 500, 9, now());
insert into session_seat (session_id, player_id) values
  ('34000000-0000-0000-0000-000000000001', '33000000-0000-0000-0000-000000000001'),
  ('34000000-0000-0000-0000-000000000001', '33000000-0000-0000-0000-000000000002');
insert into ledger_entry (id, session_id, seq, type, player_id, amount, occurred_at, created_by_user_id) values
  (gen_random_uuid(), '34000000-0000-0000-0000-000000000001', 1, 'buyin', '33000000-0000-0000-0000-000000000001', 500, now(), '31000000-0000-0000-0000-000000000001'),
  (gen_random_uuid(), '34000000-0000-0000-0000-000000000001', 2, 'buyin', '33000000-0000-0000-0000-000000000002', 500, now(), '31000000-0000-0000-0000-000000000001');
-- Passed to Ari and taken back: Ari ran it for a while.
insert into night_pass (session_id, kind, from_user, to_user) values
  ('34000000-0000-0000-0000-000000000001', 'passed', '31000000-0000-0000-0000-000000000001', '31000000-0000-0000-0000-000000000004');

-- Last week, settled: only Hana seated.
insert into session (id, book_id, default_buyin, seat_count, started_at) values
  ('34000000-0000-0000-0000-000000000002', '32000000-0000-0000-0000-000000000001', 500, 9, now() - interval '7 days');
insert into session_seat (session_id, player_id) values
  ('34000000-0000-0000-0000-000000000002', '33000000-0000-0000-0000-000000000001');
insert into ledger_entry (id, session_id, seq, type, player_id, amount, occurred_at, created_by_user_id) values
  (gen_random_uuid(), '34000000-0000-0000-0000-000000000002', 1, 'buyin', '33000000-0000-0000-0000-000000000001', 500, now(), '31000000-0000-0000-0000-000000000001');
update session set status = 'settled', ended_at = now() - interval '7 days'
 where id = '34000000-0000-0000-0000-000000000002';

-- Live: session 1 + seats 2 + entries 2 = 5. Settled: session 1 + seat 1 + entry 1 = 3.
set role authenticated;

-- =============================================================================
-- 1. The live night
-- =============================================================================

select as_member('31000000-0000-0000-0000-000000000001');
select expect_count_0035(rows_seen_0035('34000000-0000-0000-0000-000000000001'), 5, 'the host reads the live night');

select as_member('31000000-0000-0000-0000-000000000002');
select expect_count_0035(rows_seen_0035('34000000-0000-0000-0000-000000000001'), 5, 'a seated member reads the live night');

select as_member('31000000-0000-0000-0000-000000000004');
select expect_count_0035(rows_seen_0035('34000000-0000-0000-0000-000000000001'), 5, 'the game admin it was passed to reads it');

select as_member('31000000-0000-0000-0000-000000000003');
select expect_count_0035(rows_seen_0035('34000000-0000-0000-0000-000000000001'), 0,
  'a member not at the table reads nothing of a night being played');

-- Being counted is still not settled.
reset role;
update session set status = 'counting' where id = '34000000-0000-0000-0000-000000000001';
set role authenticated;
select as_member('31000000-0000-0000-0000-000000000003');
select expect_count_0035(rows_seen_0035('34000000-0000-0000-0000-000000000001'), 0,
  'nor of one being counted');

-- =============================================================================
-- 2. The settled night is the group's
-- =============================================================================

select expect_count_0035(rows_seen_0035('34000000-0000-0000-0000-000000000002'), 3,
  'a member who did not play reads a settled night');
select as_member('31000000-0000-0000-0000-000000000002');
select expect_count_0035(rows_seen_0035('34000000-0000-0000-0000-000000000002'), 3,
  'and so does every other member');

-- =============================================================================
-- 3. Nobody without an account
-- =============================================================================

reset role;
select expect_count_0035(
  (select (has_function_privilege('anon', 'can_see_night(uuid)', 'execute'))::int)::bigint, 0,
  'the rule is not reachable without an account');

select set_config('request.jwt.claims', '', false);

\o

select '--------------------------------------------------' as " ";
select 'LIVE NIGHTS FOR THE TABLE TESTS PASSED' as " ";
