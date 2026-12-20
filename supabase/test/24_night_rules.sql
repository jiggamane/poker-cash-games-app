-- =============================================================================
-- A night carries its own rules while it is being played — 0038, B154
-- =============================================================================
-- What the app relies on, asserted rather than assumed:
--
--   * the host opens a night with its rules on the row
--   * whoever the night was passed to reads them, and may change them
--   * a member in play reads them (a watcher's copy has deductions too)
--   * a stranger reads nothing and changes nothing
--   * only a list is accepted — the phone reads this straight into settle()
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

insert into auth.users (id, email) values
  ('a8000000-0000-0000-0000-000000000001', 'rules-host@example.com'),
  ('a8000000-0000-0000-0000-000000000002', 'rules-taker@example.com'),
  ('a8000000-0000-0000-0000-000000000003', 'rules-player@example.com'),
  ('a8000000-0000-0000-0000-000000000004', 'rules-stranger@example.com');

insert into entitlement (user_id, plan, source, note) values
  ('a8000000-0000-0000-0000-000000000001', 'full', 'founder', 'host'),
  ('a8000000-0000-0000-0000-000000000002', 'full', 'grant', 'taker');

insert into book (id, host_user_id, group_name) values
  ('a8b00000-0000-0000-0000-000000000001', 'a8000000-0000-0000-0000-000000000001', 'Rules travel');

insert into player (id, book_id, display_name, claimed_by_user_id) values
  ('a8c00000-0000-0000-0000-000000000001', 'a8b00000-0000-0000-0000-000000000001', 'Host',
   'a8000000-0000-0000-0000-000000000001'),
  ('a8c00000-0000-0000-0000-000000000002', 'a8b00000-0000-0000-0000-000000000001', 'Taker',
   'a8000000-0000-0000-0000-000000000002'),
  ('a8c00000-0000-0000-0000-000000000003', 'a8b00000-0000-0000-0000-000000000001', 'Player',
   'a8000000-0000-0000-0000-000000000003');

set role authenticated;

-- The host opens the night with its rules on the row, as `sessionRow` sends it.
select as_user('a8000000-0000-0000-0000-000000000001');
insert into session (id, book_id, default_buyin, seat_count, started_at, status, rules)
values ('a8d00000-0000-0000-0000-000000000001', 'a8b00000-0000-0000-0000-000000000001',
        500, 6, now() - interval '1 hour', 'live',
        '[{"id":"kitty","name":"Group piggy bank","amount":10,"exemptPlayerIds":["a8c00000-0000-0000-0000-000000000003"]}]'::jsonb);
insert into session_seat (session_id, player_id) values
  ('a8d00000-0000-0000-0000-000000000001', 'a8c00000-0000-0000-0000-000000000001'),
  ('a8d00000-0000-0000-0000-000000000001', 'a8c00000-0000-0000-0000-000000000003');

select expect_rejected(
  $$update session set rules = '{"id":"kitty"}'::jsonb where id = 'a8d00000-0000-0000-0000-000000000001'$$,
  'the rules are a list or nothing');

select pass_night('a8d00000-0000-0000-0000-000000000001', 'a8c00000-0000-0000-0000-000000000002');

-- The phone it was passed to reads the night's rules, exemption included.
select as_user('a8000000-0000-0000-0000-000000000002');
select expect_eq(
  (select jsonb_array_length(rules -> 0 -> 'exemptPlayerIds') from session
    where id = 'a8d00000-0000-0000-0000-000000000001'),
  1, 'whoever was passed the night reads the rules it opened with');

-- ... and changes them, as `sessionPatch` does when a rule is edited mid-game.
update session
   set rules = rules || '[{"id":"kitchen","name":"Kitchen & drinks"}]'::jsonb
 where id = 'a8d00000-0000-0000-0000-000000000001';
select expect_eq(
  (select jsonb_array_length(rules) from session where id = 'a8d00000-0000-0000-0000-000000000001'),
  2, 'whoever records the night can change its rules');

-- A member in play watches the same night under the same rules.
select as_user('a8000000-0000-0000-0000-000000000003');
select expect_eq(
  (select jsonb_array_length(rules) from session where id = 'a8d00000-0000-0000-0000-000000000001'),
  2, 'a member in play reads the rules');
update session set rules = '[]'::jsonb where id = 'a8d00000-0000-0000-0000-000000000001';
select expect_eq(
  (select jsonb_array_length(rules) from session where id = 'a8d00000-0000-0000-0000-000000000001'),
  2, 'a member in play cannot change them');

-- A stranger reads nothing.
select as_user('a8000000-0000-0000-0000-000000000004');
select expect_eq(
  (select count(*) from session where id = 'a8d00000-0000-0000-0000-000000000001'),
  0, 'a stranger does not see the night at all');

reset role;

\o

select '--------------------------------------------------' as " ";
select 'NIGHT RULES TESTS PASSED' as " ";
select '--------------------------------------------------' as " ";
