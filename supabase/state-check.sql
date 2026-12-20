-- =============================================================================
-- The Poker Club — what has actually been applied to this project?
-- =============================================================================
-- READ-ONLY. Paste the whole file into the Supabase SQL Editor and run it.
-- It writes nothing, locks nothing, and is safe on a live project.
--
-- One row per migration in supabase/migrations/, plus four rows for the things
-- that are not a migration but break the app just as completely. Every row says
-- either `ok` or exactly which file to run next.
--
-- Each probe looks for something that migration is the ONLY source of, so a
-- half-applied file shows up as missing rather than as applied.
--
-- Regenerate the file list with:  ls supabase/migrations/
-- Last checked against migrations 0001–0034.
-- =============================================================================

with c as (
  select table_name, column_name, column_default
    from information_schema.columns
   where table_schema = 'public'
),
p as (
  select pr.proname, pr.oid, pr.proacl
    from pg_proc pr
    join pg_namespace n on n.oid = pr.pronamespace
   where n.nspname = 'public'
),
probe as (
  select
    -- 0001 the eight tables, the append-only trigger, the policies
    (to_regclass('public.ledger_entry') is not null
     and exists (select 1 from pg_trigger where tgname = 'ledger_entry_no_update')) as m01,

    -- 0002 the close gate: a shortfall exists only if somebody signed for it
    (exists (select 1 from c where table_name = 'settlement'
                               and column_name = 'discrepancy_amount')
     and exists (select 1 from pg_constraint
                  where conname = 'settlement_discrepancy_is_confirmed')) as m02,

    -- 0003 rule_split rewritten, rounding_mode on the book
    (exists (select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid
              where t.typname = 'rule_split' and e.enumlabel = 'by_percent')
     and exists (select 1 from c where table_name = 'book'
                                   and column_name = 'rounding_mode')) as m03,

    -- 0004 spends: who covered it, and which group of them
    exists (select 1 from c where table_name = 'ledger_entry'
                              and column_name = 'spend_group') as m04,

    -- 0005 watcher access: the grant table and the JWT hook
    (to_regclass('public.share_grant') is not null
     and exists (select 1 from p where proname = 'custom_access_token_hook')
     and exists (select 1 from p where proname = 'redeem_share_token')) as m05,

    -- 0006 sync contract: the unique index on rule order became a plain one
    (exists (select 1 from pg_indexes where schemaname = 'public'
                                        and indexname = 'money_rule_order_idx')
     and not exists (select 1 from pg_indexes where schemaname = 'public'
                                        and indexname = 'money_rule_order_unique')) as m06,

    -- 0007 player identity: invites, and the member read policies
    (to_regclass('public.player_invite') is not null
     and exists (select 1 from p where proname = 'redeem_player_invite')
     and exists (select 1 from pg_policies where schemaname = 'public'
                                             and policyname = 'book_member_read')) as m07,

    -- 0008 verification: the audit verdict on a settled night
    exists (select 1 from c where table_name = 'settlement'
                              and column_name = 'verification') as m08,

    -- 0009 invite privacy: every refusal padded to the same floor
    (exists (select 1 from p where proname = 'pad_refusal')
     and exists (select 1 from p where proname = 'invite_refusal_floor')) as m09,

    -- 0010 night_header: the header a watcher is allowed to read
    exists (select 1 from p where proname = 'night_header') as m10,

    -- 0011 preview shows the host's name as well
    exists (select 1 from p where proname = 'preview_player_invite'
                              and pg_get_function_result(oid) like '%host_name%') as m11,

    -- 0012 a per-player code lasts a month; revoke resets the seat
    exists (select 1 from c where table_name = 'player_invite'
                              and column_name = 'expires_at'
                              and column_default like '%mon%') as m12,

    -- 0013 the night carries its own rounding, and night_header hands it out
    (exists (select 1 from c where table_name = 'session'
                               and column_name = 'rounding_mode')
     and exists (select 1 from p where proname = 'night_header'
                                   and pg_get_function_result(oid) like '%rounding_mode%')) as m13,

    -- 0014 the rest of what the phone knows: the group's own settings, which
    -- table is which, the roster's standing answers, and who has paid
    (exists (select 1 from c where table_name = 'book'
                               and column_name = 'currency_code')
     and exists (select 1 from c where table_name = 'player'
                                   and column_name = 'pays_kitty')
     and to_regclass('public.transfer_payment') is not null) as m14,

    -- 0015 fees: the period rounding type is made there and nowhere else
    exists (select 1 from pg_type where typname = 'rule_period_rounding') as m15,

    -- 0018 accounts: the plan table, its reader, and the gate on a new book
    (to_regclass('public.entitlement') is not null
     and exists (select 1 from p where proname = 'my_plan')
     and exists (select 1 from pg_policies where tablename = 'book'
                                            and policyname = 'book_insert_needs_plan')) as m18,

    -- 0016 a night can be passed to another phone
    (exists (select 1 from c where table_name = 'session'
                               and column_name = 'writer_user_id')
     and to_regclass('public.night_handover') is not null
     and exists (select 1 from p where proname = 'redeem_night_handover')) as m16,

    -- 0017 late changes kept, and a code alone takes a night
    (to_regclass('public.night_late_change') is not null
     and exists (select 1 from p where proname = 'hand_in_late_changes')) as m17,

    -- 0019 every table a watcher reads is on the live feed (B95). On a project
    -- with no realtime publication at all this reads missing, which is right:
    -- a watcher's screen would never update.
    exists (select 1 from pg_publication_tables
             where pubname = 'supabase_realtime' and schemaname = 'public'
               and tablename = 'final_count') as m19,

    -- 0020 the game goes to a person by name: the log, and the pass
    (to_regclass('public.night_pass') is not null
     and exists (select 1 from p where proname = 'pass_night')
     and exists (select 1 from p where proname = 'night_role')) as m20,

    -- 0021 the plan is a tier and Regular's host night is counted
    (to_regclass('public.host_night') is not null
     and exists (select 1 from p where proname = 'my_membership')
     and exists (select 1 from p where proname = 'roster_membership')) as m21,

    -- 0022 one set of names: the plan check reads regular / full
    exists (select 1 from pg_constraint
             where conname = 'entitlement_plan_check'
               and pg_get_constraintdef(oid) like '%full%'
               and pg_get_constraintdef(oid) not like '%pro%') as m22,

    -- 0023 keep awake: the daily workflow's heartbeat
    exists (select 1 from p where proname = 'keep_awake') as m23,

    -- 0024 deleting an account: the function, and a group that may lose its host
    (exists (select 1 from p where proname = 'delete_my_account')
     and exists (select 1 from pg_constraint where conname = 'book_hostless_is_closed')) as m24,

    -- 0025 a hand-off remembers its seats, so a deleted account keeps its name
    (exists (select 1 from c where table_name = 'night_pass' and column_name = 'from_player_id')
     and exists (select 1 from c where table_name = 'night_late_change' and column_name = 'from_player_id')) as m25,

    -- 0026 the internals of 0024/0025 closed to the API by name (B108)
    (exists (select 1 from p where proname = 'release_seat')
     and not has_function_privilege('authenticated', 'release_seat(uuid)', 'execute')
     and not has_function_privilege('anon', 'release_seat(uuid)', 'execute')) as m26,

    -- 0027 nobody gives themselves a founder plan through the API (B108)
    (exists (select 1 from p where proname = 'grant_founder')
     and not has_function_privilege('authenticated', 'grant_founder(uuid)', 'execute')
     and not has_function_privilege('anon', 'grant_founder(uuid)', 'execute')) as m27,

    -- 0028 a dashboard invite is Free: the founder trigger is gone
    not exists (select 1 from pg_trigger where tgname = 'auth_user_dashboard_invite') as m28,

    -- 0029 names: the account's own name, and the admin's seat bound (B48)
    (to_regclass('public.profile') is not null
     and exists (select 1 from p where proname = 'bind_my_seat')) as m29,

    -- 0030 a player names their own seat; a group needs a named admin
    (exists (select 1 from c where table_name = 'player' and column_name = 'admin_name')
     and exists (select 1 from pg_policies where tablename = 'book'
                                            and policyname = 'book_insert_needs_name')) as m30,

    -- 0031 0021's internals closed to the API by name (B108)
    (exists (select 1 from p where proname = 'spend_host_night')
     and not has_function_privilege('authenticated', 'spend_host_night(uuid,uuid)', 'execute')
     and not has_function_privilege('anon', 'membership_of(uuid,uuid)', 'execute')
     and not has_function_privilege('authenticated', 'membership_of(uuid,uuid)', 'execute')) as m31,

    -- 0032 seats and periods: the period helper, one seat per person per book,
    -- my_seats, and the ticket that moves a phone's seats into an account
    (exists (select 1 from p where proname = 'regular_period')
     and exists (select 1 from pg_indexes where schemaname = 'public'
                                         and indexname = 'player_one_seat_per_person')
     and exists (select 1 from p where proname = 'my_seats')
     and exists (select 1 from p where proname = 'adopt_seats')) as m32,

    -- 0033 no watch links: nobody can redeem one (B130)
    (not has_function_privilege('authenticated', 'redeem_share_token(text)', 'execute')
     and not has_function_privilege('anon', 'redeem_share_token(text)', 'execute')) as m33,

    -- 0034 simultaneous entry: the per-person lock, and a deleted night stays spent (B131)
    (exists (select 1 from p where proname = 'lock_host_night')
     and not has_function_privilege('authenticated', 'lock_host_night(uuid)', 'execute')
     and exists (select 1 from information_schema.referential_constraints
                  where constraint_name = 'host_night_session_id_fkey'
                    and delete_rule = 'SET NULL')) as m34,

    -- 0035 live nights for the table: an unsettled night is read by those in play
    (exists (select 1 from p where proname = 'can_see_night')
     and exists (select 1 from pg_policies where schemaname = 'public'
                                         and policyname = 'ledger_entry_member_read'
                                         and qual like '%can_see_night%')) as m35,

    -- 0036 four-character invites: the seat's code has its own maker
    (exists (select 1 from p where proname = 'new_seat_code')
     and not has_function_privilege('authenticated', 'new_seat_code()', 'execute')) as m36,

    -- 0037 four tries: checking a code is counted, and anon cannot check at all
    (exists (select 1 from p where proname = 'my_invite_tries')
     and not has_function_privilege('anon', 'preview_player_invite(text)', 'execute')) as m37,

    -- 0039 night rules: an unsettled night carries the rules it is played under
    exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'session'
               and column_name = 'rules') as m39,

    -- not a migration, but the app is broken without them
    (select count(*) from information_schema.tables
      where table_schema = 'public'
        and table_name in ('book','player','session','session_seat','ledger_entry',
                           'money_rule','final_count','settlement','share_grant',
                           'player_invite','transfer_payment','night_handover',
                           'night_late_change','night_pass')) = 14 as tables_ok,

    not exists (select 1 from pg_tables
                 where schemaname = 'public' and not rowsecurity) as rls_ok,

    exists (select 1 from p where proname = 'custom_access_token_hook'
                              and array_to_string(proacl, ',') like '%supabase_auth_admin=X%') as hook_grant_ok
)
select v.n,
       v.item,
       case when v.n = 93 then 'by hand'
            when v.ok    then 'ok'
            else              'MISSING' end as state,
       v.fix
  from probe x,
  lateral (values
    ( 1, '0001 schema, append-only ledger, policies', x.m01, 'run supabase/migrations/0001_init.sql'),
    ( 2, '0002 close gate',                           x.m02, 'run supabase/migrations/0002_close_gate.sql'),
    ( 3, '0003 split rules, rounding, due kind',      x.m03, 'run supabase/migrations/0003_split_rules.sql'),
    ( 4, '0004 spends',                               x.m04, 'run supabase/migrations/0004_spends.sql'),
    ( 5, '0005 watcher access + JWT hook',            x.m05, 'run supabase/migrations/0005_watcher_access.sql'),
    ( 6, '0006 sync contract fixes',                  x.m06, 'run supabase/migrations/0006_sync_contract_fixes.sql'),
    ( 7, '0007 player identity + member reads',       x.m07, 'run supabase/migrations/0007_player_identity.sql'),
    ( 8, '0008 verification column',                  x.m08, 'run supabase/migrations/0008_verification.sql'),
    ( 9, '0009 invite privacy (timing floor)',        x.m09, 'run supabase/migrations/0009_invite_privacy.sql'),
    (10, '0010 night_header',                         x.m10, 'run supabase/migrations/0010_night_header.sql'),
    (11, '0011 preview shows the host',               x.m11, 'run supabase/migrations/0011_preview_host.sql'),
    (12, '0012 invite lifetime + seat reset',         x.m12, 'run supabase/migrations/0012_invite_lifetime_and_reset.sql'),
    (13, '0013 the night carries its rounding',       x.m13, 'run supabase/migrations/0013_night_rounding.sql'),
    (14, '0014 group settings, table name, roster, who has paid',
                                                      x.m14, 'run supabase/migrations/0014_the_whole_book.sql'),
    (15, '0015 fees',                                 x.m15, 'run supabase/migrations/0015_fees.sql'),
    (16, '0016 pass the book to another phone',       x.m16, 'run supabase/migrations/0016_pass_the_book.sql'),
    (17, '0017 nothing lost when a night moves',      x.m17, 'run supabase/migrations/0017_nothing_lost.sql'),
    (18, '0018 plans, promo codes, a plan to start a group',
                                                      x.m18, 'run supabase/migrations/0018_accounts.sql — then seed app_admin, docs/accounts-roadmap.md'),
    (19, '0019 counts, guests and rules on the live feed', x.m19, 'run supabase/migrations/0019_live_feed.sql'),
    (20, '0020 the game is passed to a person by name', x.m20, 'run supabase/migrations/0020_pass_to_a_person.sql'),
    (21, '0021 membership: tiers, and Regular''s host night', x.m21, 'run supabase/migrations/0021_membership.sql'),
    (22, '0022 one set of plan names: Free, Regular, Full', x.m22, 'run supabase/migrations/0022_tier_names.sql'),
    (23, '0023 keep awake: the daily heartbeat',        x.m23, 'run supabase/migrations/0023_keep_awake.sql'),
    (24, '0024 deleting an account',                    x.m24, 'run supabase/migrations/0024_delete_account.sql'),
    (25, '0025 a deleted account keeps its name on hand-offs', x.m25, 'run supabase/migrations/0025_names_stay.sql'),
    (26, '0026 internal functions closed to the API',  x.m26, 'run supabase/migrations/0026_close_internal_functions.sql'),
    (27, '0027 grant_founder closed to the API',       x.m27, 'run supabase/migrations/0027_close_grant_founder.sql'),
    (28, '0028 a dashboard invite is Free',            x.m28, 'run supabase/migrations/0028_invite_is_free.sql'),
    (29, '0029 names: your name, and the admin''s seat', x.m29, 'run supabase/migrations/0029_names.sql'),
    (30, '0030 your own name on your seat; a named admin', x.m30, 'run supabase/migrations/0030_your_own_name.sql'),
    (31, '0031 0021''s internals closed to the API',  x.m31, 'run supabase/migrations/0031_close_membership_internals.sql'),
    (32, '0032 seats and periods (audit, 9 December)', x.m32, 'run supabase/migrations/0032_seats_and_periods.sql'),
    (33, '0033 no watch links (owner, 9 December)',     x.m33, 'run supabase/migrations/0033_no_watch_links.sql'),
    (34, '0034 simultaneous entry (race fixes)',        x.m34, 'run supabase/migrations/0034_simultaneous_entry.sql'),
    (35, '0035 live nights for the table (owner, 13 December)', x.m35, 'run supabase/migrations/0035_live_nights_for_the_table.sql'),
    (36, '0036 four-character invites (owner, 13 December)', x.m36, 'run supabase/migrations/0036_four_character_invites.sql'),
    (37, '0037 four tries at a code (owner, 13 December)', x.m37, 'run supabase/migrations/0037_four_tries.sql'),
    (39, '0039 a night carries its rules (B155, 20 December)', x.m39, 'run supabase/migrations/0039_night_rules.sql'),
    (90, 'all fourteen tables present',                  x.tables_ok,     'a migration above is missing — fix those first'),
    (91, 'row-level security on every public table',  x.rls_ok,        'STOP. Some table is readable by anyone. Do not put real money in this project until it is fixed.'),
    (92, 'JWT hook executable by supabase_auth_admin', x.hook_grant_ok, 'run supabase/migrations/0005_watcher_access.sql'),
    (93, 'CHECK BY HAND — Auth > Hooks > Customize Access Token > public.custom_access_token_hook, and Auth > Sign In/Providers > Anonymous sign-ins', false, 'neither toggle is visible from SQL. See docs/auth-test-period.md steps 2 and 3.')
  ) as v(n, item, ok, fix)
 where not v.ok or v.n < 90
 order by v.n;
