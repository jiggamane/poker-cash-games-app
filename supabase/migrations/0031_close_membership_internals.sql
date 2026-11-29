-- =============================================================================
-- 0021's two internal functions, kept private on Supabase
-- =============================================================================
-- B108 again, for the file it named as next. 0021 closed `membership_of` and
-- `spend_host_night` with `revoke execute … from public`, which on a Supabase
-- project leaves the default grants to `anon` and `authenticated` standing.
-- Open, `membership_of` reads any account's plan and host night by its id, and
-- `spend_host_night` spends anybody's.
--
-- 0021 and 0022 reached the live project on 29 November, six weeks after they
-- were written — every migration from 0023 to 0030 had gone in before them —
-- and this went in with them, in the same session.
--
-- `pass_night` and the session trigger call both as their owner (security
-- definer), so closing them to the API costs neither anything.
-- =============================================================================

revoke execute on function membership_of(uuid, uuid)  from public, anon, authenticated;
revoke execute on function spend_host_night(uuid, uuid) from public, anon, authenticated;
