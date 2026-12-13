# 12–13 December: the first real night, recorded on a member's phone

What happened, what was done on the live project, and what is still open.
B132–B135 in `docs/bugs.md` are the faults; this is the record of the repair.

## What happened

- The host's phone had been reinstalled (TestFlight). It held no nights, its
  roster was re-typed with new ids, and its queue had been jammed since 27 Oct
  on `player_unique_name_per_book` (B133).
- 12 Dec, 11:2x UTC: the old book `3ce758b3-…` was renamed
  **"The Thursday game (Sept–Oct)"** so the phone could make a fresh book,
  **Kaklebi** (`f99d4b26-…`). It did; 8 players arrived. Nothing was deleted.
- Vahicka claimed his seat by code (13:28). Instead of the host opening the
  night and passing it, **he opened it on his own phone** (B134). It never left
  his phone: his queue is refused at `book_insert_needs_name`.
- The night: 45 entries, $39,000 in and $39,000 counted, ended 23:19:33 UTC.

## What was written to the live project, 13 Dec

From his `poker-club.backup` (not committed: it is the group's money), with the
app's own code — `closeOf()` from `apps/mobile/src/lib/closing.ts`, `timingOf()`
from `seatClock.ts` — bundled with esbuild and run once:

- `player` **Andro** `5ee7ffe4-ba98-47ae-9dea-e7975666915c` in Kaklebi,
  claimed by the host (B132: the host's own id is `seed-marek` on every phone).
- `session` `1d3e06c7-…` with the **same id and the same 45 entry ids** his
  phone holds, so it can never arrive twice; six seats; six counts.
- `settlement`, frozen: five transfers, identical to his Settle up screen —
  Andro → Levani 12,500 · Shono → Vahicka 5,890 · Shono → Levani 3,030 ·
  Shono → Oto 280 · Rati → Oto 1,400; total off table 3,710 (piggy 2,310 +
  food 1,400); `verifyNight` ok, 303 checks. No payments recorded.
- Ids mapped: `seed-marek` → Andro above; his five other players already had
  Kaklebi's ids (he pulled the roster when he claimed). Radka, a demo name not
  at the table, was left out. Rules have non-uuid ids (`kitchen`, `kitty`) and
  live only in `rules_snapshot`, as his queue could never have sent them.
- Every row shape was first run inside a transaction that raised and rolled
  back. That caught two server rules a hand import would have broken:
  `session_writer_guard` (no writer on insert) and
  `ledger_entry.created_by_user_id` (defaults to `auth.uid()`; set to the host).

## Still open

- His phone shows the night as counting with 62 waiting. Harmless — nothing in
  it can send — and it needs the B134 fix to clear.
- The Aug–Oct nights sit in the renamed book, not linked to Kaklebi (B133).
- Until B132 is fixed, a night recorded on the host's phone with the host
  seated may not send the host's own rows.

## 13 December — the August nights removed

The owner asked for every open night except 12 December's to go. Deleted on the
live project, in one transaction with `ledger_entry_no_delete` disabled inside
it and re-enabled before it committed (checked: `tgenabled = O`):

| Session | Started | What it held |
|---|---|---|
| `5aa32983-…` | 29 Aug 10:24 | 7 buy-ins, 2 rebuys, 1 spend, all in two minutes — a test |
| `71886a3a-…` | 29 Aug 12:24 | 34 rebuys to 23:10, $41,500 in, 4 cash-outs, never counted. The owner chose to delete it with the rest |
| `e30b2991-…` | 31 Aug | 3 seated, nothing recorded |

Seats, entries and everything else keyed by the session went with them by
cascade. The server now holds one session, 12 December's, settled. The phone
side is B136: `retiredNights.ts` forgets those three ids on launch.

## 13 December — the old group removed

At the owner's word, the book `3ce758b3-…`, renamed "The Thursday game
(Sept–Oct)" on 12 December for B133, was deleted with its 7 players and its
rules. It held no nights by then. The owner's account now hosts one book,
Kaklebi: 9 players, 1 night, settled. B133's line about the Aug–Oct nights
not being linked to Kaklebi is moot: those nights are gone.

## 13 December — the path, built

The hand import above is now the app's own: the host pastes the member's
`poker-club.backup` into Settings → **Restore from a backup**, and a night for
a group the host hosts goes into it — re-keyed by name onto the book's people,
settled with `closeOf`, queued and sent by the host's phone (B143,
`apps/mobile/src/lib/intoGroup.ts`). It keeps the session and entry ids, so
pasting the 12 December backup again changes nothing: the server already has
that session and it is skipped. O1 on a member's phone now points at passing
instead of opening (B134).

Checked on the live project the same day: **the owner's account hosts one book,
Kaklebi; no other book exists**, so nothing from Vahicka's phone ever made a
second group and there is nothing to merge or close.
