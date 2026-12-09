# Audit, 9 December: invitations, sign-up, joining and opening clubs

Asked for after the 7 December incident (`docs/incident-2026-12-07-sign-in.md`).
Three read-only reviews of the code, one per area, then the serious findings
checked against the source by hand. **Fixes are going in one by one; each row says when.** Each one
gets a B-number in `docs/bugs.md` when its fix starts, as that file requires.

Also run: `npm run check` (pass), `npm run db:verify` (pass), the live
project's `state-check.sql` probes (all 31 migrations present, RLS on every
table). Watcher hook and anonymous sign-in are on: the 7 December logs show
both running.

## Serious — can lose a game night, a seat, or money

| # | What | Where | Checked |
|---|---|---|---|
| 1 | **The 8 December confirmation fix has a gap.** supabase-js refreshes the anonymous token by itself (cold start, or near expiry). The refreshed user is already a person, so `checkConfirmedElsewhere` returns false, nothing goes to `/auth-callback`, the name is never asked, *Check your email* stays up, and *Send another link* is the silent no-op of B119 again. | `confirmElsewhere.ts:57`, `plan.ts` `again` | **fixed, B120** |
| 2 | **A host who also sits in someone else's group skips the Open-game gate.** The phone remembers one claimed seat for all groups (`identity.ts` `CLAIMED_KEY`), so the host's own membership is not found and reads as Full/unknown. The server then refuses the night (`host_night_gate`), the queue stops at that refusal by design, and the night stays on the phone until the plan renews — then spends the new period's night on an old game. Also reachable starting offline. | `membershipStore.ts:76`, `identity.ts:24` | **fixed, B122** |
| 3 | **Regular's billing period is wrong for plans started on the 29th–31st.** `age()` counts 0 months from 31 Jan to 28 Feb, so the computed period has already ended: either refused with a date in the past, or any number of nights allowed. Reviewer reproduced it on a scratch Postgres. | `0022_tier_names.sql:120` | **fixed, B124 — 0032 live 9 Dec** |
| 4 | **One invite code, two phones at once: both succeed, the second takes the seat.** The live invite is read without a lock and the update has no `claimed_by_user_id is null` guard; nothing in the schema stops one user holding two seats in a book either. Needs near-simultaneous taps — a code posted in a group chat. | `0009_invite_privacy.sql:128,177` | **fixed, B125 — 0032 live 9 Dec** |
| 5 | **Signing in to an existing account on a phone that claimed a seat orphans the seat.** The seat stays on the dead anonymous user id; only a host reset fixes it. Settings tells this person to sign in *to keep* their seat. Opening a new account is fine (same user id). | `supabase.ts` `sendSignInLink`, `accountLine.ts:94` | **fixed, B127 — 0032 live 9 Dec** |

## Wrong text or a stuck screen

| # | What | Where |
|---|---|---|
| 6 | Claim succeeded but the reply was lost (no signal) → *Try again* says *This invite can't be used*, and the phone never records the seat as yours. | `claim.tsx:112-143` — **fixed, B126, 0032 live 9 Dec** |
| 7 | One claimed seat per phone (root of 2): a second group's claim overwrites the first; the old seat stays "You" after reset or sign-out. | `identity.ts:24` — **fixed, B122** |
| 8 | Promo code on a repeat ask: a typo is swallowed (ends on Free, believes Full); and if redeeming fails after the email went out, the code is lost and an old error sits under *We sent a link*. | `plan.ts:126-148`, `sign-in.tsx:76` — **fixed, B121** |
| 9 | Host resets a claimed seat → the new code is drawn greyed under *Claimed* and cannot be shared until the sheet is reopened. | `invite.tsx:87,194` — **fixed, B123** |
| 10 | The receiver of a passed game is never told it used their Regular host night (`spentHostNight: false` hard-coded; membership shipped since). | `handover.ts:349` — **fixed, B128** |

## Minor

Fixed as B129: the `/auth-callback` timer, the name sheet's sign-out, the pasted
code. Deduped: two routes firing `goSignedIn()` at once (B120). The host-night race, refund-by-delete and the pass / take-back crossing were
left open, then fixed the same day as B131 (0034).

- `/auth-callback` can say *This link doesn't work any more* for a working link on a slow connection (1.2 s timer vs a network `getUser`). `auth-callback.tsx:83`
- `your-name.tsx`: if the name read fails on a signal drop, closing the sheet signs out an account that already has a name.
- Host night: not race-safe across two devices, and deleting a night refunds it (`on delete cascade`).
- A take-back and a pass at the same moment can cross (no row lock in `pass_night` / `take_back_night`).
- Pasting a whole invite code into the first box keeps 5 characters (`maxLength`). Inferred.
- The poll and the foreground watcher could both fire `goSignedIn()`. Unconfirmed.

## Checked and holding

Dead / spent / revoked / expired invite codes refused alike, padded, one
sentence. Free accounts cannot open a group or a night (server-side). Tiers
cannot be raised from the API. Promo codes are locked, normalised, one use per
account. Passing to a Free, name-only or non-member seat is refused with a
sentence. Deleting an account while holding a game is blocked. Watch links:
revoking rotates the token and cuts every grant. No `session !== null` left.
`verifyOtp` types are right for both flows.

## Simultaneous entry — built as 0034 (B131), 9 December

All three below are built as proposed, without the belt-and-braces unique
period. The test runs each race on two real connections.

Owner asked for suggestions, 9 December. Three ways two taps at the same moment
can both get through, all in Postgres, all fixed by making the second tap wait
for the first:

1. **One Regular opens two nights at once on two phones** — both pass the
   host-night check before either has written its row, and each writes a row
   for its own night, so two host nights land in one period
   (`session_open_spends_host_night`, `0021_membership.sql`). The same gap is
   there between opening a night and receiving a pass.
   **Fix:** take a per-person lock before checking —
   `perform pg_advisory_xact_lock(hashtextextended(user_id::text, 0))` at the
   top of the trigger and of `pass_night` (for the receiver). The second phone
   then reads the first one's row and gets the normal "host night used"
   refusal. A lock that only lasts until the transaction ends, no schema change.
   Belt and braces: store `period_start` on `host_night` and make
   `(user_id, period_start)` unique, so the rule holds even against a path
   that forgets the lock — costs a backfill.
2. **Deleting a night gives the host night back** — `host_night.session_id`
   is `on delete cascade`. **Fix:** make it `on delete set null` (and the
   primary key a plain id), so the night stays spent.
3. **A pass and a take-back crossing** — `pass_night` and `take_back_night`
   both read the session's writer without locking it. **Fix:**
   `select … from session where id = … for update` as the first read in
   both, so whichever arrives second sees the first one's outcome and refuses
   or does nothing.

Each is a few lines in one migration, with a test in `db:verify` that runs the
two calls from two connections (psql `\!` / dblink) to prove the second waits.
