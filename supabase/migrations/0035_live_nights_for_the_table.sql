-- =============================================================================
-- 0035 — a night being played is read by the table, not by the whole group
-- =============================================================================
--
-- Owner, 13 December: "live watching should be available only to those in
-- play (or game admins)".
--
-- Until now every member of a book read every night in it, live ones included
-- (`*_member_read`, 0007). A settled night stays that way: it is the group's
-- history, and a member's stats are read from it. A night NOT YET SETTLED —
-- live or being counted — is read only by:
--
--   * the host of the book,
--   * whoever is recording it (`session.writer_user_id`, 0016/0020),
--   * either side of a hand-off of it (`night_pass`, 0020), or whoever took it
--     with a code (`night_handover`, 0016) — the game admins,
--   * a member in play at it: their claimed seat is seated there
--     (`session_seat`), or named on one of its entries (`ledger_entry`).
--
-- The rule is one function, `can_see_night`, and each member policy on a
-- night's tables becomes that function: one definition, so the six tables
-- cannot disagree about who is at the table. Security definer, like
-- `is_book_member` beside it, so it reads `session_seat` and `player` without
-- their own policies — which would ask this function again.
--
-- What it does not touch: writing (`can_write_session`), the host's own read
-- policies, `night_role` and `night_pass_read` (who records it, no money), and
-- the book's roster and rules, which are the group's.
-- =============================================================================

create or replace function public.can_see_night(target_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1
      from session s
     where s.id = target_session_id
       and (
         is_book_host(s.book_id)
         or s.writer_user_id = auth.uid()
         or (s.status = 'settled' and is_book_member(s.book_id))
         or exists (
           select 1
             from session_seat ss
             join player p on p.id = ss.player_id
            where ss.session_id = s.id
              and p.claimed_by_user_id = auth.uid()
         )
         -- In play by the money, too: a buy-in names the player even where a
         -- seat row is missing, and nobody with money on the table is kept out.
         or exists (
           select 1
             from ledger_entry le
             join player p on p.id = le.player_id
            where le.session_id = s.id
              and p.claimed_by_user_id = auth.uid()
         )
         or exists (
           select 1
             from night_pass np
            where np.session_id = s.id
              and (np.from_user = auth.uid() or np.to_user = auth.uid())
         )
         -- And by 0016's codes, which some nights moved by before 0020.
         or exists (
           select 1
             from night_handover h
            where h.session_id = s.id
              and h.redeemed_by = auth.uid()
         )
       )
  );
$$;

revoke all on function public.can_see_night(uuid) from public, anon;
grant execute on function public.can_see_night(uuid) to authenticated;

drop policy if exists session_member_read on public.session;
create policy session_member_read on public.session
  for select to authenticated using (can_see_night(id));

drop policy if exists session_seat_member_read on public.session_seat;
create policy session_seat_member_read on public.session_seat
  for select to authenticated using (can_see_night(session_id));

drop policy if exists ledger_entry_member_read on public.ledger_entry;
create policy ledger_entry_member_read on public.ledger_entry
  for select to authenticated using (can_see_night(session_id));

drop policy if exists final_count_member_read on public.final_count;
create policy final_count_member_read on public.final_count
  for select to authenticated using (can_see_night(session_id));

drop policy if exists settlement_member_read on public.settlement;
create policy settlement_member_read on public.settlement
  for select to authenticated using (can_see_night(session_id));

drop policy if exists transfer_payment_member_read on public.transfer_payment;
create policy transfer_payment_member_read on public.transfer_payment
  for select to authenticated using (can_see_night(session_id));
