-- =============================================================================
-- No watch links — 0033 (B130)
-- =============================================================================
--   * no signed-in phone, anonymous or not, can redeem a share link
--
-- Run with: npm run db:verify
-- =============================================================================

\set ON_ERROR_STOP on
\set QUIET on

do $$
begin
  if has_function_privilege('authenticated', 'redeem_share_token(text)', 'execute') then
    raise exception 'TEST FAILED: a signed-in phone can still redeem a watch link';
  end if;
  if has_function_privilege('anon', 'redeem_share_token(text)', 'execute') then
    raise exception 'TEST FAILED: a signed-out caller can still redeem a watch link';
  end if;
end;
$$;

-- What a phone actually hits: the call itself is refused.
insert into session (id, book_id, default_buyin, seat_count, started_at, share_token)
select 'a9400000-0000-0000-0000-000000000001', id, 500, 8, now(), 'no-watch-link-token'
  from book where closed_at is null limit 1;

set role authenticated;
set request.jwt.claims = '{"sub":"a9400000-0000-0000-0000-000000000009","is_anonymous":true}';
do $$
begin
  begin
    perform redeem_share_token('no-watch-link-token');
  exception when insufficient_privilege then
    return;
  end;
  raise exception 'TEST FAILED: redeeming a watch link was accepted';
end;
$$;
reset role;
reset request.jwt.claims;

-- The revoke of grants already live is a one-time data step, checked on the
-- live project when 0033 is applied; fixtures in 13 and 16 seed grants of their
-- own as postgres, so it is not asserted here.

select '--------------------------------------------------' as " ";
select 'NO WATCH LINKS TESTS PASSED' as " ";
