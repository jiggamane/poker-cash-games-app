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

## 18 December — it arrived

Vahicka's backup (exported 18 Dec 14:37 UTC) was sent over; by then it was not
needed. The night had already reached the live project at **10:50 UTC** from
his phone, by plan step 1:

- session `dab55d51-…` `settled`; **53 entries, the same ids and amounts as the
  backup**, including the unpaid ₾1,200 spend, its void, and the ₾1,200 spend
  fronted by Vahicka. Counts ₾53,000 against ₾53,000 in.
- settlement frozen, `verifyNight` ok (393 checks), seven transfers identical
  to the backup's: Rati → Andro 11,700 · Goga → Vahicka 5,200 · Goga → Levani
  3,200 · Goga → Nika 600 · Shono → Andro 1,900 · Shono → Nika 900 · Oto →
  Nika 500.
- Nika (`648186fa-…`) and **Nikusha** (`4f731230-…`) were created in Kaklebi by
  that send. Nikusha was seated with no entries and no count.
- Step 3 done: `player.pays_kitty = false` for Nika.

**The settlement was not the one the owner chose.** His phone closed the
night with **no rules** (`rules_snapshot` `[]`, `total_off_table` 0): no
Kitchen & drinks, no piggy bank, and the ₾1,200 he fronted for food not paid
back. Its seven transfers were the gross ones listed above.

## 18 December — re-settled with the group's rules (owner's word)

Computed with the app's own `closeOf()` over the server's 53 entries (an md5
over id, seq, type, player, payer, amount and correction of every entry
matched the server before anything was written), with 12 December's two rules
as the server holds them — Kitchen & drinks, by win, winners only, collector
Andro; Group piggy bank, 10% of a win, winners only, collector Vahicka, with
**Shono, Goga and Nika exempt** — and rounding to tens.

Result, identical to the 16 Dec figures: Andro +11,560 · Vahicka +7,820
(+5,620 his own, +2,200 the piggy he holds) · Levani +2,720 · Nika +1,900 ·
Oto −500 · Shono −2,800 · Goga −9,000 · Rati −11,700; ₾3,400 off the table
(food 1,200 + piggy 2,200). `verifyNight` ok, 406 checks.

Transfers: Rati → Andro 11,560 · Rati → Vahicka 140 · Goga → Vahicka 7,680 ·
Goga → Levani 1,320 · Shono → Nika 1,900 · Shono → Levani 900 · Oto → Levani
500.

Written in one transaction: the frozen settlement row **deleted and replaced**
(the freeze trigger only guards UPDATE; there is one row per session), its
`inputs_snapshot` kept as it was plus `roundingMode: "tens"`, and
`session.rounding_mode` set to `tens`. No ledger entry was touched.

Still open: a phone that already holds the gross settlement (Vahicka's, and
any that pulled it between 10:50 and 15:33 UTC) may keep showing it until it
pulls the night again. **Nikusha** (`4f731230-…`) was seated with nothing
recorded and may be a duplicate of Nika; left as he is.

## 18 December — Nikusha removed (owner: a duplicate of Nika)

Nothing on the server pointed at him — no seat, entry, count, rule, payment,
invite or pass — except this night's settlement, whose `inputs_snapshot` listed
him among the players and in `timing.minutesByPlayer`, with no money. In one
transaction the settlement row was replaced again with him taken out of those
two lists (rules, transfers, total and verification copied unchanged) and his
`player` row deleted. `closeOf` over the snapshot without him gives the same
seven transfers and ₾3,400; verification ok. Kaklebi now has one Nika.

## 20 December — why a phone still showed no deductions, and what closes it

Owner, 20 Dec: 15 December opens with the scores and no deductions. Both halves
of this note's "still open" were the cause, and both are bugs now:

- **B155, why the night closed with no rules at all.** A live night's rules
  never reached the server (`money_rule` is empty on the live project: the two
  standing rules have non-uuid ids and are never queued; exemptions have no
  column). The phone a night is passed to reads its rules off the server and
  found none. `0039_night_rules.sql` — `session.rules`, applied to the live
  project 20 Dec — carries the night's own list from open to close.
- **B156, why the corrected settlement never reached his phone.** A phone that
  pulled the night between 10:50 and 15:34 UTC on the 18th froze the rule-less
  answer and never asked again. The pull now holds every settled night's
  figures against the server's and takes the server's copy where they differ.

The server was read again on 20 Dec and is right: ₾3,400 off the table, the
seven transfers above. Nothing was written to this night. A phone shows it once
it runs a build with the B156 fix and has pulled (on open, or Settings → Fetch
my nights).

## 20 December — seen right on the owner's phone

Build 16 (`8bf0e24`, with B156's replaced-settlement pull) installed on the
owner's phone: 15 December now reads the re-settled figures (Andro +₾11,560).
Owner's word, 20 Dec. Vahicka's phone not yet checked.
