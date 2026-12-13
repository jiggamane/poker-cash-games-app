-- =============================================================================
-- Seats and periods — 0032, the 9 December audit's server fixes
-- =============================================================================
--   * a Regular's period always contains the moment asked about, including a
--     plan started on the 29th, 30th or 31st (B124)
--   * a seat already claimed cannot be claimed again, and one person holds at
--     most one seat in a book even if the checks are raced (B125)
--   * my_seats() answers for the caller and nobody else (B126)
--   * an anonymous phone's seats move to the account it signs in to, once, and
--     never into a book where that account already sits (B127)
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

create or replace function message_of(stmt text)
returns text
language plpgsql
as $$
begin
  execute stmt;
  return null;
exception
  when others then
    return sqlerrm;
end;
$$;

create or replace function expect_true(actual boolean, label text)
returns void
language plpgsql
as $$
begin
  if actual is not true then
    raise exception 'TEST FAILED: %', label;
  end if;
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
-- 1. THE PERIOD (B124)
-- =============================================================================

-- The audit's case: started 31 Jan 10:00, asked 28 Feb 12:00. It was
-- [31 Jan, 28 Feb 10:00) — over before it was asked.
select expect_true(
  (select period_start = '2027-02-28 10:00+00' and period_end = '2027-03-31 10:00+00'
     from regular_period('2027-01-31 10:00+00', '2027-02-28 12:00+00')),
  'a plan started on the 31st: the period after the short month starts on the 28th');

-- Every start day of a year, asked at every day of the next: the period
-- always contains the moment, and is never longer than a month and a day.
select expect_eq(
  (select count(*)
     from generate_series('2027-01-01 10:00+00'::timestamptz, '2027-12-31 10:00+00', interval '1 day') st,
          generate_series(0, 400, 7) d,
          lateral regular_period(st, st + make_interval(days => d, hours => 2)) r
    where not (r.period_start <= st + make_interval(days => d, hours => 2)
               and st + make_interval(days => d, hours => 2) < r.period_end)
       or r.period_end - r.period_start > interval '32 days'),
  0, 'the period always contains the moment asked about');

-- =============================================================================
-- Fixtures
-- =============================================================================

reset role;
insert into auth.users (id, email) values
  ('a9100000-0000-0000-0000-000000000001', 'seats-host@example.com'),
  ('a9100000-0000-0000-0000-000000000002', null),   -- an anonymous phone
  ('a9100000-0000-0000-0000-000000000003', 'friend@example.com'),  -- the account it signs in to
  ('a9100000-0000-0000-0000-000000000004', null);   -- a second anonymous phone
insert into entitlement (user_id, plan, source, note)
  values ('a9100000-0000-0000-0000-000000000001', 'full', 'grant', 'test host');
insert into profile (user_id, name) values ('a9100000-0000-0000-0000-000000000001', 'Host')
  on conflict (user_id) do nothing;
insert into book (id, host_user_id, group_name) values
  ('a9200000-0000-0000-0000-000000000001', 'a9100000-0000-0000-0000-000000000001', 'Seats game'),
  ('a9200000-0000-0000-0000-000000000002', 'a9100000-0000-0000-0000-000000000001', 'Second game');
insert into player (id, book_id, display_name) values
  ('a9300000-0000-0000-0000-000000000001', 'a9200000-0000-0000-0000-000000000001', 'Ana'),
  ('a9300000-0000-0000-0000-000000000002', 'a9200000-0000-0000-0000-000000000001', 'Ben'),
  ('a9300000-0000-0000-0000-000000000003', 'a9200000-0000-0000-0000-000000000002', 'Ana'),
  ('a9300000-0000-0000-0000-000000000004', 'a9200000-0000-0000-0000-000000000002', 'Cy');

