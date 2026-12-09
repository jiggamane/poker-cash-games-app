-- =============================================================================
-- 0033 — no watch links: only members see the action and the money
-- =============================================================================
-- APPLIED TO THE LIVE PROJECT 9 December 2026: redeem closed, no live grant.
-- Owner, 9 December: "no watch links needed for the app, only members see
-- action and money." docs/bugs.md B130.
--
-- A share link let anyone holding it watch a night — every buy-in, every
-- figure — with no account and no seat (0005). The app no longer offers one
-- (the "Share this night" row is gone from Settings). This closes the door on
-- the server, so a link already sitting in a group chat stops working too:
--
--   1. Nobody can redeem a link: redeem_share_token is closed to the API.
--      It had no grant of its own, so it ran on PUBLIC's default execute.
--   2. Every live grant is revoked — an UPDATE, as revoke_share_access always
--      did, so who was let in and when stays legible. The JWT hook stamps only
--      live grants, so a watcher loses the claim at their next token refresh,
--      within the hour.
--
-- KEPT, ON PURPOSE: share_grant, the hook, and the *_watcher_read policies.
-- With no way to create a live grant they read nothing; dropping them would
-- touch every policy on every money table for no gain, and reopening the door
-- is one GRANT if the owner ever wants it back. The tests that hold those
-- policies (02, 06, 07) reopen it for themselves and close it again.
-- =============================================================================

revoke execute on function redeem_share_token(text) from public, anon, authenticated;

update share_grant set revoked_at = now() where revoked_at is null;

comment on function redeem_share_token(text) is
  'CLOSED by 0033 (owner, 9 December: only members see the action and the money). Not executable through the API.';
