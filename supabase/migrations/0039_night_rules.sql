-- =============================================================================
-- 0039 — the rules a night is being played under travel with the night (B155)
-- =============================================================================
-- APPLIED TO THE LIVE PROJECT 20 December 2026, before any build that reads or
-- writes the column: the pull names it in its select, and a project without it
-- would refuse every pull.
-- It is in that project's migration history as `0038_night_rules`: it was
-- applied an hour before `0038_can_open_games.sql` reached `main` from another
-- session and took the number. Same statement, one column.
--
-- 15 December: Andro opened a night and passed it to Vahicka. Vahicka's phone
-- read the night off the server, as a phone taking a night must — and the
-- server held no rules for it. `money_rule` is the BOOK's standing list, and
-- the two rules every group starts with never reached it (their ids are not
-- uuids, so the phone does not queue them); an exemption and a hand-typed share
-- have no column there by design (0013). Until a night closed, the only copy of
-- the rules it was being played under was on the phone that opened it.
--
-- So the passed night was recorded and closed under no rules at all: no food,
-- no piggy bank, ₾0 off the table. docs/incident-2026-12-15-passed-night.md.
--
-- `session.rules` is the night's own list while it is being played — the same
-- JSON the close later freezes as `settlement.rules_snapshot`, exemptions and
-- hand-typed shares included. Written by whoever records the night, when it
-- opens and whenever a rule changes; read by a phone taking or watching it.
-- Once the night is settled the settlement's snapshot is the authority and
-- this column is history.
--
-- Nothing else moves. The existing policies already say who may write a
-- session row (its host, and whoever it was passed to) and who may read one.
-- =============================================================================

alter table session
  add column rules jsonb
  constraint session_rules_is_a_list check (rules is null or jsonb_typeof(rules) = 'array');

comment on column session.rules is
  'The money rules this night is being played under, as the phone recording it holds them (B155). Null on a night opened before 0039. A settled night''s rules are settlement.rules_snapshot.';
