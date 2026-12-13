-- =============================================================================
-- Four tries at a code — 0037
-- =============================================================================
--   Hana    hosts "Sundays", with an empty seat for Tomas and a live code
--   Gus     a guesser with an account
--   Tomas   the person the code is for
--
-- What it holds (owner, 13 December: "limit the number of code entry attempts
-- to 4"):
--   * checking a code needs a session; anon cannot call it at all
--   * three misses leave one try; the fourth locks checking for an hour
--   * locked, even the live code is refused, and so is a claim
--   * a claim spends only a code the caller has just checked
--   * a hit clears the count; a lock whose hour is up starts it again
--
-- Run with: npm run db:verify
-- =============================================================================

\set ON_ERROR_STOP on
\set QUIET on

create or replace function expect_0037(ok boolean, label text)
returns void
language plpgsql
as $$
begin
  if ok is distinct from true then
    raise exception 'TEST FAILED: %', label;
  end if;
end;
$$;

-- The message a statement raises, or null if it did not raise.
create or replace function raised_0037(stmt text)
returns text
language plpgsql
as $$
begin
  execute stmt;
  return null;
exception when others then
  return sqlerrm;
end;
$$;

create or replace function as_0037(uid text)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'is_anonymous', true)::text, false);
end;
$$;

\o /dev/null

insert into auth.users (id, email) values
  ('71a00000-0000-0000-0000-000000000001', 'hana4@example.com'),
  ('71a00000-0000-0000-0000-000000000002', null),
  ('71a00000-0000-0000-0000-000000000003', null);

insert into book (id, host_user_id, group_name) values
  ('72a00000-0000-0000-0000-000000000001', '71a00000-0000-0000-0000-000000000001', 'Sundays');

insert into player (id, book_id, display_name) values
  ('73a00000-0000-0000-0000-000000000001', '72a00000-0000-0000-0000-000000000001', 'Tomas');

insert into player_invite (id, book_id, player_id, code, created_by, expires_at) values
  ('74a00000-0000-0000-0000-000000000001', '72a00000-0000-0000-0000-000000000001',
   '73a00000-0000-0000-0000-000000000001', 'T7KQ',
   '71a00000-0000-0000-0000-000000000001', now() + interval '7 days');

-- =============================================================================
-- 1. No session, no check
-- =============================================================================

select expect_0037(not has_function_privilege('anon', 'preview_player_invite(text)', 'execute'),
  'anon cannot check a code');
select expect_0037(not has_function_privilege('anon', 'redeem_player_invite(text)', 'execute'),
  'anon cannot claim one');
select expect_0037(not has_function_privilege('authenticated', 'invite_locked_until(uuid)', 'execute'),
  'the lock reader is internal');

-- =============================================================================
-- 2. Four misses lock checking
-- =============================================================================

set role authenticated;
select as_0037('71a00000-0000-0000-0000-000000000002');

select expect_0037((select tries_left from my_invite_tries()) = 4, 'a stranger starts with four tries');

select count(*) from preview_player_invite('AAAA');
select count(*) from preview_player_invite('BBBB');
select count(*) from preview_player_invite('CCCC');
select expect_0037((select tries_left from my_invite_tries()) = 1, 'three misses leave one try');
select expect_0037((select locked_until from my_invite_tries()) is null, 'and no lock yet');

select count(*) from preview_player_invite('DDDD');
select expect_0037((select tries_left from my_invite_tries()) = 0, 'the fourth miss leaves none');
select expect_0037((select locked_until from my_invite_tries()) > now() + interval '59 minutes',
  'and locks checking for an hour');

select expect_0037(raised_0037($$select * from preview_player_invite('T7KQ')$$) = 'Too many codes tried.',
  'locked, even the live code is refused');
select expect_0037(raised_0037($$select redeem_player_invite('T7KQ')$$) = 'Too many codes tried.',
  'and so is a claim');

-- =============================================================================
-- 3. A claim spends only a code the caller has just checked
-- =============================================================================

select as_0037('71a00000-0000-0000-0000-000000000003');
select expect_0037(raised_0037($$select redeem_player_invite('T7KQ')$$) = 'This invite cannot be used.',
  'a live code that was not checked first cannot be claimed');

select count(*) from preview_player_invite('ZZZZ');
select count(*) from preview_player_invite('YYYY');
select expect_0037((select player_name from preview_player_invite('t7kq ')) = 'Tomas',
  'checked, it names the seat');
select expect_0037((select tries_left from my_invite_tries()) = 4, 'and a hit clears the count');
select expect_0037(redeem_player_invite('T7KQ') = '73a00000-0000-0000-0000-000000000001',
  'and the checked code is claimed');

-- =============================================================================
-- 4. A lock whose hour is up starts the count again
-- =============================================================================

reset role;
update invite_tries set locked_until = now() - interval '1 second'
 where user_id = '71a00000-0000-0000-0000-000000000002';
set role authenticated;
select as_0037('71a00000-0000-0000-0000-000000000002');

select expect_0037((select tries_left from my_invite_tries()) = 4, 'the hour up, four tries again');
select count(*) from preview_player_invite('EEEE');
select expect_0037((select tries_left from my_invite_tries()) = 3, 'and a miss counts from one');

reset role;
select set_config('request.jwt.claims', '', false);

\o

select '--------------------------------------------------' as " ";
select 'FOUR TRIES TESTS PASSED' as " ";
