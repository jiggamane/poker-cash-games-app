-- =============================================================================
-- Simultaneous entry — 0034, the three race fixes (B131)
-- =============================================================================
--   * a Regular opening a night while another of their openings is still in
--     flight WAITS for it, then gets the ordinary refusal: one host night
--   * deleting a night keeps its host night spent
--   * a pass waits for a take-back in flight, then sees it and is refused
--
-- The races are real: one connection (dblink) holds a transaction open while
-- a second sends its call in the background; then the first commits and the
-- second's answer is read. With the 0021 code the second call does not wait,
-- and both openings / both hand-offs go through.
--
-- Run with: npm run db:verify
-- =============================================================================

\set ON_ERROR_STOP on
\set QUIET on

create extension if not exists dblink;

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


create or replace function other_side(stmt text)
returns void
language sql
as $$ select dblink_exec('other', stmt); $$;

-- The second phone: send `stmt` as `who` on its own connection WITHOUT waiting
-- for the answer, then wait until it is either blocked on a lock or finished.
-- Without the fixes it simply finishes — which is the bug.
create or replace function second_phone_sends(who text, stmt text)
returns void
language plpgsql
as $$
declare
  second_pid int;
  tries int := 0;
begin
  select p into second_pid from dblink('second', 'select pg_backend_pid()') as t(p int);
  perform dblink_exec('second', 'set role authenticated');
  perform dblink_exec('second', format('set request.jwt.claims = %L',
    json_build_object('sub', who)::text));
  perform dblink_send_query('second',
    format('select coalesce(message_of(%L), %L)', stmt, 'ok'));
  loop
    exit when exists (select 1 from pg_locks l where l.pid = second_pid and not l.granted);
    exit when dblink_is_busy('second') = 0;
    tries := tries + 1;
    if tries > 200 then raise exception 'TEST FAILED: the second phone neither waited nor finished'; end if;
    perform pg_sleep(0.025);
  end loop;
end;
$$;

-- Its answer, once the first phone has committed: 'ok' or the refusal.
create or replace function second_phone_answer()
returns text
language plpgsql
as $$
declare
  answer text;
begin
  select r into answer from dblink_get_result('second') as t(r text);
  perform * from dblink_get_result('second') as t(r text);  -- drain the end marker
  perform dblink_exec('second', 'reset role');
  return answer;
end;
$$;

\o /dev/null

-- =============================================================================
-- Fixtures
-- =============================================================================
--   Rita   hosts her own group on Regular
--   Hana   hosts a second group, Full; Uli and Vera are claimed seats on Full

insert into auth.users (id, email) values
  ('a9500000-0000-0000-0000-000000000001', 'rita@example.com'),
  ('a9500000-0000-0000-0000-000000000002', 'hana@example.com'),
  ('a9500000-0000-0000-0000-000000000003', 'uli@example.com'),
  ('a9500000-0000-0000-0000-000000000004', 'vera@example.com');

insert into entitlement (user_id, plan, source, starts_at, note) values
  ('a9500000-0000-0000-0000-000000000001', 'regular', 'grant', now() - interval '3 days', 'Rita'),
  ('a9500000-0000-0000-0000-000000000002', 'full', 'grant', now() - interval '3 days', 'Hana'),
  ('a9500000-0000-0000-0000-000000000003', 'full', 'grant', now() - interval '3 days', 'Uli'),
  ('a9500000-0000-0000-0000-000000000004', 'full', 'grant', now() - interval '3 days', 'Vera');

insert into book (id, host_user_id, group_name) values
  ('a9600000-0000-0000-0000-000000000001', 'a9500000-0000-0000-0000-000000000001', 'Rita''s'),
  ('a9600000-0000-0000-0000-000000000002', 'a9500000-0000-0000-0000-000000000002', 'Hana''s');

insert into player (id, book_id, display_name, claimed_by_user_id) values
  ('a9700000-0000-0000-0000-000000000002', 'a9600000-0000-0000-0000-000000000002', 'Hana',
   'a9500000-0000-0000-0000-000000000002'),
  ('a9700000-0000-0000-0000-000000000003', 'a9600000-0000-0000-0000-000000000002', 'Uli',
   'a9500000-0000-0000-0000-000000000003'),
  ('a9700000-0000-0000-0000-000000000004', 'a9600000-0000-0000-0000-000000000002', 'Vera',
   'a9500000-0000-0000-0000-000000000004');

