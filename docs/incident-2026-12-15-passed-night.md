# 15 December: a night passed to Vahicka that never reached the server

What happened, what is on the live project, and what is still to do. B145 in
`docs/bugs.md` is the fault.

## What happened

- 18:14 (Tbilisi) Andro opened the night `dab55d51-0063-484a-92de-214dcb876c2e`
  in Kaklebi; 8 entries reached the server, the last at 18:28.
- 18:35 he passed it to Vahicka; Vahicka's phone (build 5) took it at 18:38.
- From then on nothing left Vahicka's phone: its queue was halted behind
  B134's 12 December night, refused (403 on `session`) every drain. Every
  watcher read the table as it stood at the pass.
- The night ended 02:59 on his phone and was closed there. His Sessions list
  showed only the old night afterwards, but his phone was still asking the
  server about this session at 03:04, so it very likely still holds it.

## On the live project, 17 Dec

Unchanged: session `live`, writer Vahicka, 8 entries, no counts, no
settlement. Nothing written by hand.

## The night, from the settled screen on his phone

Results before deductions (₾): Andro +13,600 · Vahicka +5,200 · Levani +3,200
· Nika +2,000 · Oto −500 · Shono −2,800 · Goga −9,000 · Rati −11,700.

Owner, 16 Dec: food was **₾1,200, fronted by Vahicka**; **Nika never pays the
piggy bank**. With the group's 12 December rules (Kitchen & drinks by win,
winners only; piggy 10% of a win; Shono, Goga and Nika exempt; tens) the
engine gives: Andro +11,560 · Vahicka +5,620 (+ holds piggy 2,200) · Levani
+2,720 · Nika +1,900; ₾3,400 off the table. The owner was sent the app's own
settled screen with these figures.

## The plan (owner's choice, 16 Dec)

1. Build 13 (`6fe67f9`, has the B145 fix) is in TestFlight. It has to be added
   to Vahicka's tester group in App Store Connect; nothing else is asked of
   him. When his phone updates and opens with signal it sends the real night.
2. Then check the server against the figures above.
3. **Nika:** he is not in Kaklebi yet. His phone's night will add him; only
   then set `player.pays_kitty = false` for him. Creating him first would
   put a second Nika id against the name his phone sends (B133's shape).
4. If it has not arrived by the time the owner meets Vahicka: his backup
   (Settings → Copy a backup), written in as 13 December's was. Restore on
   the host's phone will NOT do it — it skips a night the server already
   holds (B146).
5. Last resort, only on the owner's word: a results-only record from the
   figures above.

Payment tracking is out of the app (`PAYMENTS_HIDDEN`); the owner does not
want payment statuses recorded for this night.