set role authenticated;
select as_user('a9100000-0000-0000-0000-000000000001');
create temporary table codes (seat text, code text);
grant all on codes to authenticated;
insert into codes values
  ('ana',  create_player_invite('a9300000-0000-0000-0000-000000000001')),
  ('ben',  create_player_invite('a9300000-0000-0000-0000-000000000002')),
  ('ana2', create_player_invite('a9300000-0000-0000-0000-000000000003')),
  ('cy',   create_player_invite('a9300000-0000-0000-0000-000000000004'));

-- =============================================================================
-- 2. ONE CODE, ONE SEAT; ONE SEAT PER PERSON PER BOOK (B125)
-- =============================================================================

select as_user('a9100000-0000-0000-0000-000000000002', true);
select count(*) from preview_player_invite((select code from codes where seat = 'ana'));  -- 0037
select expect_text(
  (select redeem_player_invite((select code from codes where seat = 'ana')))::text,
  'a9300000-0000-0000-0000-000000000001', 'the anonymous phone claims Ana');

-- Whatever the functions check, the table itself refuses a second seat in a book.
reset role;
select expect_rejected(
  $$update player set claimed_by_user_id = 'a9100000-0000-0000-0000-000000000002'
     where id = 'a9300000-0000-0000-0000-000000000002'$$,
  'one person bound to two seats in one book');
set role authenticated;

-- =============================================================================
-- 3. MY SEATS (B126)
-- =============================================================================

select as_user('a9100000-0000-0000-0000-000000000002', true);
select expect_eq((select count(*) from my_seats()), 1, 'my_seats names the claimed seat');
select expect_text((select player_id::text from my_seats()),
  'a9300000-0000-0000-0000-000000000001', 'and it is Ana');
select as_user('a9100000-0000-0000-0000-000000000004', true);
select expect_eq((select count(*) from my_seats()), 0, 'my_seats tells another phone nothing');

-- =============================================================================
-- 4. SEATS FOLLOW THE PHONE INTO AN EXISTING ACCOUNT (B127)
-- =============================================================================

-- The anonymous phone also sits in the second book.
select as_user('a9100000-0000-0000-0000-000000000002', true);
select count(*) from preview_player_invite((select code from codes where seat = 'ana2'));  -- 0037
select redeem_player_invite((select code from codes where seat = 'ana2'));
create temporary table tk (token text);
grant all on tk to authenticated;
insert into tk select seat_move_ticket();
select expect_true((select token is not null from tk), 'an anonymous phone with seats gets a ticket');

-- The account it signs in to already sits in the second book, as Cy.
select as_user('a9100000-0000-0000-0000-000000000003');
select count(*) from preview_player_invite((select code from codes where seat = 'cy'));  -- 0037
select redeem_player_invite((select code from codes where seat = 'cy'));
select expect_eq((select count(*) from seat_move_ticket() t where t is not null), 0,
  'an account with an email gets no ticket');

select as_user('a9100000-0000-0000-0000-000000000004', true);
select expect_rejected($$select * from adopt_seats((select token from tk))$$,
  'an anonymous key cannot spend a ticket');

select as_user('a9100000-0000-0000-0000-000000000003');
select expect_eq((select count(*) from adopt_seats((select token from tk))), 1,
  'one seat moves — Ana in the first book');
select expect_eq((select count(*) from my_seats()), 2, 'the account now sits in both books');
select expect_eq((select count(*) from my_seats() where player_id = 'a9300000-0000-0000-0000-000000000004'), 1,
  'and keeps Cy, its own seat, in the second');
select expect_eq((select count(*) from adopt_seats((select token from tk))), 0, 'a ticket works once');

reset role;
select expect_text(
  (select claimed_by_user_id::text from player where id = 'a9300000-0000-0000-0000-000000000003'),
  'a9100000-0000-0000-0000-000000000002',
  'the seat it could not take stays with the anonymous key, not unbound');

\o
select '--------------------------------------------------' as " ";
select 'SEATS AND PERIODS TESTS PASSED' as " ";