insert into session (id, book_id, default_buyin, seat_count, started_at, status) values
  ('a9800000-0000-0000-0000-000000000009', 'a9600000-0000-0000-0000-000000000002',
   500, 6, now(), 'live');

create temporary table conn (s text);
insert into conn select format('dbname=%s port=%s host=%s user=%s',
  current_database(), current_setting('port'),
  split_part(current_setting('unix_socket_directories'), ',', 1), current_user);
select dblink_connect('other',  (select s from conn));
select dblink_connect('second', (select s from conn));

-- =============================================================================
-- 1. TWO OPENINGS AT ONCE: ONE HOST NIGHT
-- =============================================================================

-- Rita's first phone opens a night and has not committed yet.
select other_side('begin');
select other_side('set role authenticated');
select other_side($$set request.jwt.claims = '{"sub":"a9500000-0000-0000-0000-000000000001"}'$$);
select other_side($$insert into session (id, book_id, default_buyin, seat_count, started_at, status)
  values ('a9800000-0000-0000-0000-000000000001', 'a9600000-0000-0000-0000-000000000001',
          500, 6, now(), 'live')$$);

-- Her second phone opens another at the same moment.
select second_phone_sends('a9500000-0000-0000-0000-000000000001',
  $$insert into session (id, book_id, default_buyin, seat_count, started_at, status)
    values ('a9800000-0000-0000-0000-000000000002', 'a9600000-0000-0000-0000-000000000001',
            500, 6, now(), 'live')$$);

select other_side('commit');

-- Once the first has landed, the second is the ordinary refusal.
select expect_true(second_phone_answer() like 'host_night_gate:%',
  'the second opening waits, then is refused as host_night_gate');

select expect_eq((select count(*) from host_night where user_id = 'a9500000-0000-0000-0000-000000000001'),
  1, 'one host night, not two');

-- =============================================================================
-- 2. DELETING THE NIGHT DOES NOT GIVE IT BACK
-- =============================================================================

-- A night is only ever deleted with an account (0024's erasing switch): a
-- host who deletes theirs takes their nights with them, and with 0021's
-- cascade every Regular who had been passed one of them got the night back.
begin;
select set_config('poker.erasing', 'on', true);
delete from session where id = 'a9800000-0000-0000-0000-000000000001';
commit;

select expect_eq((select count(*) from host_night
                   where user_id = 'a9500000-0000-0000-0000-000000000001' and session_id is null),
  1, 'the host night stays, with no night');
select expect_text(
  (select host_night_used::text from membership_of('a9500000-0000-0000-0000-000000000001', null)),
  'true', 'and still counts as used this period');

-- =============================================================================
-- 3. A PASS AND A TAKE-BACK AT ONCE
-- =============================================================================

-- Hana passes her night to Uli.
set role authenticated;
select as_user('a9500000-0000-0000-0000-000000000002');
select pass_night('a9800000-0000-0000-0000-000000000009', 'a9700000-0000-0000-0000-000000000003');
reset role;

-- Hana takes it back, still in flight...
select other_side('begin');
select other_side('set role authenticated');
select other_side($$set request.jwt.claims = '{"sub":"a9500000-0000-0000-0000-000000000002"}'$$);
select other_side($q$do $d$begin perform take_back_night('a9800000-0000-0000-0000-000000000009'); end$d$$q$);

-- ...as Uli passes it on to Vera.
select second_phone_sends('a9500000-0000-0000-0000-000000000003',
  $$select pass_night('a9800000-0000-0000-0000-000000000009',
                      'a9700000-0000-0000-0000-000000000004')$$);

select other_side('commit');

select expect_true(second_phone_answer() <> 'ok',
  'the pass waits for the take-back, then is refused: the game is back with the host');

select expect_text(
  (select coalesce(writer_user_id::text, 'host') from session where id = 'a9800000-0000-0000-0000-000000000009'),
  'host', 'the night is with Hana');

select dblink_disconnect('other');
select dblink_disconnect('second');

\o
select '--------------------------------------------------' as " ";
select 'SIMULTANEOUS ENTRY TESTS PASSED' as " ";
