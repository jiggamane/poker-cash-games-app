# The bug log

Every bug gets written down **before** it gets fixed.

That ordering is the whole point, and it is worth being blunt about why. Until
today bugs lived in chat messages. A chat message is gone the moment the session
ends: the next session cannot read it, cannot tell whether the thing was ever
fixed, and cannot tell that it has come back. Three separate rounds were spent
re-finding faults that had already been found once, and the only reason anybody
knew they had returned was noticing them again on a phone.

A bug that is written down has a name. A name can be checked.

## Two sessions, one number

Numbers collide. B29 to B32 were each written twice in the first days of
September, by sessions running in parallel that each took "the next one" from a
file the other had not pushed yet. Four names for two faults each, which is
exactly the thing a name is supposed to prevent.

They have been separated: the later of each pair kept its number where code
already referenced it, and the other moved up past B35. **Before adding an
entry, `git fetch` and read the highest number on `main`** — and if another
session might be writing at the same time, say so in the commit rather than
hoping.

**It happened again on 6 September, and the advice above is what did not
prevent it.** Two sessions ran the same evening on disjoint screens — the Add
spend sheet and the game-end flow — and both read B44 as the highest on `main`,
because at the time both were right. B45 went to whichever merged first; the
other became B46 in the merge, by the same rule as above. The lesson is not to
read harder: **the number is only safe once your entry is on `main`**, so where
two sessions are in flight, merge the entry early or expect to renumber it.

**And again on 9 September, which is the case this file has now described four
times and the first one where nothing had to be untangled.** A session rebuilding
the storage layer wrote B68–B73 and merged; a session working on the meta line
had already merged a B68 of its own an hour earlier. The collision surfaced in
`git merge` — cleanly, because the two entries are in different regions of the
file, which is exactly the false comfort the paragraph below warns about — and
was found by the grep that belongs AFTER the merge. Same resolution as every
time: the entry already on `main`, with five code references naming it, kept the
number, and the storage one moved to **B74** with its four references. Its commit
messages still say B68, because they were written before `main` moved and a
pushed message is not worth rewriting; the file is the record, and the file says
B74.

**And again on 7 September, with the merge check doing its job for once.** A
session reading the invite flow wrote up B47–B51 and a sixth screen pass added
B52–B57, while this one was photographing the game-end flow and wrote a B47 of
its own for the totals card. `main` had all eleven by the time that branch came
to merge, so the collision surfaced in `git merge` rather than on a phone: the
entries already on `main` kept their numbers and the card moved up to **B58**,
with its four references — the component, the night check, this file and
`docs/screens.md` — moving with it. Worth noting what caught it, since the two
paragraphs above are about what did not: the merge auto-merged both docs
cleanly, because the two sessions were writing to different regions of the same
file. A clean auto-merge is not evidence the numbers are free, so the grep for
the number belongs after the merge and not only before it.

It happened again on 6 September: two sessions each wrote a B44, one for the
rebuy that landed without a confirmation and one for the spend keypad. The
fetch was done at the start of the session and `main` moved while the work was
being built, which is the case the rule above does not cover — so the check
belongs at the merge as well as at the start. Same resolution as before: the one
already on `main`, with tests naming it, kept the number; the spend keypad moved
up to B45 and its five references moved with it.

## The shape of an entry

```
### B12 — the figure on Settle up is cut off at four digits

Screen      S3 settle-up
Seen        "−4,5…" where the amount should be −4,500
Expected    the whole figure, or a formatToFit that shortens it honestly
Found       21 Aug, testing on the phone
Locked by   npm run check:ui — ui-journeys.mjs, "figures cut off"
Status      fixed in 7ef8cf0
```

Six lines. **Seen** and **Expected** are the two that matter and the two that
get skipped — without them a fix is judged against a memory of the complaint
rather than the complaint.

## Locked by

This is the field that stops a bug coming back, and an entry without it is not
finished.

A fix with no check is a fix that survives exactly until the next session edits
that screen. That is not a hypothetical: it is what has been happening. So every
entry names the thing that now goes red if the bug returns:

| The bug is about | Lock it with |
|---|---|
| An amount, a split, a settlement | a test in `packages/core` |
| A figure cut off, outside its card, off the phone | `ui-journeys.mjs` |
| A rule the handoff states as a rule — surfaces, contrast, what may scroll | `ui-audit.mjs` |
| A row the board draws that the screen does not show at all | `ui-audit.mjs`, `DRAWN` |
| A sheet's height on some particular phone | `ui-audit.mjs` sheet pass, and `Sheet.geometry.test.ts` |
| A measurement that should match the board | `ui-check.mjs` against the frame |

If none of them can see it, say so in the field — **`Locked by: nothing yet`** —
and that entry is a standing invitation to build the check. Do not leave the
field blank, which reads like the question was never asked.

## Status

`open` → `fixed in <commit>` → and it stays in this file afterwards. Fixed
entries are not deleted. The log is the record of what this app has already got
wrong, which is the most useful thing to hand a session that is about to touch
the same screen.

`reopened` is its own status and worth spelling out when it happens, because a
reopened bug is evidence about the process rather than about the screen: it
means something merged over a fix, and the interesting question is which merge,
not which pixel.

---

## Open

### B132 — the host's own seat is `seed-marek` on every phone, so it never reaches the server

```
Seen        12–13 Dec, live, first real night on two phones
Actual      hostSeat.ts HOST_ID = 'seed-marek' — the demo night's id, kept
            "so it never moves". It is not a uuid, so every queue* skips the
            host's player row and seat, and bind_my_seat is refused (22P02 in
            the postgres log, 12 Dec 11:24:44). The host has never been on
            the server in any book made since the reinstall; a member's phone
            seeded the same id and called ITS OWNER "Andro" (meId seed-marek).
Workaround  13 Dec: Kaklebi got Andro by hand (5ee7ffe4-…), claimed by the
            owner. A fix must map seed-marek to that row, not mint another.
Fix         14 Dec, hostRekey.ts: signed in and between games, the phone asks
            my_seats() and re-keys seed-marek to the account's claimed seat
            in the club's book (5ee7ffe4 on the owner's phone); a member's
            phone, whose seed-marek was itself under the seed's name, merges
            it into the seat it claimed. A host with no seat there gets a
            fresh uuid, queued and bound by bind_my_seat. Settled nights keep
            their rows; only which seat is "you" moves
Locked by   hostRekey.test.ts
```

### B133 — a re-typed roster jams the queue for good on `player_unique_name_per_book`

```
Seen        12 Dec, live: "Saved on this phone · 11 waiting", reason
            duplicate key "player_unique_name_per_book"; nothing sent since
            27 Oct
Actual      a fresh install re-typed the roster with new ids under the same
            group name; player.upsert inserted them into the old book and was
            refused; the queue halts at its first failure, so nothing behind
            it ever left. rosterAdditions skips a same-named book row and
            never re-keys the local one, so a pull cannot heal it.
Workaround  12 Dec: the old book was renamed "The Thursday game (Sept–Oct)"
            so the phone made a fresh "Kaklebi". The Aug–Oct nights are not
            linked to Kaklebi.
Fix         13 Dec, playerAlias.ts: the phone keeps a map of its own id →
            the book's id for the same name. Recorded when a pull finds the
            book holding a name the roster has under another id, and when
            player.upsert is refused on player_unique_name_per_book (the
            book's row is looked up and the send counts as done). Every send
            swaps ids to the book's; every pulled night swaps them back, so
            the phone keeps its own ids and nothing local is rewritten.
Locked by   playerAlias.test.ts, sync.nameConflict.test.ts
```

### B134 — a claimed member can open a night that lands in no group anybody can see

```
Seen        12 Dec, live: the night was recorded on Vahicka's phone
Actual      O1 on a member's phone opens a night in a local copy of the
            host's group; ensureBook then tries to make a book of that name
            under the MEMBER's account (refused: book_insert_needs_name, as he
            has no name — 62 waiting), and session_host_insert would refuse
            Kaklebi anyway. The host never sees it; passing was the designed
            route (handoff-game-admin "Who can take a game").
Workaround  13 Dec: the night was written into Kaklebi from his backup with
            the app's own closeOf() — same session and entry ids, identical
            five transfers, verifyNight 303/303 — see
            docs/incident-2026-12-12-night-on-a-members-phone.md. His phone
            still holds it as "counting" with 62 waiting, which cannot send.
Why         13 Dec: home offered *Start a session* because it decided
            "member" from the roster alone (standing 'admin' against meId),
            and a claimed phone's roster says nothing true about that: the
            pull brings the host's people in as name_only (no admin, so the
            reader "is the host"), and B132's seeded seat makes the member
            his own admin. useIsAdmin and O1 asked the same question.
Fix         the club carries the server's fact: READS.book takes
            host_user_id, every pull stamps hosted_elsewhere (and the host's
            name, from account_deletion_plan().seats) on the club
            (setClubHost). hostedBy.ts answers from it first: home shows the
            approved board home-member (Hosted by Andro, no start card),
            useIsAdmin says no, and /new-night closes itself as a floor.
            The night reaches a member by being passed. Copy not drawn for
            refusing, and the cut-vs-server question on who may open: see
            docs/screens.md, "A member's home in the host's group"
Locked by   hostedBy.test.ts (a hosted-elsewhere club reads as not host and
            cannot start, whatever its roster says), pull.hostedBy.test.ts
            (the pull stamps it, with the host's name), pull.test.ts and
            supabase/test/05_member_read.sql (a member can read host_user_id)
```

### B161 — a phone recording a game sends nothing for hours and nobody at the table is told

```
Screen      Tonight, on the phone recording the game
Seen        15 Dec, live: Vahicka's phone took the passed game at 18:38 and
            sent nothing until 18 Dec (B145). Every watcher read the table as
            it stood at the pass.
Actual      the only sign is N11's `N waiting` in the dock's hint slot: it
            counts entries only (not seats, counts, the session row or the
            close), it has no age — two seconds and two hours read the same —
            and it is gone while the drawer is open. Why the queue is stuck is
            said in Settings and nowhere else.
Expected    a queue that has stopped moving says so on the screen the
            recorder is looking at, with how long.
Fix         the queue stamps each operation when it is first queued
            (`outbox_op.queued_at`). `unsent.ts` decides: anything for this
            night older than two minutes, on a phone that can send, draws a
            row above the dock in N12's shape — the count, `changes not sent
            since 20:41`, and `Details`, which opens Settings where the reason
            is. N11's count is untouched for the ordinary few seconds.
            ⚠ COPY NOT DRAWN: both strings are this session's draft, listed in
            docs/screens.md for the owner.
Locked by   unsent.test.ts; outboxStore.unsent.test.ts (the stamp survives a
            re-queue; one night's queue is not counted onto another's)
Open        not seen on a phone. Watchers are told nothing yet ("last heard
            from the recorder") — the next step of the plan.
```

### B162 — the queue throws away what it cannot send, and says nothing

```
Screen      none — which is the fault
Seen        21 Dec, reading sync.ts after B155 and B159: both were this.
Actual      fourteen `if (!isUuid(…)) return;` lines. A seat, a count, a rule,
            a payment or a person whose id the server cannot take is dropped
            before it is queued: not sent, not counted, not written anywhere.
            The rules of 12 and 15 December went this way (B159), and so does
            every row about the seeded host seat on a night it plays in
            (B132).
Expected    nothing a person recorded on a real night disappears without a
            trace. If it cannot be sent, the phone knows and says.
Fix         one gate, `leaves()` in sync.ts. A night or a club that is itself
            not the server's (the sample night, B56) still queues nothing, by
            design. On a real one, an operation carrying an id the server
            cannot take is written to `outbox_dropped` — what, for which
            night, which id, when — and counted into B161's row and
            `syncStatus().dropped`. Queueing the same operation successfully
            later clears its record.
Locked by   sync.drops.test.ts; sync.noSilentReturn.test.ts (no queue
            function in sync.ts may return on an id check without going
            through the gate)
Open        Settings does not list them yet; no words are drawn for it.
```

### B155 — a night that is passed arrives without its rules, and closes with no deductions

```
Screen      Tonight → E3 Deductions → E6, on the phone a night was passed to
Seen        15 Dec, live (docs/incident-2026-12-15-passed-night.md): Vahicka's
            phone closed the passed night with rules_snapshot [] and ₾0 off
            the table. Owner, 20 Dec: "I see the scores but no deductions."
Actual      a live night's rules never reach the server. The two standing
            rules have the ids `kitchen` and `kitty`, which are not uuids, so
            queueRule returns before queueing them (money_rule is EMPTY on the
            live project), and an exemption or a hand-typed share has no column
            there by design. The phone taking a night reads its rules off the
            server (`toImported`: the settlement's snapshot, else money_rule),
            finds none, and records and closes the night under no rules at
            all. Every watcher's copy is the same: scores, no deductions.
Expected    the night is played under the same rules on whichever phone
            holds it.
Fix         0039_night_rules.sql: `session.rules`, the rules an unsettled
            night is being played under, written when it opens and whenever
            they change (sessionRow, sessionPatch) and read by the pull ahead
            of the book's rules. And replaceNight keeps the rules this phone
            already held for the night when the server has none of the
            night's own (a night passed by an older build, taken back).
Locked by   syncRows.test.ts "a night carries its rules", pull.test.ts "an
            unsettled night is read under its own rules",
            supabase/test/25_night_rules.sql
```

### B161 — the group's piggy bank rule offers six ways to charge and no way to say who pays in

```
Screen      Settings → money rules → the piggy bank (O5, scope club)
Seen        21 Dec, owner: the payers list used to be on this sheet; the
            labels do not fit their buttons; too many options for how and who
            pays it.
Actual      the group's rule opened the generic rule editor: six kinds, Charged
            to, Split, and nothing about who pays in — rev 18 puts "who pays in"
            on GR8, and it lived only on each person's GR5 switch. The editor
            also needed a night to open at all, and offered last night's table
            as collectors rather than the group.
Expected    a piggy bank is a cut of winnings: a share of each win or a sum the
            winners share, who holds it, and who pays in.
Fix         RuleFields: for a piggy bank, two kinds, no Charged to, no Split on
            a share of each win, and *Who pays in* (the GR5 switches, saved
            with the rule) on the group's own rule. rule.tsx opens the group's
            rule with no night, over the roster. Segment labels shrink to fit
            on one line.
Locked by   check:ui (the rule sheet across six devices). The payers list has
            no automated check yet.
```

### B160 — "Pays into the piggy bank" changed nobody's figure

```
Screen      GR5 the player sheet → every night's piggy bank
Seen        21 Dec, reading the code for the owner: Nika's switch, set off on
            the server on 18 Dec, would not have kept him out of the next
            night's piggy bank.
Actual      `pays_kitty` was stored and synced, and nothing read it. The engine
            exempts only `exemptPlayerIds` on the night's own rule, which O1
            starts empty; 15 December's exemptions were typed into its
            re-settlement by hand. And a pull wrote the flag only for somebody
            new to the phone, so a change made elsewhere never arrived.
Expected    a person switched off pays into no piggy bank from the next night.
Fix         `withStandingExemptions` (ruleIds.ts) at O1: every piggy-bank rule
            opens exempting them, on top of anybody named. The pull refreshes
            the flag unless a change to it is queued here.
Locked by   ruleIds.test.ts "the piggy bank's standing exemptions".
```

### B159 — a group's money rules never leave the phone that made them

```
Screen      Settings → the group's money rules; a member's O1 (B154)
Seen        21 Dec: the owner's rules are on his phone; Kaklebi has none on
            the server, so a game Vahicka opens would carry none.
Actual      the rules kept the sample group's ids, `kitchen` and `kitty`, and
            `queueRule` skipped any rule whose id or collector is not a uuid —
            silently, for ever. A collector left unset ('' , B151) was skipped
            the same way.
Expected    the group's rules on the server, where every phone reads them.
Fix         ruleIds.ts: `withServerIds` gives such rules uuids, once, on open
            (`sendRulesWithServerIds`, after the host-seat rekey) and sends
            them; the last game's copy follows. `serverCollector` sends the
            host's seat where the phone holds nobody the server can name — the
            server copy only; the phone's rule is unchanged.
Locked by   ruleIds.test.ts "rules the server will take".
```

### B158 — one tap on Standing makes somebody else "you", and reads as sharing admin

```
Screen      GR5 the player sheet
Seen        20 Dec, the owner: tapping Standing on Vahicka's sheet closed it
            and made Vahicka admin and Andro a member; tapping his own row put
            it back. He had taken the row for sharing the admin role.
Actual      "Standing · … this is me" (invented copy, never drawn) moved the
            phone's own seat in one tap, no confirmation. It is local: the
            server's host and claimed seats never moved. On a signed-in phone
            it can only make the phone disagree with the server.
Expected    who holds the phone comes from the account; who may run games is
            *Can open games* (B154). The row is a statement, not a control.
Fix         `standingIsEditable`: read-only (Admin / Member / Name only, the
            drawn values) on a group the server holds. On a group that has
            never met the server it stays, and asks twice — the first tap says
            "Tap again: <name> is you on this phone".
Locked by   hostedBy.test.ts "Standing on GR5".
```

### B157 — the host cannot open a row of his own Players list after passing a night

```
Screen      GR4 Players (and every screen `useIsAdmin` gates; Home's host read)
Seen        20 Dec, the owner on build 16: "I can't tap in Vahicka in players
            list". Every row read-only, the member band shown.
Actual      useIsAdmin() returned false whenever the night on screen was held
            `away` — passed to another phone — whatever its status. The owner's
            phone last showed 15 December, passed to Vahicka and settled since,
            so the hand-off of a finished night decided who runs the group.
            Home read `hold === 'here'` the same way (B152's shape).
Expected    a passed night answers only while it is being played; after that
            the server's word on who hosts the group decides (B153).
Fix         `readsAsAdmin` in hostedBy.ts, used by useIsAdmin and Home.
Locked by   hostedBy.test.ts "a settled night's hand-off does not answer for
            the group".
```

### B156 — a phone keeps the settlement it pulled after the server's has been replaced

```
Screen      E6 the settled night
Seen        20 Dec, the owner's phone: 15 December reads with no deductions.
            The server has held ₾3,400 off the table since 18 Dec 15:34 UTC.
Actual      the night reached the server at 10:50 UTC settled under no rules
            (B155) and was re-settled with the group's rules at 15:34. A phone
            that pulled it in between froze the first answer, and nothing asks
            again: `importNights` skips a night the phone has, and `checkHolds`
            stops refreshing a watched night once the copy here is settled.
            The incident note listed it as still open.
Expected    a settled night reads what the server's settlement says.
Fix         the pull compares, for every settled night the phone already
            holds settled, the server's stored answer (total off the table and
            its transfers) with the phone's frozen one, and takes the server's
            copy where they differ, nothing is queued for the night, and the
            server's own inputs reproduce the server's answer
            (`settledElsewhere.ts`, `takeChangedSettlement`).
Locked by   settledElsewhere.test.ts
```

### B154 — nobody but the host can open a game, and a member's phone never has the group's money rules

```
Screen      Home, O1 New session, GR5 the player sheet
Seen        20 Dec, owner: "the way I expected it to work for him was that
            he'll be free to start a game whenever he wants". And 15 Dec's
            night closed with no bill and no piggy bank.
Actual      1. Only the book's host could insert a session
               (`session_host_insert`); a member ran a game only by being
               passed it. Nothing in the app shares admin: "Standing · this
               is me" names the phone's own row, locally.
            2. A member's club, made by the pull, carried the roster and the
               settings and no money rules, so a game opened or passed there
               started with none. And the server holds none for Kaklebi: the
               12 Dec rules lived on Vahicka's phone alone.
Expected    the host marks a person "Can open games" and they start a game
            on their own (owner, 20 Dec); a member's game plays by the
            host's rules.
Fix         0038_can_open_games.sql: player.can_open_games, set by the host
            only; may_open_in_book(); a marked opener's session is born with
            them as its writer, so everything a passed recorder may do, they
            may. App: the switch on GR5 (host's phone, not the host's row),
            `player.opens` in the queue, the pull reading the mark and the
            reader's own seat, Home and O1 offering the start, the night held
            `here` against the host's book from birth (never a second group,
            B140). A member's club takes the book's rules on every pull, and
            O1 inherits them rather than the phone's last game.
Locked by   supabase/test/24_can_open_games.sql (db:verify);
            hostedBy.test.ts "a member the host lets open games";
            storageCoverage.test.ts (player.opens); pull.test.ts (the read).
Open        not yet seen on a phone. The group's rules have to be set on the
            host's phone for any game to carry them.
```

### B153 — the host's own phone reads "Hosted by Andro" over his own group, and offers no start

```
Screen      Home
Seen        20 Dec, the owner's phone (screenshot): "Hosted by Andro" over
            Kaklebi, no start card, no game open. Signed in as the account
            that hosts Kaklebi on the server (`night_role` says host: true).
Actual      readsAsHost() trusted the server only when it said ELSEWHERE.
            Otherwise it fell back to the roster: admin.id === night.meId.
            The night on screen is 15 December's, passed away and brought back
            as the server's copy, and it carries another id for his seat than
            the roster's admin (B132's shape) — so the host read as a member.
            Most likely mechanism; the phone's rows were not read.
Expected    a club matched to a book this account hosts is this account's
            group, whatever the ids say.
Fix         readsAsHost: hostedElsewhere === false on a club with a bookId
            reads as the host. The old roster rule stays for a club that has
            never met the server.
Locked by   hostedBy.test.ts "the server saying this account hosts outranks
            the roster".
```

### B152 — a member still holding a passed night is offered *Start a session*, and it closes as it opens

```
Screen      Home → O1 New session
Seen        19 Dec, Vahicka's phone (reported by the owner): the start card is
            there, tapping it opens nothing.
Actual      Home reads the reader as host when the night on screen is held
            `here`, and that stays true after the passed night has settled —
            his phone still holds 15 December's. O1 asks the server's question
            instead (`mayStartHere`: Kaklebi is hosted by Andro's account) and
            closes itself, by design, since B134: no words are drawn for
            refusing.
Expected    no start card on a member's Home (the board's `home-member`); the
            host opens the night and passes it.
Fix         `offersStart` in hostedBy.ts: Home's start card asks O1's own
            question as well as the host one.
Locked by   hostedBy.test.ts "Home offers a start only where O1 will open".
```

### B151 — a rule whose Collected by is unset stops the night, and every bill rule made in the app is one

```
Screen      E3 Deductions → "A rule will not settle"
Seen        18 Dec, by the game-end audit's cases (design/explorations/
            game-end-audit/cases.ts), run through settle(). Not on a phone.
Actual      draftRule() starts every new rule with collectorPlayerId ''. The
            rule editor says "Leave it unset and it is held by the group",
            and hides Collected by for bills altogether — but settle() refuses
            any active rule whose collector is not in night.players:
            'names a collector () who is not in the player list'. So a rule
            left unset, and EVERY bill rule added from the app, stops the
            night. Same for a non-player collector chosen after the night
            opened: only openNight() adds one to the night (G5–G7 on the
            board).
Expected    unset means held by the group, as the editor says; a bill rule
            needs no collector unless a spend is unpaid.
Fix         not yet — owner, 18 Dec: not now. Who holds an unset rule (the
            host, or a group envelope) is the owner's decision.
Workaround  put rules on the group before the night opens, with Collected by
            chosen; if a night refuses, switch the rule off for tonight.
Locked by   nothing yet; cases.ts reproduces it.
```

### B150 — a spend with no bill rule vanishes: nobody pays the fronter back

```
Screen      E3 Deductions, the settled night
Seen        15 Dec, the live game: ₾1,200 of food fronted by one player, no
            bill rule on the night. Found by the game-end audit, 18 Dec.
Actual      the spend is on THE BILL ("X fronted it") while the screen says
            "Nothing comes off tonight"; the settled night has no trace of it
            and no transfer repays the fronter (G1 on the board).
Expected    not decided — share it, or say plainly that nobody does.
Fix         not yet (owner, 18 Dec: not now). Copy needed; not invented.
Locked by   nothing yet; cases.ts reproduces it ('spend-no-bill-rule').
```

### B149 — a switched-on rule that took $0 is missing from Deductions

```
Screen      E3 Deductions
Seen        17 Dec, owner: "no deductions visible", in the case of money
            rules added to the game late.
Actual      settle() leaves a rule out of `deductions` when it took $0 from
            anybody (settlement.ts), and E3 also filtered out any non-bill
            deduction of $0. A rule that is on and took nothing — added late,
            typed at 0%, nobody qualified — was simply not on the screen where
            tonight's rules are reviewed. (Also: `basisFor` indexed the
            unfiltered list with the filtered list's index; harmless while
            only $0 rules were dropped, wrong in principle.)
Expected    every switched-on rule is on E3. One that took $0 is its head
            alone — name, Change, em dash — no rows (owner, 18 Dec, chosen
            against a row per player from before/after screenshots).
Fix         rulesShown() adds each active rule the engine left out, after
            the applied ones; Block draws a non-bill $0 rule head-only. The
            engine is unchanged. Switched-off rules are still not drawn.
Locked by   rulesShown.test.ts
Not seen    on a phone.
```

### B148 — a night that did not add up closes without anybody seeing the deductions, and Settle up repeats the nets

```
Screen      E5 It doesn't add up → E4 Settle up; E3 Deductions
Seen        17 Dec, owner reading the ending flow: no deductions visible
            when closing the night, and the same nets twice in a row.
Actual      E2 sends an unbalanced night straight to E5, past E3. Writing
            the gap off set the acknowledgement and E5 redrew itself in
            place as E4, offering Close the session — so the night closed
            without the per-rule deductions ever on screen, and back said
            "Deductions" while it went to the count. Separately, E4 drew
            `Night's net` as chips: resultFormula, the same people and
            figures as E3's `Everyone after deductions` one screen earlier
            (and, with PAYMENTS_HIDDEN, most of E4).
Expected    the write-off goes on to E3, whose bar leads to E4 as on a
            balanced night; the nets are shown once, on E3.
Fix         writeOff() ends in router.replace('/deductions'); E4's
            `Night's net` chips and NetChip are removed.
Locked by   npm run check:ui — ui-journeys.mjs, "a write-off goes on to
            the deductions" and "settle up does not repeat the nets"
### B146 — Restore from a backup skips a night the server already holds part of

```
Seen        16 Dec, while planning the 15 Dec rescue (no harm done)
Actual      moveIntoHostedGroups skips any night whose session the server
            has (`onServer`, restoreIntoGroup.ts). A night passed mid-game
            is exactly that: the first entries are on the server, the rest
            only in the member's backup. Restore says "1 night restored"
            on the host's phone and sends none of the missing entries.
Fix         not yet. Either merge the backup's entries onto the server's
            night (same ids, so they collapse) or say plainly that this
            night cannot be moved this way.
```

### B147 — the role line cuts the recorder's name to nothing: "passed to \ at 18:35"

```
Seen        15 Dec, Andro's phone, screenshot: "Watching · passed to \ at
            18:35" for a pass to Vahicka.
Actual      RoleLine in session.tsx gives the name numberOfLines={1} between
            two fixed texts; on that phone the row had no room and the name
            was ellipsised down to a sliver.
Fix         not yet. Needs a screen check that would go red for it.
```

### B145 — one night the server refuses stops every other night on the phone from sending

```
Seen        15 Dec, live. Andro passed the night to Vahicka at 18:35; at 20:35
            Andro's phone, watching, still read ₾4,000 and the buy-ins as they
            stood at the pass. The server agreed with it: 8 entries, the last
            at 18:28. Vahicka's phone (build 5) took the game at 18:38 and then
            POSTed `session` every ~15 s for B134's 12 December night — 403,
            every time — and nothing else. Two hours of the night he was
            recording never left his phone.
Actual      flushOutbox halted the WHOLE queue at its first failure. A night
            the server will never accept (B134's, B133's shape) at the head
            parks every real night queued behind it, for good — including a
            night passed to that phone, which then looks to every watcher as
            if nobody is recording anything.
Fix         the queue keeps its order within a night and stops a night at
            its first failure, as before, but sets that night aside for the
            rest of the drain and sends the others (OutboxStore.pendingExcept;
            one night per batch, so a failure belongs to one night). The
            refused night is retried from its own head next drain.
Not fixed   B134's night is still on Vahicka's phone and will still be
            refused; it now costs one request a drain instead of the queue.
            The phone needs a build with this fix to benefit.
Locked by   outbox.test.ts, "one night refused does not hold up another"
```

### B144 — O1 seats a name at the standard buy-in with nothing to say it can be changed

```
Screen      O1 New session — the grid of names under Who is playing
Seen        14 Dec, owner: "the standard buy-in should be a prefill but
            editable; now it just auto-seats players with the default stack"
Actual      since the 10 September cut a tapped name was seated at the
            standard with its amount closed. Changing it was a second tap on
            a dashed figure, and a host seating eight people did not make it
Expected    as before the cut: a seat arrives with its amount OPEN, holding
            the standard, selected, so typing replaces it and Done (or the
            next name) keeps it
Fix         new-night.tsx seatFromGrid: seat at the standard and open that
            row (O1c-3). O2's per-row field selects its prefill too. Found by
            the same leg, at 360 and 120% text: the seat's "₾500 below the
            standard" truncated to "below the stan…" (now two lines), the
            summary broke inside "buy-in" (now two unbreakable clauses), and
            the sheet header's "1 seated" was squeezed to "1 seat…"
            (Sheet.tsx meta flexShrink 0)
Locked by   ui-journeys.mjs seatsWithAnOpenAmount — tap opens one focused,
            selected field holding the standard; 300 typed reads 300; the next
            name opens while the first keeps 300; an emptied seat is drawn and
            not counted; O2's Add holds the standard; and stop() measures O1
            open and seated. Red against the build before the fix
Status      fixed. ⚠ Not yet seen on a phone
```

### B143 — a night recorded on the wrong phone has no way into the group

```
Seen        12–13 Dec, live: the only route for Vahicka's night into Kaklebi
            was a script run by hand against the live project
Actual      Restore from a backup put a backup's nights on the phone and
            nowhere else, under the ids of the phone that wrote it. On the
            host's phone that is a second copy of the night under the
            member's ids, which the host's queue never sends (restore does
            not queue); on any other phone the server refuses it in the
            host's book (session_host_insert). Nothing in the app could move
            a night from one phone into a group
Expected    the host pastes the member's backup into Restore and the night is
            in the group, as if the host had recorded it
Fix         intoGroup.ts: a backup night for a group this account HOSTS,
            which neither the server nor this phone has, is re-keyed onto the
            book's people by sameName (somebody who played and is not in the
            book is added under a fresh id; a name that never played is left
            out), settled with closeOf, put on the phone and queued — the
            session, the new people, the seats, every entry at its own id and
            seq, the counts, the close. The host's own queue sends it, as the
            host, through the ordinary row builders, so the server's checks
            are the ones every night meets. No rules, no renames: those are
            the group's. Refused, and said: a night still open, one that does
            not add up, one naming somebody it does not list, two players
            under one name. restoreIntoGroup.ts wires it into Settings →
            Restore from a backup, ahead of the plain restore
Locked by   intoGroup.test.ts — 12 December's shape: seed-marek, a re-typed
            id, a demo name, a counting night; no old id survives; entry ids
            and seqs kept; same transfers by name; op order and ids
Status      fixed. ⚠ The refusal sentence is not drawn (docs/screens.md)
```

### B135 — the invite sheet says OFFLINE on wifi

```
Seen        12 Dec, live
Actual      invite.tsx Blocked hard-codes badge="Offline" for every reason
            (no server, signed out, player not on the server); the sub-line
            read "Someone" because nameOf looks only in tonight's night
Fix         the pill and the "Adding by name still works offline" footnote
            are drawn only when the request got no answer (isNoAnswer);
            every other cause is the same frame with its reason and no pill.
            The name falls back to the group's roster.
Locked by   apps/mobile/src/lib/inviteBlocked.test.ts
```

### B136 — a night deleted on the server stays open on the phone for good

```
Seen        13 Dec, owner's phone: three "Tonight" cards on home — the 29 Aug
            test (7 seated, two minutes of entries), the 29 Aug evening game
            (never counted) and the 31 Aug table (3 seated, nothing recorded)
Actual      the owner had all three deleted from the server on 13 Dec
            (docs/incident-2026-12-12-night-on-a-members-phone.md). Pulling
            only ever adds (importNights skips what the phone has), and the
            app has no way to remove a night, so the cards stay
Why not     "gone from the server, so forget it" is not safe: the phone keeps
  generic   no mark of which nights reached the server, and a night restored
            from a backup is never queued — it is on no server either
Fix         retiredNights.ts: exactly those three ids, forgotten once on
            launch from every table that holds a night, the queue included.
            A generic remove action needs a string the handoff does not have
Locked by   retiredNights.test.ts

### B137 — My stats' headline read `−$12,5…` for a $12,500 month

```
Seen        13 Dec, owner's phone, My stats · Month, one night of −$12,500
Actual      stats.tsx HEAD_FITS = 100_000 ("six glyphs comfortably" at 34)
            — `−$12,500` is eight, and at the reader's text size it ran out
            of the card beside `1 game · 10 h` and ellipsised.
Fix         13 Dec: the headline is 30, not 34, and from $10,000 it reads
            `k`/`M` (`−$12.5k`); Avg / night and the chart readout the same.
Locked by   npm run check — statsHeadline.contract.test.ts (the played
            night never puts a five-figure month on My stats, so no screen
            pass can see this one)
```

### B138 — the app's own words ellipsised on /settled: `held by th…`, `on the…`

```
Seen        13 Dec, owner's phone, Sat 12 Dec · Final, detailed
Actual      DeductionsBlock's holder for a piggy bank was the sentence `held
            by the group`, and the rounding row's value (`on the nets`) gave
            by ellipsis. Every pass in check:ui was about money and let
            words ellipsise, so neither was ever measured.
Fix         13 Dec: the holder is the name(s) of whoever holds the money, for
            every kind, or nothing; TermBar's value wraps to its own line
            rather than ellipsising.
Locked by   ui-journeys.mjs `words-cut-off` — any ellipsised line wider than
            its box, at 100% and 120% text, on every stop of the night
```

### B139 — My stats: the chart lost its title on a tap, and the period title went two lines

```
Seen        13 Dec, owner's phone, My stats
Actual      NightsChart faded the caption out as the readout came in, and the
            readout sat in the head's flow, so the bars moved when it arrived.
            The period title (`DECEMBER` / `2026` / `SINCE DEC 2026`) was
            unscaledLabel at 11 while the tabs beside it grew with the text
            uncapped, so the two read at different sizes and the title wrapped.
Fix         13 Dec: the caption stays; the readout is absolute over the head's
            right end at a fixed head height. Title and tabs both 11.5, both
            capped at 1.15; the title is one line and never gives.
Locked by   ui-journeys.mjs `statsHoldsItsHead` (each period, and `Since Sept
            2026`, at 100% and 120%); nightsChart.contract.test.ts for the tap,
            which the browser build has no nights to perform
```

### B142 — the delete-account sheet's words run into the edge of the phone

```
Screen      /delete-account (Settings → Delete account), every state
Seen        13 Dec, the owner's phone: "You leave. The record stays.", the
            GROUPS YOU RUN list and the plan line all start at x = 0, under a
            title and a hold button that are both inset 20. The body View had
            `gap` and no side padding; /your-name and /seat-name, built the
            same day, have theirs
Expected    the body inset like the title, `L.modalTitlePadH`
Locked by   ui-audit.mjs `sheet-text-against-the-edge`: any text in a sheet
            panel less than 8 from either side of it, on all six devices
Status      fixed in this commit
```

### B140 — a member's phone keeps its stale copy of a night the server has settled, and could make a second group

*Merged as B137 on 13 December, after a B137 (My stats' headline) was already
on `main`. Renumbered B140 by the rule at the top of this file: the first to
merge keeps the number.*

```
Seen        13 Dec, Vahicka's phone after B134's workaround: 12 Dec reads
            "counting" there while the server has it settled; 62 waiting
Actual      three faults, each enough to keep it so:
            1. a pull never replaces a night the phone already has
               (importNights skips it), so the settled copy cannot arrive;
            2. nothing pulls unless somebody taps Settings → Fetch my nights;
            3. ensureBook, finding no book of the group's name HOSTED by this
               account, creates one — on a member's phone that is a second
               "Kaklebi" under the member. Only his missing profile name
               (book_insert_needs_name) has stopped it, and that refusal sits
               at the head of his queue for good
Fix         serverCopies.ts: a listed night the phone holds unsettled is
            replaced by the server's settled copy, its queue forgotten (the
            server copy was checked against his backup to the dollar).
            ensureBook refuses to create a group the account holds a claimed
            seat in under another host; the group-scoped writes such a phone
            queued are dropped (the host's book is the authority), a night's
            own writes are kept and halt with a reason. The pump pulls on
            open and on sign-in, at most every ten minutes, and never while
            this phone has a night open — and it takes SETTLED nights only.
            83689cb shipped without that: a member opening the app during
            the host's game would have imported it live, with no hold, the
            12 Dec trap again. Caught before anybody else had the app
Locked by   serverCopies.test.ts, sync.memberGroup.test.ts,
            pull.settledOnly.test.ts
```

### B141 — the demo night's cast is on every phone's roster

```
Seen        12 Dec, Vahicka's phone: Players listed Dana, Lena, Tomáš, Ivo,
            Petr and Radka, none of them in the group
Actual      loadClubs seeds the club from tonight's night the first time,
            and on a fresh install tonight is the sample night — so its six
            seed-* people became the roster. They never reach the server
            (not uuids) and a pull only adds, so nothing ever took them off
Fix         phones seed only the host's own row; on launch a seed-* member
            other than the host's is removed unless a real night (not the
            sample) has them. The browser preview keeps its cast: it is the
            demo, and check:ui seats them. clubStore.ts, demoCast.ts
Locked by   demoCast.test.ts
```


*The faults found testing on 21 August belong here — they were reported in
conversation and have not been written down. Say what they were and they go in.*

*B47–B51 were found on 7 September reading the invite flow against the
`handoff-invites` cut, not on a phone — written down before any fix, per the
rule at the top of this file. `docs/invite-flow-review.md` is the working.
**B47, B49 and B50 were fixed the same day and have moved to Fixed below;
B48 and B51 are still here**, and B57 came out of the third cut's own question.*

*Numbered B79 and B80 on merge, not when written. They were B77 and B78 on the
branch: two other sessions merged a B77 and a B78 to `main` the same evening —
one of which had itself already renumbered from B77 to B78 for the same reason,
which is now four collisions in ten days and the fifth entry in the section
above. Nothing had to be untangled, because both of those were merged and this
one was not: the rule at the top of this file is the one that worked. See the
`B77` note under **where the check went** below for the one thing the merge did
have to adjudicate.*

### B123 — after a host reset a claimed seat, the new code could not be shared

```
Seen        9 Dec audit (#9)
Actual      Reset the code released the seat and made a new code, but the
            sheet still held claimed=true: the code drawn muted under
            "Claimed", Copy / Message / Share / QR disabled until reopened
Fix         reset() sets claimed false. invite.tsx
Locked by   nothing — check:ui renders this sheet but not after a reset
```

### B124 — a Regular plan started on the 29th–31st had a period that was already over

```
Seen        9 Dec audit (#3); reproduced on a scratch Postgres
Actual      age() borrows days: 31 Jan 10:00 → 28 Feb 12:00 is "0 months",
            so the period was [31 Jan, 28 Feb 10:00) — refused naming a date
            in the past, or any number of nights allowed, for those hours
Fix         0032 regular_period(): the estimate corrected both ways against
            start + n months <= now < start + n+1; membership_of uses it
Locked by   npm run db:verify — 19_seats_and_periods.sql (the audit's case,
            and every start day of a year against a year of dates)
```

### B125 — one invite code claimed on two phones at once: both succeeded

```
Seen        9 Dec audit (#4)
Actual      the live invite was read without a lock and the seat updated
            with no "still empty" guard: the second claim overwrote the
            first, both phones told they had it. Racing two codes could also
            give one person two seats in a book.
Fix         0032: the invite read FOR UPDATE, the seat row locked, the update
            only on an empty seat; and a unique index, one seat per person
            per book (none on the live project broke it, checked 9 Dec)
Locked by   npm run db:verify — 19_seats_and_periods.sql (the index). The
            race itself is not exercised: db:verify is one connection.
```

### B126 — a claim whose reply was lost told the person their invite was dead

```
Seen        9 Dec audit (#6)
Actual      the claim landed, the answer did not (no signal); Try again
            re-checked the code, now spent: "This invite can't be used",
            and the phone never noted the seat as its own
Fix         0032 my_seats() answers which seats are the caller's own. After
            an unanswered claim, Try again claims again; if that says spent
            and the server names a seat the phone did not know, it is this
            one. Every pull also takes the server's list, so a seat a host
            reset stops being "You". claim.tsx, identity.ts
Locked by   npm run check — identity.test.ts (syncSeatsFromServer);
            db:verify — 19_seats_and_periods.sql (my_seats)
```

### B127 — signing in to an existing account left a claimed seat behind

```
Seen        9 Dec audit (#5)
Actual      a seat claimed signed out belongs to the phone's anonymous key;
            signing in to an EXISTING account installs another user and the
            seat stayed with a key nothing can sign in as. Only a host reset
            fixed it — and Settings says "Sign in to keep your seat".
Fix         0032: before the sign-in email goes out the phone takes a ticket
            as its anonymous key (seat_move_ticket); once the account signs
            in it spends it (adopt_seats): seats move except into a book the
            account already sits in, and a game the key held goes too.
            Opening a NEW account never needed this (same user id).
Locked by   npm run check — identity.test.ts; db:verify — 19_seats_and_periods.sql
```

### B128 — a Regular passed a game was never told it used their host night

```
Seen        9 Dec audit (#10)
Actual      checkHolds hard-coded spentHostNight false, from before
            membership shipped, so PassCard's line could never show
Fix         asked of my_membership(session) for a pass to this phone
Locked by   nothing — checkHolds has no unit test
```

The line itself says "for {month}", a calendar month, where a Regular's
period is their own month from the plan's start. Copy; not changed.

### B131 — two taps at the same moment both got through

```
Seen        9 Dec audit (minor), fixed on the owner's word the same day
Actual      a Regular opening two nights at once on two phones spent two
            host nights in one period (neither saw the other's row); a night
            deleted with its host's account refunded the Regular it had been
            passed to (on delete cascade); a pass and a take-back at the same
            moment both read the old writer, and the later write won
Fix         0034: a per-person lock before the host-night check, in the
            opening trigger and in pass_night; host_night keeps its row with
            no night (on delete set null); pass_night and take_back_night
            lock the night's row before reading it
Locked by   supabase/test/21_simultaneous_entry.sql — two real connections;
            each race fails with its lock removed; state-check row 34
```

### B130 — anyone holding a watch link saw the night's money

```
Seen        9 Dec, owner: "only members see action and money"
Actual      Settings offered "Share this night"; the link let a phone with
            no account and no seat read every buy-in and figure (0005)
Fix         the row is gone from Settings; 0033 closes redeem_share_token
            to the API and revokes every live grant, so links already
            sent stop working at the watcher's next token refresh
Locked by   supabase/test/20_no_watch_links.sql; state-check row 33
```

`/watch` itself is left in place: with no way in, an old link lands on X1b's
refusal line. Deleting the screen is cleanup, not a fix.

### B129 — three small ways the sign-in and claim screens said something false

```
Seen        9 Dec audit (minor)
Actual      /auth-callback said "This link doesn't work any more" 1.2 s in,
            while a slow connection was still installing a working link's
            session; your-name.tsx treated a failed name read as "no name",
            so closing it signed out an account that had one; the first
            invite-code box had maxLength 5, cutting a pasted code in half
Fix         a link carrying tokens is waited for 12 s; a failed read is
            "unknown", not "none"; the first box takes a whole code
Locked by   nothing — screen behaviour, not seen on a phone
```

### B122 — one claimed seat per phone, for every group and every account

```
Seen        9 Dec audit (#2 and #7)
Expected    a phone knows its seat in each group, for the account signed in
Actual      identity.ts kept ONE player id for the phone. A claim in a second
            group overwrote the first (its "You" row gone), and
            membershipStore looked the host's own plan up under the friend's
            seat — so a host who also sat in a friend's group read as Full/
            unknown, opened a night, the server refused it (host_night_gate)
            and the night stayed on the phone. The note also outlived a
            sign-out and a change of account.
Fix         a list of seats per account (user id); every screen asks which
            of ITS group's seats is one of them (claimedSeatAmong). The old
            single note is read once into the account signed in.
Locked by   npm run check — identity.test.ts
```

Still open beside it: with no answer from the server at all (offline at
start), membership still says Full with `known: false` — deliberate since 26
September (`membership.ts`), and the same refusal follows. Not changed here.

### B120 — B118's fix missed the refresh supabase-js makes by itself

```
Seen        9 Dec audit (docs/audit-2026-12-09-joining.md, #1)
Expected    a phone waiting on a new account moves on, however it learns
Actual      autoRefreshToken renews the anonymous token at a cold start or
            near expiry; the renewed user is already the account, so every
            check that starts "is this phone anonymous?" says no — no name
            asked, Check your email stays up, and Send another link is B119
Cause       B118 caught the confirmation only when the app itself asked
Fix         the transition is read off onAuthStateChange instead
            (becamePerson): a refresh or user update that turns a waiting
            phone into a person lands on /auth-callback, whoever caused it.
            useConfirmWatch is the one place that moves the phone on.
Locked by   npm run check — confirmElsewhere.test.ts (becamePerson)
```

### B121 — a promo code on a repeat ask was neither checked nor allowed to fail

```
Seen        9 Dec audit (#8)
Expected    a typo'd code is refused; a code that failed to spend is retried
Actual      on a repeat ask promo_code_opens was skipped and "does not open
            anything" swallowed, so a typo ended on Free with nothing said;
            and Send another link dropped the code, so a spend that failed
            after the mail went out was never retried
Cause       the swallow existed for one honest case — the code's last use
            was this account's own, which the server reports as "does not
            open anything" (0018 checks the limit before the account)
Fix         that refusal passes only when my_plan() says the plan came from
            a code; the resend carries the code. plan.ts spendOnce
Locked by   npm run check — openAccount.test.ts
```

### B118 — a new account confirmed in a browser, and the app never noticed

```
Seen        7 Dec, game night: a friend opening an account to run the game.
            Gave up; the night went back to paper.
Expected    tapping the confirmation link signs the phone in
Actual      /verify?type=email_change 303 at 14:16, account confirmed, and
            the refresh token that link issued never used — the session
            never reached the app, which went on showing Check your email
Cause       the link's redirect (pokerclub://auth-callback#access_token=…)
            was the app's ONLY way to learn of the confirmation. A mail app's
            own browser, or a missed "Open in…?" prompt, drops it silently.
Fix         the phone already holds the same user id (the anonymous user the
            email was attached to), so it asks the server: getUser(), and on
            a confirmed address refreshSession(). On every return to the
            foreground (useConfirmWatch.ts) and every 5 s while Check your
            email waits on a new account (sign-in.tsx). Lands on
            /auth-callback like a working link.
Locked by   npm run check — confirmElsewhere.test.ts (the decision). The
            foreground hook and the poll are not under a check; not yet seen
            on a phone.
```

Only a **new** account. A returning account's magic link signs in a different
session in the browser and the phone holds nothing that becomes it — that is
the six-digit code's job, step 3 of `docs/incident-2026-12-07-sign-in.md`.

### B119 — *Send another link* said sent, and sent nothing

```
Seen        7 Dec, 14:34, the same friend: "resent, never arrived"
Expected    a mail, or a reason there is none
Actual      PUT /user 200 and no mail. The address was already confirmed
            (B118), so attaching it again changed nothing; Supabase answers
            that with 200 and the sheet reported a send
Cause       openAccount() trusted the phone's cached session ("anonymous,
            pending this address") and never asked the server
Fix         on a repeat ask, getUser() first; confirmed means sign in
            (refreshSession, then /auth-callback), not send. plan.ts
Locked by   npm run check — openAccount.test.ts
```

### B117 — every sign-in link from a build went to localhost:3000

```
Seen        30 Nov, owner: the email arrives, the link does not work
Expected    the tap opens the app on /auth-callback, signed in
Actual      auth logs: /otp 200 and /verify 303 "login", both with
            referer http://localhost:3000 — the redirect the app asked for
            was not on the allow-list, so the Site URL was substituted
Cause       Linking.createURL('/auth-callback') in a standalone build returns
            pokerclub:///auth-callback (empty host, path keeps its slash —
            expo-linking 58 createURL.js). The allow-list has
            pokerclub://auth-callback. Glob match fails, silently.
Fix         authRedirectUrl() collapses the empty host: redirectUrl.ts
Locked by   npm run check — redirectUrl.test.ts
```

**Confirmed on the owner's phone, 1 December.** `pokerclub:///auth-callback`
was added to the allow-list as a stopgap and the existing TestFlight build then
signed in from a fresh link. The list now holds both forms; the three-slash one
can go once every tester is on a build with `collapseEmptyHost`.

**The 29 November check that called this fixed tested the wrong string.** It
sent `pokerclub://auth-callback` by hand as `redirect_to` and saw it honoured,
which proved the list holds that entry — not that the app asks for it. The app
never did. The way to check this is the one `docs/email-templates/README.md`
already names: read `redirect_to` in a delivered mail, or the address the
sign-in sheet prints on itself, and compare it to the list character for
character. Adding `pokerclub:///auth-callback` to the list as well would also
have worked; fixing the app means one entry covers it.

The share and invite links (`/watch`, `/claim`) are built the same way and are
also triple-slashed. They open fine — no allow-list sits between them and the
phone — so they were left alone.

### B116 — a second account signing in sent the first account's nights up as its own

```
Screen      none — the send queue, after Settings → Sign out and a new Sign in
Seen        30 Nov, mapping every sign-in case: the queue does not record who
            filled it, so account B signing in on a phone with account A's
            unsent nights drained them under B — `ensureBook` matched by group
            name, found none of B's, and made B a book holding A's nights.
            Nothing on screen said so. Also: Sign out was `global`, signing the
            account out on every other phone
Expected    another account's nights are never sent without the person saying so
Found       reading the code for the owner's sign-in review, not on a phone
Locked by   npm run check — durability.test.ts, "another account signing in on
            a phone with nights unsent" (held, then kept, then added)
Status      fixed: `queueOwner.ts` holds the queue and `/other-account` asks
            (owner: "ask first"); Sign out is `scope: 'local'`
```

### B115 — the calculator's New hand icon takes a header line of its own

```
Screen      /odds (Poker calculator)
Seen        the round New hand icon dropped under "Texas Hold'em card and chip
            odds" on a phone with its text turned up, a third header line
Expected    the header is the title and its line, icon or no icon
Found       27 Nov, a TestFlight screenshot from the owner
Locked by   check:ui — ui-audit route pass on /odds (meta-line-truncated);
            the height itself is held by construction: the icon's slot is the
            meta line's line height (inlineSlot in Screen.tsx)
Status      fixed: Screen's metaTrailingInline — the row never wraps and has
            no floor (B112 and B68 still hold everywhere else), the icon sits
            in a slot one meta line tall and overhangs it, and the subtitle
            shrinks to fit (0.7) on a phone
```

### B114 — the home tile reads "Poker to…"

```
Screen      / (club home), the fourth tile of the grid
Seen        "Poker to…" on a phone with its text turned up — the name grew
            with the system size, the fixed tile did not (6% to spare at 360,
            20% at 393, at 100%)
Expected    "Poker tools", whole, at every text size and width
Found       27 Nov, a TestFlight screenshot from the owner
Locked by   check:ui — ui-audit route pass on /, name-cut-off / name-uncapped
            (the WHOLE pass, on every name marked data-whole)
Status      fixed: the tile name is unscaledLabel (it does not grow) and
            adjustsFontSizeToFit at 0.8 on a phone as the backstop
```

### B113 — Your plan is empty on the live project

```
Screen      /plan, and the plan row in Settings
Seen        27 Nov: the live project has never had 0021 or 0022 applied, and
            `my_plan()` answers `pro` for the owner's account. No branch of
            /plan draws `pro`, so the screen came up with nothing on it
Expected    0018's pro and club read as Full until the server is migrated
Found       checking the live project before a real game
Locked by   npm run check — planWords.test.ts, "the server's own names for a plan"
Status      fixed: `tierName()` in planWords.ts; and 0021, 0022 and 0031
            applied to the live project on 29 November — the owner's plan and
            the promo code now read `full`, and 0021's two internals are closed
            to the API (db:verify, 14_membership.sql)
```

### B112 — the settled night's time is cut off beside its view control

```
Screen      /settled (and every pushed screen with a control on the meta line)
Seen        `08:43 → 12:…` at 360 wide and 120% text — 124 points wanted, 117 given
Expected    the whole time span; the control may move, the figure may not
Found       27 Nov, the full-board build, ui-journeys
Locked by   check:ui — ui-journeys "night settled", meta-line-truncated
Status      fixed: the meta row wraps, the control keeps the right edge
```

### B111 — a tap past the settled night's view menu opened Who pays whom

```
Screen      /settled, /watch, My stats — any screen with a Dropdown and a bar
Seen        the menu stayed up and the tap at the foot of the phone went to /payments
Expected    a tap anywhere past an open menu closes it and does nothing else (B77)
Found       27 Nov, ui-journeys — the full board put the bar where a list row was
Locked by   check:ui — ui-journeys "and a tap outside closes it",
            "and the tap did not open a night"
Status      fixed: Screen's body sits over the footer strip (zIndex 2), so the
            menu's backdrop covers the bar too
```

### B110 — a game figure under a name clipped to `+12.` on Deductions

```
Screen      /deductions, and the share sheet over it
Seen        `+12.4k` in 46 points and `+1,620` in 49 at 360 and 120% text once
            a spend and a share made the pill of terms four long; the spend
            times `10:26` wrapped to two lines in the list under it
Expected    every figure whole on one line
Found       27 Nov, ui-journeys
Locked by   check:ui — ui-journeys "deductions · a spend added after the count",
            "a share, by hand" (clipped, wrapped)
Status      fixed: the right column is capped at 62% and its pill wraps between
            terms; the spend time has a floor rather than a width
```

### B109 — the bar's narrow half fell off the right edge

```
Screen      /settle-up out of balance (Fix), Tonight (Bill)
Seen        `Settle the night` took the whole bar and Fix sat past the edge
Expected    the narrow half 104 wide at the right, the wide half the rest
Found       27 Nov, photographing the build beside the drawings
Locked by   check:ui — ui-audit label-out-of-its-control on /settle-up
Status      fixed: a fixed flex basis — react-native-web read `flex: 0` as zero
```

### B108 — a function a migration "revoked from public" is still callable on Supabase

```
Screen      not a screen — the API, with the app's public key
Seen        9 November, applying 0024 to the live project: `release_seat` and
            `deletion_plan_for`, both meant to be internal, were executable by
            `anon` and `authenticated`. Anybody holding the public key could
            unclaim any seat in any group, or read any account's groups by id.
            Closed by 0026 minutes later; nothing had called them
Expected    a function a migration closes is closed on the real project
Found       checking grants on the live project after applying 0024
Locked by   db:verify — the shim now sets Supabase's default privileges, and
            `16_delete_account.sql` asserts none of 0024/0025's internals is
            executable by anon or authenticated (red without 0026)
Status      fixed in 0026 for 0024/0025, and in 0027 for `grant_founder`
            (owner, 9 November) — both applied to the live project
```

A Supabase project grants EXECUTE on every new function in `public` to `anon`
and `authenticated` by name. `revoke … from public` removes neither grant. The
local test database had no such default, so it was more private than the real
one and every check passed.

**The same is true of older functions, and one matters.** On the live project
on 9 November `grant_founder(uuid)` (0018) is executable by `anon` and
`authenticated`: anybody with the public key can give any account — their own
anonymous one — a Full plan for ever, which is the gate on starting a group.
`admin_caller_ok()` is exposed too and only answers a boolean.
`membership_of` and `spend_host_night` (0021) will be the same the day 0021 is
applied — whoever applies 0021 closes those two by name in the same
session. `grant_founder` is closed by 0027, asked about first and applied the
same day; `11_accounts.sql` asserts it.

### B107 — an account cannot be deleted, and the database refuses it if you try

```
Screen      Settings → Account (no row yet) — and the server under it
Seen        there is no way to delete an account, in the app or on the server.
            App Review refuses an app that creates accounts and cannot delete
            them (5.1.1 (v), `app-store-launch.md` A1). And a raw
            `delete from auth.users` FAILS at Postgres for anybody who ever
            hosted a group, issued an invite, signed a shortfall, claimed a
            seat, redeemed a handover code or recorded a passed night
Expected    one function deletes the caller and only the caller: their seats
            become names again, a group nobody else is in goes with them, a
            group with members is closed and kept with no host, and nothing
            is refused except while a game is running on the account
Found       28 September, `design-request-account-deletion.md`; worked
            against `main` at 0023 on 9 November
Locked by   db:verify — `supabase/test/16_delete_account.sql` deletes a host,
            a member and a watcher, each with real holdings, and asserts what
            is left. The sheet has no board yet, so check:ui cannot see it
Status      fixed — server in 0024 (9 Nov), the sheet built to the approved
            board `design/handoff-account-and-names/` the same day
            (`/delete-account`). Not yet seen deleting on a real phone
```

The design doc counted five things in the way. Working it against 0023 found
**eight**, and the three it missed are the ones that would have shipped a
function that failed on the first real account:

- `settlement_discrepancy_is_confirmed` says a shortfall has a signer, so
  changing `discrepancy_confirmed_by` to `set null` alone just moves the
  failure from the foreign key to the check.
- `session_writer_guard` refuses *every* change to `writer_user_id` outside a
  handover — including the `set null` the foreign key does on delete. Anybody
  who was ever passed a night could not be deleted.
- `ledger_entry_no_delete` refuses every delete of a ledger row, including the
  cascade from a group that is deleted with its host. A private group with one
  buy-in in it could not go.

And one it said was fine: `night_handover.created_by` is `cascade`, so deleting
a host would have deleted the record of who they handed a night to — and with
it the redeemer's `is_book_member`, which reads that table. It is `set null`
now, with the other hand-off columns.

**And the names, 9 November (0025).** The owner's rule is that a deleted
person's seat keeps the name the admin typed. 0024 kept it on the seat, but two
records name a person by account — who passed a night to whom, and whose phone
a late change came from — and read the name through the account's claimed
seat, which a delete removes. Those rows would have gone nameless, and the
design doc had proposed a new string, *"a former member"*, for them. Instead
each row now remembers its seat, filled by a trigger on insert and backfilled,
and every reader takes the seat's name first: `night_role`, `my_passes`,
`late_change_sources`, and the watch feed in `watchNight.ts`. No new string.
Locked by the same suite: a hand-off between two deleted accounts still reads
*Hana → Olek*.

### B104 — My stats' hours, and every night's length, ignored when the night ended

```
Screen      G4 My stats (the period card's `6 games · 25 h`), Sessions and
            Last games (each row's length)
Seen        4 Nov, the owner: the period totals do not count correctly.
            `nightAsMine` took a night's length from its LAST LEDGER ENTRY and
            never read `endedAt`. A night pulled from the server carries its
            buy-ins as entries and its counts as counts, so its last entry is
            the last buy-in and it lasted minutes, or nothing; and a late change
            the next day stretched a night to sixteen hours
Expected    start to `endedAt` — the close the host sets on `/end-time`, the
            one `/settled` prints — with the last entry only as a fallback
Locked by   `book.test.ts`, "are in the book": a pulled 18:00–23:00 night is
            300 minutes. Red before the fix (it read 0)
Status      fixed in this commit
```

The money totals were read against the same night and add up — `summarise` is
tested and the nets are the engine's frozen scores. Open: the graph and
`Last games` follow the group but not the period, deliberately (they are counts
of nights, `stats.tsx`), which can read as the total disagreeing with them.

### B105 — the past night's meta line gains its length (open)

```
Screen      /settled, the line under the date
Asked       4 Nov, the owner: show how long the game ran beside the two times
Tried       `12:02 → 15:18 · 3h 17m` on that line. check:ui, the big night at
            360: "meta-line-truncated — needs 153 in 138", and 183 in 163 at
            120% text. The view control shares the line, which is B81 again
Status      open — not shipped. Needs the owner to choose where the length
            goes; the attempt is commit c6577ec on claude/sharp-carson-3ok5wm
```

### B106 — a dealt card left a blank in the card keyboard

```
Screen      /odds, the deck
Asked       4 Nov, the owner: a card already picked should show a placeholder,
            not a gap
Now         the blank keeps its rank and pip in `muted`, on `surface` with no
            card stock — readable, and plainly not a card that can be picked
Locked by   `ui-odds.mjs`: the dealt 9♥ still names itself in the deck
Status      changed in this commit
```

### B103 — My stats' graph wrote `$0` over a break-even night before any tap

```
Screen      G4 My stats, the RESULT PER NIGHT graph
Seen        4 Nov, reported by the owner: no column states its figure until it
            is tapped, except the break-even one, which wrote `$0` over its
            yellow mark all the time
Expected    the same as every other night — the mark alone, and the figure in
            the readout when the column is tapped
Locked by   `nightsChart.contract.test.ts` (in `npm run check`): the chart may
            write a figure only in the readout and the accessibility label. No
            browser check can see it — the `ui-journeys` My stats stop has no
            nights to draw after B79
Status      fixed in this commit
```

The label was the `handoff-sessions-stats` cut's own, drawn deliberately as
"the only column whose height says nothing". The owner overruled it; the
departure is recorded in `docs/screens.md` under the graph, so a later session
holding the screen against the board does not put it back.

### B102 — a seat given its first card kept the last result on screen for one frame

```
Screen      /odds
Seen        24 Oct, writing the status line's logic down as a spec and reading
            the code against it. The result is kept with a key made of the
            COMPLETE hands, the board and the dead cards. A seat holding one card
            is none of those, so dealing someone their first card leaves the key
            unchanged and the old result still matches it: for one frame the line
            said "1,712,304 boards dealt · exact" and the other seats still showed
            their figures, beside a seat that needs a second card. The spec says
            that state wins over everything
Expected    "Player N needs a second card", and no figures, the moment the card
            lands
Locked by   `oddsStatus.test.ts` holds the precedence in the one function that
            writes the line; and `shown` is now derived only while the table is
            valid, so the figures cannot outlive it either. The single frame
            itself is not observable from a browser script, as with B101
Status      fixed in this commit
```

The same family as B101 and for the same reason: the key says which cards a
result was counted for, and it was never asked whether the table is still one
that can be counted.

### B101 — the odds screen painted the last table's figures for one frame, and could crash on them

```
Screen      /odds
Seen        24 Oct, by planting a bug in the screen's half-dealt-seat guard to
            see whether ui-odds.mjs would notice: the page died with "Cannot
            read properties of undefined (reading 'win')" on the tap that made
            a third hand. Without the planted bug nothing crashed — but the same
            fault was there in a milder form: the first render after ANY tap
            still held the previous table's result, because the effect that
            replaces it runs after the paint, so one frame of figures and a
            "boards dealt" line belonging to different cards was on screen
Expected    figures only ever for the cards they were calculated from
Locked by   the crash form: ui-odds.mjs now fails a table on any uncaught page
            error, and said "timed out after 90 seconds" before that. The
            one-frame stale paint is NOT held by any check: a single frame is not
            observable from a browser script, so it is held by the code — the
            result and the progress are stored with a key made of the cards, and
            what is shown is derived from them only when the key matches
Status      fixed in this commit
```

Today the crash could not be reached by a person. Every change to which hands
are complete passes through a seat with one card, which sets a problem and
clears the result before the next hand arrives — so the guard was holding the
whole thing up, and nothing said so. Planting a bug in the guard is what made
it say so.

The fix costs nothing a person can see and one thing they cannot: adding an
empty seat used to restart a finished calculation, because the table object was
new, and no longer does, because the key is the cards.

### B100 — the meta line under a pushed title loses its descenders on a long screen

```
Screen      every pushed screen whose body is taller than the phone — Settings,
            and the odds calculator the moment it existed; `docs/screens.md`
            had noticed it on R1 (/payments) on 6 September and left it,
            because the fix is in Screen.tsx
Seen        24 Oct, on the odds calculator's screenshots: "1,712,304 boards
            dealt · exact" with the bottom third of every glyph gone. Measured
            in the built app at 393 × 852: #screen-meta is a 12-point box
            holding an 18-point line on /odds and on /settings, and the full
            18 on /players and /club-rules, whose bodies fit the phone
Expected    the line drawn whole on every screen, whatever is under it
Locked by   npm run check:ui — ui-audit.mjs, "head-clipped": the title and the
            meta line of every route must be at least as tall as the text in
            them. Against the build before the fix it reports /odds and
            /settings in both themes at both widths; after, nothing
Status      fixed in this commit
```

`Screen` is a column: the title row, the meta line, the lede, then the scroller
with `flexShrink: 1` so that a long body gives way to the footer. A React Native
`View` does not shrink unless told to, and the title row is one, so the title
was never touched. A `Text` on the web DOES — react-native-web gives it
`flexShrink: 1` — and the meta line and the lede are `Text`s, so when the body
overflows they give way too, in proportion to their height against the body's.
A body twice the phone takes a third of the meta line; a body that fits takes
nothing, which is why it looked like a fault of the long screens.

The fix is `flexShrink: 0` on the two, which is what the title row already had
by being a `View`. Nothing else moves: the scroller still absorbs the overflow,
and a screen that fit before fits now. `metaShared` keeps its `flexShrink: 1`,
which is horizontal — that one sits in a row beside a control and B82 is about
it giving way to the control, not to the body.

### B99 — check:ui is red on main, and it was red before the rulings branch

```
Screen      /new-night — the Small blind, Big blind and Standard buy-in fields
            behind Change (B78's screen); and every stop of the played night
            that draws a clock time at 120% text — deductions, a spend after
            the count, the spend keypad's covered-by, the player card counted
            out, a share by hand
Seen        23 Oct, running the gate before merging feat/rulings-step-1, and
            then again on main at 5aa9f32 with none of the branch's files
            present. The same findings both times: "amount-field-too-narrow —
            4 digits need 46.87 in 43 at ×1.1" twelve times on /new-night, in
            both themes at 393 and at 360; and thirty-seven "wrapped — 2 lines
            · 120% text" lines across the night's stops, every one of them a
            time such as 07:01. Only the times differ between the two runs,
            because the night is played at the wall clock. The audit's other
            passes and all 26 sheets are clean on both
Expected    the gate green on main — B78 says the fields were, on 15 Sept
Locked by   the two passes that found it: ui-audit.mjs "amount-field-too-
            narrow" and ui-journeys.mjs's clipped pass at 120% text. This
            entry records that they are red, not a new check
Status      fixed in this commit — all of it, on the owner's word to fix it
            before merging the rulings branch over it
```

**The advance was a number of points, and a number of points moves with
nothing.** `fieldWidth()` took 9.8 for the card's fields and 10.4 for the
seat's, read off one rendering on one machine — B78's own fix. The gate's
first run on this machine with Figtree installed (`ui-fonts.sh` fetched it;
every board is drawn in it) measured the widest digit at 0.666 of the font
size, which is 10.65 points at 16 and 11.72 at the ×1.1 cap: four of them
need 46.87 in a box of 43. It takes the font size now and a digit width as a
share of it, `DIGIT_EM = 0.68`, which clears Figtree's widest digit, SF Pro's
and Roboto's. The cap is unchanged; it was never the half that was wrong.

**The time column was a box, and a time at 120% text is wider than the box.**
Five files drew a time in `width: 44` — `Row`, `SpendList`, the bill, the
player card, late changes — and the journeys pass found "07:01" on two lines
at 120% on every stop that draws one. `minWidth: 44` with `flexShrink: 0` is
the whole fix: every time is five characters, so a column that grows with its
content still lines up down a list, and a column that cannot grow wraps.

**And three figures the same face pushed out, which the first two had hidden.**
With the times fixed the journeys pass reported what was under them, and all
three are on main too: the *Left to move* figure on Who pays whom reads
"$13,…" at 120% because the status pill beside it grew and the figure's column
was the one allowed to shrink; and on the player card the three summary
figures in the millions come to more than the card at 360 and the third
either clips ("$140M", 163 in 159) or leaves the card ("−$1.2M"). The card's
own comment had measured "270 of the 288" on the fallback face. Both cards
wrap now — `flexWrap` with a row gap — so the half that will not fit drops to
a second line and is read in full; at the board's width and figures nothing
wraps, and nothing shrinks a figure.

**And one more, on Tonight, under the sheet.** The last "$140M" the pass
reported was not on the player card at all: a sheet's pass reads the whole
page, and this was Tonight's own 44-point headline behind it. Its column was
`flex: 1` — a basis of zero — so it never claimed its figure's width and took
what the right column left, 159 points for a figure needing 163, while the
small print beside it kept every point: the opposite of what the stylesheet's
own comment said the row was for. The headline column has a basis of auto and
no shrink now, the right column shrinks and its `in play` line is allowed to
wrap, right-aligned, which is the reflow the comment described.

**Why it was clean before.** Neither pass had changed. The face had: a check
that measures text in whatever font the machine renders measures a different
width on a machine with the drawn face than on one without it, and until this
run the gate on this machine had been measuring the fallback. That is the
same mechanism as B14 in a different coat — a pass reporting clean over a
state it never saw — and the reason the gate installs Figtree first.


### B98 — the scrim is the ground at 94%, and every word about it says 68%

```
Screen      every sheet (Chrome B) — `Sheet.tsx`, and `scrim` in `tokens.ts`
Seen        not on a phone; found 22 Oct drawing the rulings mockups against
            the code. The token is the ground at 94% in both themes
            (`rgba(12,13,15,0.94)` / `rgba(244,244,246,0.94)`), so the screen
            behind a sheet shows through at 6%. The comment three lines above
            it says ".32 behind, the ground at 68%"; the comment in `Sheet.tsx`
            says the same; `09-navigation.md` § Chrome B draws "what you were
            looking at, opacity .32"; and `chrome.behindSheet` is 0.32 and
            read by nothing. All of it arrived in one commit (18a94a3, 10 Sept)
            already disagreeing, so the phone has shown 94% from the first day
            and no doc has ever said so
Expected    one answer. Either the board's: 0.68 in both themes, and the
            screen behind reads as a screen. Or 94% on purpose — a sheet's
            content behind it is noise at 32% and nobody reads it — in which
            case the two comments, the doc and `behindSheet` say 94% too
Locked by   nothing yet — `ui-audit.mjs`'s sheet pass measures the panel and
            never the scrim. One line reading the scrim view's alpha against
            `chrome.behindSheet` holds whichever is chosen, and gives that
            constant its first reader
Status      open — the owner's call. Nothing in the app changed for this entry;
            the rulings mockups (`docs/rulings-screens.html`) draw the token
```

### B97 — a watch link died whole on a server without 0020

```
Screen      /watch (X1) — `watchNight.ts`, `loadWatchedNight`
Seen        not seen; found 26 Sept checking what a phone needs from the
            server before a real night. The watcher's read gained
            `night_pass` (0020) beside the five reads that ARE the night, and
            any one refusal throws. On a project that has not run 0020 the
            table does not exist, so every share link read "This link isn't
            live" — for want of one line on the feed. The live updates had
            the same shape: every table the screen listens to was one realtime
            channel, and a channel naming a table the server lacks is refused
            whole, so the watcher's figures stopped moving
Expected    the night, live, with no hand-off rows, until 0020 is applied
Locked by   nothing yet — the checks run with no server at all. The read is
            marked optional and each table has its own channel, both with the
            reason beside them in `watchNight.ts`
Status      fixed — the read in 1ce38ad, the channels the commit after —
            NOT yet seen on a phone
```

### B96 — a member reading a pulled night was handed the host's dock

```
Screen      Tonight (`session.tsx`), on a claimed member's phone after Fetch my
            nights, with the host's night still open
Seen        not seen; found 26 Sept building the role line. Home hides the
            start card from a reader who is not the admin (`useIsAdmin`), and
            Tonight never asked: any phone that could open the night got the
            dock, the drawer, End this poker night and a chevron on every row.
            Every write the dock makes is refused by the server for that
            account, and a refusal at the head of the queue parks every night
            behind it (B91's hazard, by another door)
Expected    a reader who does not record the night reads it: no dock, no
            chevrons, the read-only band naming who does — states 2b and 20b
            of `design/handoff-game-admin/`
Locked by   nothing yet — the cold screen is the admin's on every phone the
            checks drive, and a member's phone needs a second account. The
            rule is one line (`recording = admin && !away`) and the states it
            draws are the cut's, so a screen that shows a watcher a dock is a
            screen that has lost the line
Status      fixed in this commit — NOT yet seen on a phone
```

### B95 — a watcher's screen did not hear half of what changed

```
Screen      /watch (X1) — `watchNight.ts`, and the database's realtime feed
Seen        not seen; found 25 Sept tracing how a watcher's screen updates.
            The screen re-reads the night when the database says something
            changed, and it listened for ledger_entry, final_count and session.
            Only ledger_entry, session and session_seat were ever added to
            the `supabase_realtime` publication (0001), so:
              - counting a stack never reached a watcher until the next buy-in
                or status change happened to arrive (final_count not published)
              - a guest seated mid-game (session_seat) was published and not
                listened for; their new name (player) was neither
              - a money rule changed mid-game (money_rule) was neither
              - a count cleared by a cash-out is a DELETE, and the feed cannot
                filter deletes by night, so even a published table never said
            And, separately, the watcher's copy of the ledger dropped
            covered_by and spend_group — the B92 fault on the watch screen: a
            spend the piggy bank paid for settled differently on a watcher's
            phone than on the host's
Expected    every change the watcher's figures depend on reaches their screen
            as it happens, and the watcher settles the same ledger the host does
Locked by   npm run check — `watchFeed.test.ts` holds every table the watch
            screen reads to being both listened for and published by a
            migration; npm run db:verify — `12_live_feed.sql` asserts the same
            list is in the publication of a fully migrated database
Status      fixed in this commit (0019) — NOT yet seen on a phone
```

*B92, B93 and B95 reached `main` on 26 September on their own, ahead of the
pass-the-book work they were found in, which is parked on
`claude/multi-admin-game-access-cpwbpw` for a redesign. **B94 is that branch's**
— two faults in its own handover screens — and is not on `main` because the
code it fixed is not; the number is taken, not skipped.*

### B94 — two faults the first run of the handover in a browser found

```
Screen      /settings and Tonight on a phone whose night was taken back;
            /late-changes
Seen        23 Sept, driving the real web build through a handover against a
            stubbed server (the screenshots the owner asked for):
            1. the host took the night back while the dealer's phone had no
               signal; the queue marked it away in SQLite, but the store the
               screens read never heard — the phone went on offering Pass the
               book and would have taken more rebuys (handed in later, so not
               lost, but the screen said the wrong thing)
            2. a guest added on the other phone read "Someone bought in" on
               /late-changes, because the name lived in the row above
Expected    1. away on the screen within one look (15 s) of the server saying so
            2. "Mara bought in"
Locked by   ⚠ neither is in a check yet — both were found and re-verified by
            the same browser run, which is not in `check:ui`
Status      fixed in this commit — NOT yet seen on a phone
```

### B93 — what a spend was for never reached the server

```
Screen      none directly — `nightStore.ts` `append`, so every spend's note
            ("Pizza") on every phone that ever read a night back
Seen        not seen; found 23 Sept on the parked pass-the-book branch, which
            re-records entries through the same call
Expected    `ledgerRepo.recordEntry` puts the note in the queued payload — its
            own comment says so — and `entryRow` sends it as `note`
Found       23 Sept. `append` called `recordEntry(sessionId, draft, occurredAt)`
            and never passed the note, so the phone kept it locally and the
            server's `note` column was null for every entry ever sent
Locked by   npm run check — `spendNote.test.ts` records a spend and asserts
            the queued entry carries its note
Status      fixed in this commit — NOT yet seen on a phone. Notes already lost
            stay lost; the phone that recorded them still has them
```

### B92 — a night pulled off the server forgot who paid for a spend

```
Screen      none directly — `pull.ts` `toEntry`, and so every night a claimed
            member reads back
Seen        not seen; found reading the pull while building Pass the book.
            `ledger_entry` is read with `*` and `toEntry` mapped nine of its
            columns: `covered_by` and `spend_group` were dropped on the floor
Expected    a spend the piggy bank paid for arrives as one. The engine reads
            `coveredBy === 'kitty'` to take it out of the piggy bank
            (`packages/core/src/ledger.ts`), so without it the figure moves
Found       23 Sept, on the parked pass-the-book branch, reading the pull
Locked by   ⚠ no test pins the two columns yet — `pull.test.ts` asserts the
            READ lists, not what is kept
Status      fixed in this commit — NOT yet seen on a phone. Nights already
            pulled keep what they froze with; a reinstall reads them afresh
```

Since 0004 a spend has four shapes and two of them have no payer: one the piggy
bank covered and one nobody has been named for. The send side has carried both
columns since 0004 — `entryRow`'s own comment is about exactly this — and the
read side never did. A member's frozen copy of a night with a piggy-bank pizza
was therefore settled at figures the table was not paid on.

### B91 — a watch link read as an account, and the queue believed it

```
Screen      /settings' Account section, /invite, /auth-callback — and, where
            it costs something rather than merely reading wrong, `drain()` in
            sync.ts and the retry pump
Seen        a phone that has opened a share link shows **Signed in as
            unknown**, with Sync now, Fetch my nights and Share this night
            under it. None of them belong to that phone: it has no account, it
            belongs to no book, and the row policies refuse it every write
Expected    a watcher is not signed in. The app has always said so out loud —
            /sign-in's own first line is *"Only the host signs in. Players are
            names you type, and watchers open a link"*
Found       20 Sept, reading the screen with the owner
Locked by   npm run check — who.test.ts pins the three answers, and then holds
            the five callers to not asking the question the wrong way: the
            comparison is banned from their source, in the manner of
            storageCoverage.test.ts. Verified against the fault: restoring
            `session !== null` in settings.tsx reports that file by name
Status      fixed in this commit — NOT yet seen on a phone
```

**`session !== null` is not "signed in", and this app makes anonymous sessions
on two ordinary paths.** `redeemShareToken` and `redeemInvite` both call
`signInAnonymously` first, deliberately and correctly: a grant has to be
attached to somebody, and somebody starts as a key on the handset. The result is
a real Supabase user with a real JWT, no email, and no book.

Six places asked the null question. Three of them only drew the wrong thing —
Settings offered a watcher the host's controls, `/invite` let them through a
gate whose copy already said *"you have to be signed in to make one"*, and
`/auth-callback` told somebody whose sign-in link had just been refused that
they were **Signed in** and sent them back to the club.

⚠ **The other two are the ones worth the entry.** `drain()` and `useBackupPump`
both read a session as permission to send, so a watcher's phone would push the
whole local book under an anonymous identity. **The outbox halts at its first
failure, on purpose** — see `queueable.ts`, which exists for exactly this shape
of hazard — so the first refusal parks the queue behind something it can never
get past, and the pump retries it on a backoff for as long as the app is open.
Nothing on any screen would have said so.

The question is asked once now, in `who.ts`, and it has three answers:
`nobody`, `anonymous`, `person`. `is_anonymous` is optional on Supabase's `User`
and the test is `=== true`, so a server too old to answer reads as a person —
the safe way round, because the alternative locks a host out of their own
controls.

⚠ **Still open: an anonymous phone can queue writes it will never send.** The
gates above stop it sending them, which is the halt-the-queue hazard, but a
watcher who somehow reaches a writing screen still fills a queue that only an
account can drain. Nothing in the app routes them to one today; it is a
containment rather than a proof.

*Numbered **B91** on merge, not when written — it was B89 on its branch, and
the entry above it was written in the same commit as B90 and keeps that number.
The sixth collision this file has recorded, and the second in a day: a session
hardening `check:ui` merged its own B89 while this one was in that very gate.
Same resolution as every time — **the entry already on `main` keeps the
number**, and this one moved up past it, with its references: the fifteen `B89`
mentions across `who.ts`, `sync.ts`, `backupPump.ts`, `useSession.ts`,
`settings.tsx`, `invite.tsx`, `auth-callback.tsx`, `who.test.ts`,
`accountLine.test.ts`, `scripts/ui-audit.mjs`, `docs/screens.md`,
`docs/storage-and-sync.md` and B90 above moved with it. The commit message on the branch still
says B89, because it was written before `main` moved and a pushed message is not
worth rewriting; the file is the record, and the file says B91.*

### B90 — Settings said "Backed up" to a phone that had never signed in

```
Screen      /settings — `Where it lives` under *This night*, `Signed in as`
            and the signed-out invitation under *Account*, and the
            `Connection` verdict that landed between them
Seen        a fresh install, signed out, reads **Backed up**. Nothing has ever
            left that phone and nothing can: the queue is empty because the
            seeded night is kept out of it by `queueable.ts`, and there is no
            account to send it under. The most reassuring string in the app is
            reachable by having nothing to be reassured about
Expected    one answer to one question — is there a second copy of this book,
            and if not, why not — rather than three rows in two sections that
            cannot see each other
Found       20 Sept, by the owner, asking what the sign-in statuses on this
            screen mean. The answer needed four paragraphs, which was the
            finding
Locked by   npm run check — accountLine.test.ts carries B84's six cases over
            intact and adds the axis they could not see: *never says Backed up
            to a phone that cannot send*, over every queue depth and both
            kinds of phone that cannot. Verified against the fault: reinstate
            the old rule (`Backed up` whenever the queue is empty) and it
            reports the signed-out and watcher cases by name
            npm run check:ui — ui-audit.mjs holds `/settings` to rendering a
            non-empty account line that does not say `unknown`, the same shape
            as the build-stamp check beside it
Status      fixed in this commit — NOT yet seen on a phone
```

**Two axes, asked separately, drawn at once.** `backupLine()` read the queue
and knew nothing about auth. The `Account` section read auth and knew nothing
about the queue. `checkConnection()` read the server, only when tapped, and its
answer arrived as a third note below a list of controls. Every one of them was
correct about its own axis, and a host had to join them up: *Saved on this phone
· 12 waiting* under one heading and *Sign in to keep a copy on the server* under
another are the same sentence, and nothing said so.

**Where it went wrong rather than merely unclear is the empty queue.** `waiting
=== 0` meant `Backed up` for every phone, and it is the state a phone with no
account is in the moment it is installed — B84's own rule, *"not asked yet must
never read as Backed up"*, one axis over from where it was written.

`accountLine.ts` is the merge: every fact in, one line out, and the order of the
questions is the point — a server at all, then who is holding the phone, then
whether the server still accepts them, then how much is queued. Each one makes
the ones after it meaningless, and the screen used to ask them in the opposite
order.

⚠ **THREE STRINGS ARE NEW AND NO BOARD DREW THEM.** Settings is governed by no
handoff cut, which `docs/screens.md` has always recorded. The watcher sentence
(B91 had no state for it, so there was no copy either), `Saved on this phone`
without a count, and the section heading `This phone` — one word, changed
because moving the status row out left `This night` sitting over two controls
that write every night on the handset. All three are flagged in
`docs/screens.md`.

**It closes an open item rather than adding one.** The queue figure was the
whole app's under a heading that said *This night*: flagged in the screen, in
B84, and in `docs/storage-and-sync.md` as waiting on a copy decision nobody had
a cut to make. Moving the row to the section about the account, where the
sign-in it depends on already lived, is that decision.

⚠ **`last_error` still outlives the account that earned it.** The line now hides
it when nobody can send, rather than drawing the last account's complaint under
a sentence explaining that nothing is being sent — but `remove()` still does not
clear the column, which is the same open item B84 left. Clearing it properly
belongs in the store.

### B89 — the merge gate could pass on a build that did not contain the change

```
Screen      none — `npm run check:ui` itself, which is what stands between a
            screen fault and `main`
Seen        `scripts/ui-gate.sh` ran `bash scripts/ui-build.sh` and never read
            its status. `ui-build.sh` is `set -e` and exits non-zero when the
            export fails; `ui-gate.sh` is deliberately NOT `set -e`, because
            each of its three passes has to run even when the one before it
            failed — so a failed export was discarded and the gate carried on
Expected    a gate that cannot report on a build it did not build
Found       20 Sept, while fixing B88 — the gate skipped a rebuild and audited
            a `.web` that predated the change, which is the same hole reached
            by the staleness heuristic rather than by a failed export
Locked by   NOTHING AUTOMATED, and that is said plainly rather than left to be
            assumed: no check in this repository watches the checker. Verified
            by hand instead, both ways — with `export:web` forced to exit 1 and
            a stale build in place the gate now stops at "screens: NOT
            CHECKED", exit 1; with it restored, "screens: clean.", exit 0
Status      fixed in this commit
```

**The failure is a green run, which is the only kind nobody re-reads.** A
bundler error in the code being merged leaves the previous `.web` untouched.
The gate then served yesterday's build, held every route against the handoff,
measured all 22 sheets, played a night through, found nothing wrong — because
nothing *was* wrong with yesterday's build — and printed `screens: clean.` with
exit 0. The change being merged was never opened in a browser.

This is the fault the port note in that same file is already about, reached by
another door: *"it QUIETLY AUDITS THE WRONG BUILD, and that is a green run that
proves nothing."* Same sentence, different cause. The build's status is now
read, and a failed export stops the gate rather than falling through to the
previous one.

**And a missing Playwright now says so instead of blaming the screens.** Every
pass dies on `Cannot find module 'playwright'`, which is a non-zero exit, so the
gate did refuse the merge — correctly — and then printed *"screens: findings
above. Nothing merges on this"*, which sends a reader to look for a finding in a
log that contains three stack traces and no screen. The tool being absent and
the screens being wrong are different answers. It is checked once, before
anything is built or served, with the install line the file's own header
documents.

**Both new exits say NOT CHECKED rather than findings**, and that wording is
the point of the entry: a gate is allowed to refuse, and it is allowed to pass,
and the third answer — *I could not look* — has to be distinguishable from the
first two or it gets read as the second.

⚠ **A checker with no check on it is what this entry is.** The two runs above
are the whole verification and they were done by hand. If `ui-gate.sh` is
touched again, do them again: force `export:web` to fail with a `.web` already
on disk, and confirm the gate stops.

### B88 — the sign-in sheet asked for a code the app has never sent

```
Screen      /sign-in, the *Check your email* stage
Seen        "A link and a six-digit code are on their way to you@…", with a
            field under it and *Sign in* blocked until six digits are in it.
            The email that arrives carries a link and no digits, because the
            project sends Supabase's STOCK magic-link template — the box is
            read-only until custom SMTP is on, and that has not been done
Expected    the screen to describe the email that is actually sent
Found       20 Sept, by the owner, reading the sheet against the mail. Named
            in B86's own closing paragraph fourteen days earlier — "the code
            field is dark until they are" — and left as a dashboard problem
            rather than a screen one, which is the part that was wrong
Locked by   npm run check — authLink.test.ts asserts the sheet verifies no code
            and draws no numeric field, and that magic-link.html prints the
            confirmation URL as text and carries no `{{ .Token }}`. Verified
            against the fault: with a `number-pad` field back on the sheet and
            a `{{ .Token }}` back in the template, both go red by name
Status      fixed in this commit
```

**This is a bug about a dependency, not about a string.** The app was built
against `docs/email-templates/magic-link.html` — a file in this repository that
is a *proposal* until somebody pastes it into the Supabase dashboard. Nothing
here can tell whether that has happened: `npm run check` cannot reach
`supabase.co` and neither can `check:ui`, and a session running in the cloud
cannot either. So the code was written in the app (`signInCode.ts`,
`verifySignInCode`, the field), written in the template (`{{ .Token }}`), and
never once sent.

**The cost is paid at the worst moment in the product.** Everything else in this
app is behind the host's sign-in, so this screen is where somebody who cannot
get in is standing — and what it did was promise them a thing that was not in
their inbox. A host who reads "a six-digit code is on its way", finds no digits,
and types the only six-ish thing in the mail is now certain the app is broken,
before they have seen any of it. **A fallback nobody wired up is worse than no
fallback**, because it spends the one screen that had to be honest.

**The argument for the code was good, and it is the reason this took three
weeks to see.** It is B66's, and it still stands as far as it goes: a link is
four systems agreeing — Go's `html/template` sanitiser, the mail client's
willingness to render an anchor, the project's redirect allow-list, and the
phone's idea of which app owns the scheme — and **three of those four refuse
silently**. A screen whose only exit is that link has no way out of any of them.
Every sentence of that is true. It just was not about this app, which sends a
different email than the one the argument was written against.

### What carries the weight now, since the risk did not go away

Three things, and the property that matters is that **none of them needs a
dashboard step to be true today**:

| | |
|---|---|
| **The confirmation URL as text** | The mail prints the same https address under the button, as a plain string rather than markup — so a stripped anchor, a plain-text view and a corporate gateway all leave it intact, and pasted into a browser on the phone it takes the identical hop. **Supabase's stock template has this row too.** That is the whole difference from the code: it is a fallback that works in the mail being sent. It answers three of the four silent refusals, and both `/sign-in` and `/auth-callback` now point at it. |
| **The redirect, on the sheet** | The fourth refusal — an allow-list miss — reports itself as success and is invisible from the phone. B86 put that address on the screen in every build; with the link as the only way in, that line is now the whole diagnosis rather than a convenience. |
| **A second email, with the wait shown before it is spent** | *Send another link* is the only button on that stage now, so throttling became likelier the moment the code went. `signInLink.ts` holds Supabase's 60-second floor on this side and counts it down on the button — a host meets the wait as a label, not as a 429 under a button that looked like it would work. |

**If the code is ever wanted, it is three changes in ONE commit**: custom SMTP
on, `{{ .Token }}` in the template *and the template pasted into the box*, and a
field in `sign-in.tsx`. Two of the three is this bug. The lock in
`authLink.test.ts` will go red on the third alone, which is the intended
direction — it is cheaper to argue with a failing test than to ship a screen
that lies to somebody who cannot get in.
*Numbered **B88** on merge, not when written — it was B87 on its branch. The
fifth collision this file has recorded, and the first one caused by two sessions
that never opened the same screen: a session stamping the night's end time
merged its B87 an hour earlier, and this one was still in the UI gate. Same
resolution as every time — **the entry already on `main` keeps the number**, and
this one moved up, with its references — the four `B88` messages in
`authLink.test.ts`, `docs/screens.md`, `docs/auth-test-period.md` and
`docs/design-request-sign-in.md` — moving with it. The commit message on the branch still says B87, because it was
written before `main` moved and a pushed message is not worth rewriting; the
file is the record, and the file says B88.*

### B87 — every night recorded the time the host tapped Settle, not the time the game ended

```
Screen      /session's End game, E2 Count up, /settled's meta line, the home
            card's "ended", Sessions, and the `ended_at` column on the server
Seen        a night played to about 03:00 whose totals did not add up, left
            open and finished the next afternoon, went into the book as a
            night that ended that afternoon. Every night in the book has the
            same fault; it is only visible on the ones settled late
Expected    the moment the cards stopped. `closing.ts` has said so since it
            was written: *"the night ENDED when counting started, not when
            the host finally tapped through the settlement"*
Found       20 Sept, by the owner, asking to be able to type the end time in
Locked by   npm run check — storageCoverage.test.ts asserts that End game
            calls setStatus('counting'), which is the call that stamps it,
            and that both screens showing an end time can reach /end-time.
            closing.test.ts asserts a hand-typed end time survives a close
            that happens a day later. Verified against the fault: with the
            stamp removed it reports "session.tsx never calls setStatus"
            npm run db:verify — 08_end_time.sql holds the four server rules
            the correction rests on, including that a frozen settlement is
            untouched by it. Verified against the fault: an assertion pointed
            at a legal update reports "the database allowed it"
Status      fixed in this commit — NOT yet seen on a phone
```

**The stamp existed, was tested, was documented, and was called by nobody.**
`setStatus('counting')` writes `ended_at` and never re-writes it, and the table
in `storageCoverage.test.ts` has always listed it as reaching the server. Its
only caller was a test. `session.tsx`'s End game pushed to `/count-up` and
stamped nothing.

So the fallback in `closeOf` — `night.endedAt ?? at`, described in its own
comment as covering *"a night that somehow reached a close without one"* — was
not a safety net. It was the only path, on every night this app has ever
recorded. The comment above it is a precise description of behaviour that never
happened once.

**Nothing could see it.** The store's tests pass: the function is correct.
`closing.test.ts` passed: it honours an end time when it is given one, and it
was always given one, because the fixture sets `endedAt` by hand. The screens
pass: they draw the figure they are handed. The fault lived entirely in a call
that was not written — the same shape as the faults `storageCoverage.test.ts`
was built for, which is why the check for it went there.

**The fix is two halves and the second one is the owner's actual request.** End
game stamps the honest moment. `/end-time` is a sheet on E2 and on the settled
night where the host types the real one, as a day and a four-digit clock —
because a night that crossed midnight and was settled after a sleep is not
described by `03:12` alone, and the two readings of it are twenty-four hours
apart.

⚠ **This is the first thing in the app that changes a night after it has
closed**, and the argument for allowing it is narrow: an end time is not a
figure. Nothing recomputes from it, no figure on `/settled` moves with it, and
the server's guard against editing a settled night is on the `settlement` table
rather than on this column. `08_end_time.sql` asserts all of that rather than
assuming it. The step above it on the same screen stays locked, because every
figure on that screen was derived at it.

⚠ **The correction needed its own queue operation.** `session.patch` refuses to
carry `ended_at`, in a comment older than this bug, because the server checks
`(status = 'settled') = (ended_at is not null)` and a refused row halts the
whole outbox. That reasoning still holds, so it was not bent: `session.ended`
carries the column alone and is only ever queued for a night that has already
settled, which is exactly the condition the constraint wants.

⚠ **No board draws the `/end-time` sheet.** Every string in it was written for
this change and none came from a handoff. `docs/screens.md` carries the flag and
the copy is the thing to look at first.

### B86 — the address you have to allow-list was printed only where it is already known

```
Screen      /sign-in, both stages, and the Supabase dashboard it is about
Seen        the sign-in email's link opened
            `http://localhost:3000/#access_token=…` — B66's symptom exactly,
            fourteen days after B66 was fixed. The sheet's own *Redirects to*
            line, which names the address that was missing from the allow-list,
            was not on the screen: it is behind `__DEV__`, and this was a
            published Expo Go build
Expected    the one line that turns this silent failure into a copyable
            address to be on the screen wherever the failure can happen —
            which is every build, and MOST of all the ones without a packager
Found       21 Sept, off two photographs, by the owner
Locked by   npm run check — authLink.test.ts asserts RedirectNote is not gated
            on `__DEV__`. Verified against the fault: with the guard put back
            it reports "the sign-in sheet hides its redirect outside dev"
Confirmed   20 Sept, on the phone, on build 333cf56. The sheet named its
            redirect, it went into the allow-list, and the next link signed
            the owner in. The dashboard had held three Expo Go entries all
            along — `pokerclub://auth-callback` and two for a packager on
            `192.168.0.107` — and NONE for a published update, which loads
            from `u.expo.dev` and not from anybody's laptop. That is the
            shape of address this bug was hiding
Status      fixed in this commit, and seen working on the fault it was found on
```

**B66 is a bug that comes back on its own schedule, and this entry is the
schedule.** That entry says so in its own words — the allow-list is a dashboard
setting no check here can read, the auth server reports a substitution as
success, and the `exp://` address expires by itself when an IP or a port moves.
What it left in place was a screen that tells you the current address, so that
when the fault does come back it is thirty seconds rather than an afternoon.

That screen printed it `if (__DEV__)`. So it is on the one build where the
address is already on your own machine, in your own terminal, in the QR code you
just scanned — and it is off on every build where the address is not guessable:
a published update in Expo Go, whose redirect is a `u.expo.dev` URL nobody can
reconstruct from memory, and a standalone build, whose `pokerclub://auth-callback`
is fixed but is still the thing the dashboard has never been told.

**The comment above it argued for the guard and the argument was backwards:**
*"Development only. A real build uses pokerclub://auth-callback, which is
fixed."* Fixed is not the same as known. A value that never changes and has
never been pasted into the allow-list fails exactly as silently as one that
changes every morning — and a published Expo Go build, which is how this app
actually reaches a phone, has neither property.

Nothing here is secret. A redirect URL is published by the mail it rides in,
as a `redirect_to=` parameter in a link sent over ordinary email, and it is
read there by anybody diagnosing this — `docs/email-templates/README.md` says
to read it there first. Printing it on the screen that generates it discloses
nothing and removes a step.

**The guard is gone; `url === ''` still hides the note**, because that is the
case where there is no server in the build at all and so nothing to allow-list.

⚠ **This fixes the half that is in this repository, and the other half is still
a dashboard.** The project's own sign-in mail on 21 Sept carried a link and no
six-digit code, which is the stock Supabase template — so step 4 (custom SMTP)
and step 5 (paste `docs/email-templates/magic-link.html`) of
`docs/auth-test-period.md` had not been done, and the code field is dark until
they are. The link and the code fail independently and the repo can fix
neither. What it can do is name the address, which is what this is.

### B83 — the end of the night never tried to reach the server

```
Screen      none — the queue, at the moment it matters most
Seen        a night counted, settled and closed with no signal sits on one
            phone indefinitely. `closeNight()` writes the frozen settlement,
            queues `session.close` and returns; nothing calls `drain()`. Nor
            does `setFinalCount`, `setStatus` or `setPaid`. The only writes
            that push are ledger entries (`recordEntry`) and roster changes
            (`clubStore.push`) — and counting up, closing and ticking who has
            paid involve neither
Expected    the end of the night pushes like every other write
Found       17 Sept, reading the storage layer against the question "what
            happens if something goes wrong"
Locked by   npm run check — durability.test.ts, "the end of the night, with
            nobody calling drain", which drives the real store through a whole
            night and calls `drain()` nowhere at all. Verified against the
            fault: removing any one of the four pushes turns it red, naming
            which artefact stayed on the phone
Status      fixed in this commit
```

**Nothing was lost and nothing was queued wrong**, which is why this survived a
durability suite written specifically about this queue. Every operation was
recorded, in order, idempotently, exactly as `storageCoverage.test.ts` demands —
the queue simply was never asked to run. B69–B74 asked *does this write reach
the queue*; every test since asked the same thing and then called `drain()`
itself. Nobody asked *and does anything send it*.

The window is the whole of the ending flow. During play every buy-in drains
behind itself, so a night with signal is up to date to its last entry. Counting
records no entries — `night_count` is its own table — so from the first stack
counted, through the close, and on to E7's ticks, nothing pushed. A host on bad
wifi who closed the night and put the phone down had the one artefact of the
evening that cannot be rebuilt, the frozen settlement, on exactly one device.

`push()` is `clubStore`'s, written again where the night store can use it:
fire-and-forget, because awaiting the network inside `closeNight` would put it
on the screen's critical path, which nothing in this app does. It is called from
the four writes that have nothing behind them — `setFinalCount`, `setStatus`,
`closeNight`, `setPaid`.

⚠ **`docs/storage-and-sync.md` claimed three retries that do not exist** — "when
the app comes to the foreground, on a timer while a queue is non-empty, and once
on sign-in". There is no `AppState` listener, no timer and no drain on sign-in
anywhere in the app, and there never was; the same paragraph's promise that
signing in on Tuesday backs up Saturday's night was false for the same reason.
The doc now says what the code does. **All three were built the next day** —
`backupPump.ts` drains when the app comes to the foreground, when somebody signs
in, and on a backoff timer while anything is waiting, with the policy in
`retrySchedule.ts`.

### B85 — a stack counted and then cashed out was counted twice, and the night could not be closed

```
Screen      E2 Count up → E3 Deductions, and the count sheet behind both
Seen        Count up: `✓ Balanced · ₾31,000 in play`, `STILL TO COUNT · 0`,
            six rows, every figure right. *Next* → **Not yet**, whose copy is
            "No rule can take its share until every stack has been counted".
            Back: balanced. Forward: not yet. The night could not be closed at
            all. And re-opening a counted player's sheet showed `₾0` over
            `Gega's night −₾6,000`, one Save away from writing a zero stack
            over the ₾4,700 the list behind it was showing
Expected    the two screens to agree, and the night to settle
Found       20 Sept, off five photographs of a real evening, by the owner
Locked by   npm run check — counted-then-cashed-out.test.ts plays that night
            entry by entry and settles it; seating.test.ts walks six shapes of
            night and asserts, of each, that `balanceCheck().left` is exactly
            `−reconcile().difference`, that the night settles, and that the
            independent verifier finds nothing
Confirmed   20 Sept, on the phone, on build 333cf56 — the owner closed the
            same night. *Next* reached the deductions, and it settled to the
            six figures below to the lari, with no *Did not check out* band.
            The stale ₾4,100 count row was never touched: the fix is on the
            read path, so the record stands as it was typed
Status      fixed in this commit, and seen working on the night it was found on
```

**One stack, counted twice.** Andro's stack was counted at ₾4,100 at 03:16 while
he was still in his seat. At 03:24 he cashed out — for that same ₾4,100 — and
the count stayed behind him in `finalCounts`, which is correct and is the point:
it is what the host typed, and nothing in this app rewrites it.

From there the app held two opinions about that ₾4,100. `balanceCheck` — the
block on Count up — dropped it, and its own comment says exactly why: *"A count
left behind on somebody who has since cashed out would be counted twice — once
in their cash-out and once here."* `reconcile` — the close gate — added it. So
the block said balanced and the gate said the night was ₾4,100 over, `settle()`
threw `ReconciliationError`, and `/deductions` caught the throw and drew the
one screen it has for a night that is not counted yet.

**The copy on that screen is what made it unescapable.** It is accurate about
the state the engine reported and wrong about the world: every stack HAD been
counted, so "go back and count them" sent the host to a screen that said
Balanced, which sent them forward again. `deductions.tsx` already carried a
comment about that loop — *"That loop is how this arrived at the end of a real
evening"* — written for the other way in, a rule the engine refuses. This is the
same loop reached from the count side.

**`endedWith` had it too, and that one pays people.** Cash-outs plus the count,
unconditionally: Andro would have ended the night holding ₾8,200 off a ₾4,100
stack, ₾4,100 up on a night he finished ₾2,100 up. The gate threw first, so
nobody was paid wrong — the bug that blocked the close is the bug that hid the
bug that would have mispaid the room.

**The rule, and it was already written down.** `docs/design-handoff-request.md` 3d,
answered by the owner: *"If a player cashes out and later buys back in, they end
the night holding what they cashed out plus whatever is in front of them at the
end."* One stack, counted once, and the count counts only while they are holding
it. `seatedIn()` in `ledger.ts` is that sentence as code — last buy-in after
last cash-out, by `seq` — and `reconcile`, `endedWith` and the app's
`standingsOf` all read it now. It was three implementations and an argument
before; `balanceCheck` still takes the answer as a parameter, because `/watch`
passes an empty one on purpose.

**Two more things fell out of the walk.** A voided cash-out never happened, so
it must not take the player off the table — the first cut of `seatedIn` read
past the `voided` flag (`resolveLedger` flags those entries rather than dropping
them, so the struck-through row stays drawable) and dropped a seated player's
stack instead. And `cashOut` now forgets the count of the stack that has left:
the engine reads past a stale count, but a player who cashes out and BUYS BACK
IN is seated again, and the count from the sitting before would be taken for the
stack now in front of them. It is a delete and not an upsert of zero, because
zero is a real count — the busted player whose stack is gone.

**The record was not touched.** No entry was rewritten, voided or replaced; the
ledger of that evening is exactly what it was. What changed is how the count map
is READ, plus one row that is no longer left behind on the next night.

### B84 — Settings said "On this phone" whether or not it was anywhere else

```
Screen      Settings · This night
Seen        `Where it lives: On this phone` — a hard-coded string, drawn
            identically on a phone whose every night is on the server and on
            one that has never reached it. Beside it `Waiting to sync` counts
            the queue, which is honest as far as it goes, but it is the whole
            app's queue under a heading that says This night. And when a send
            fails the reason is never shown at all: the count simply stops
            going down
Expected    whether this phone's book is backed up, and when it is not, what
            is waiting and why
Found       17 Sept, with B83 — they are the same fault from two sides
Locked by   npm run check — backupLine.test.ts, which holds the three states
            against `syncStatus()`'s output, including the one nothing drew
            before: a failure with its reason. And npm run check:ui, where
            /settings is in ROUTES
Status      fixed in this commit
```

**The error was the missing half, and it is the half that matters.**
`syncStatus()` has been exported from `sync.ts` since the operation log landed,
returning `{ waiting, lastError }` — the queue depth AND the first error
recorded against the head of it by `markAttempt`. Settings called
`outbox.count()`, which is the first of those and not the second. So a queue
halted behind a row the server refuses looked exactly like a queue that was
merely busy, and the one thing that would explain it was read by nothing but a
test.

`docs/storage-and-sync.md` specified all three states and was never built
against: **"Backed up"** when the queue is empty, **"Saved on this phone · 12
waiting"** when it is not, and the actual error after a failure, "because a host
who is about to wipe their phone deserves to know". That is the wording used —
no copy was invented, per CLAUDE.md.

The fourth state is the one the test exists for: **"not asked yet" must never
read as "Backed up"**. The line it replaces was reassuring without having
checked anything, and a null status that fell through to the empty-queue branch
would be the same bug with a new spelling.

**Open:** the figure is the whole app's queue and the section heading says *This
night*. A per-night count is not something `outbox_op` exposes, and moving the
row is a copy decision — Settings is drawn by no handoff cut, which is why
`docs/screens.md` has no section for it. Also open: a stale `last_error` is
hidden rather than cleared, because `remove()` drops the operation and nothing
clears the column. Both recorded in `docs/storage-and-sync.md`.

### B79 — My stats and Sessions were eight nights nobody had played

```
Screen      G4 My stats, and Sessions behind its `See all`
Seen        a book of nine rows: eight from `sampleHistory.ts` — two clubs,
            "The Poker Club" and "Office game", with plausible durations and
            player counts — plus at most one of the reader's own. The headline
            figure, the win/loss counts, the hours and the graph were all
            computed off that mixture, so every number on the screen was
            partly about games that were never played
Expected    the reader's own nights and nothing else; on a phone that has
            played none, the empty state both screens already draw
Found       15 Sept, reading the two screens against what the phone holds
Locked by   npm run check — book.test.ts, "opens with an empty book, not with
            somebody else's", which lays the seed down the way a first launch
            does and asserts the book is empty; and the three cases under
            "what the book refuses"
Status      fixed in this commit
```

**The fabricated half was honest when it was written and stopped being honest
without anybody touching it.** `myNights()` took the ONE `Night` the store was
holding and returned a list of at most one, which was the whole truth while the
phone could hold one night — the file says so of itself, twice, and
`docs/screens.md` recorded it as open. Then `importNights` landed and the phone
could hold every night the server had. Nothing was rewired, because nothing had
to be: the screens went on asking for the single open night, the eight invented
ones went on filling the space, and the answer went on looking like an answer.

That is the shape worth naming. **It was not a regression and no check could
have caught it**, because both halves were correct in isolation: the seed was
declared temporary and the reader was declared to be one night. The bug was the
sentence that stopped being true in between, and the only thing that finds it is
someone asking what the screen is actually reading.

`readMyNights()` reads the `night` table — every settled night, the host's own
and the pull's alike — and resolves each one through the engine, the way
`refreshOpenGames` already did it. `readBook` takes one list now. `SAMPLE_HISTORY`
is deleted. **And every row opens its own night**, which `docs/screens.md` had
recorded as open too and which cost nothing while eight of the nine rows were
fiction: a list of nine nights that all open the tenth is a list you cannot read.

### B80 — a night pulled off the server had nobody's name on it

```
Screen      G4 My stats, Sessions, and every results screen reached from them
Seen        a member who claims a seat, lands on X2b's promise that their
            nights are already there, and finds rows with no figure beside
            them — `played: false`, result $0, no breakdown — for nights they
            sat at and won money in
Expected    their own result on their own nights, off the frozen settlement
Found       15 Sept, reading `importNights` against `CLAIM_LIVE_NIGHTS`
Locked by   npm run check — book.test.ts, "are in the book, with this reader's
            own figure on them", and its pair, "carry no figure for somebody
            who was not at them"
Status      fixed in this commit
```

Two correct rules, and the gap between them. `me_id` is what makes a night
yours, and `setMeSeat` stamps it through `CLAIM_LIVE_NIGHTS`, which reaches
`status != 'settled'` and deliberately no further: reattributing a night that
has already been paid out on would rewrite who "you" were on an evening that is
finished. **Every night arriving from the server is settled before it lands.**
So the one write that could have stamped an imported night was the one write
that, correctly, would not.

`importNights` never wrote the column at all — there was nothing to write it
from — and the pull never passed one. It had the answer the whole time:
`identity.ts` writes down which player id this phone claimed, at the one moment
it is known for certain, and `pull.ts` now reads it and stamps each night the
reader was actually at. **Actually at**, not merely in the group: the pull hands
the book's whole roster down on every night, so a game played before somebody
joined would otherwise land in their lifetime total at zero — which reads as an
evening they broke even on rather than one they were not invited to.

### B75 — the way out of B64 was a screen that does not exist

```
Screen      none — Expo Go's own Home tab, and every screen on the phone at once
Seen        Expo Go signed in as `decusgames`, the account that owns the
            project, and Home listing the project nowhere: DEVELOPMENT SERVERS
            empty, RECENTLY OPENED holding eight identical "The Poker Club"
            rows, and PROJECTS reading "No projects yet · Try out the
            playground example"
Expected    the project under PROJECTS — which B64's fix, `docs/live-test.md`
            and the workflow summary all name as the route to use, the one
            that needs no link
Found       9 Sept, on a phone, reported by the owner
Locked by   nothing yet — see below
Status      fixed in this branch (the docs; the Home tab belongs to Expo)
```

**B64 took away an instruction that pinned the phone and replaced it with one
that cannot be followed.** Both faults have the same shape from the owner's
side: a green publish, a phone that will not show it, and nothing on screen
saying why.

**The account was the first thing ruled out, and it was never the problem.**
The publish log names the owner — `decusgames`, project
`938b4629-9a41-4ddf-bcd8-86bb4e4696b3`, branch `expo-go`, runtime
`exposdk:57.0.0` — and the dashboard URL agrees; the switcher showing **A-team**
is that same account under a display name. Signing out, switching accounts and
signing back in emptied *Recently opened* and changed nothing else.

**What that section of Home is instead was not established, and this entry does
not claim it.** Its empty state offers a playground, which suggests it is no
longer the account's list of published projects, but nothing in this repository
can see Expo Go's own UI: what is recorded here is what a phone showed on
9 September, signed in as the owning account.

**So the branch page is the route**, newest publish at the top, and B64's pin is
now a standing cost rather than a thing to avoid: every publish has to be opened
as a new link, and every row left in *Recently opened* is a pin to an older one
with nothing on it saying so.

**`Locked by: nothing yet`, for B64's reason exactly** — the checks drive a
browser against a local build and the publish path ends at Expo, so nothing here
can see what a phone opened. The lock that would cover both is one check that
asks the branch what a device would get and asserts the commit. What stood in
for it worked: B63's stamp read `build f57e494` at the foot of Settings, against
`f57e494` in the run's publish table, and the question was closed in seconds
instead of an evening. **Open.**

### B68 — the first row of a list sat on the filter above it

```
Screen      /games (Sessions) and /settled — every screen whose filter shares
            the meta line
Seen        the dropdown's 34-point button and the first row of the list
            underneath it with nothing between them: on Sessions "All groups"
            touching `Tue 4 August`, on the past session "Final, detailed"
            touching the first player
Expected    a gap under the meta line, which both cuts draw — `8 22 14` in
            `design/handoff-session-views/`, `8 22 12` in
            `design/handoff-sessions-stats/`
Found       9 Sept, on a phone, reported by the owner
Locked by   npm run check:ui — ui-audit.mjs, "meta-row-floor"
Status      fixed in this branch
```

**A text meta line does not need a floor and a control does.** `Screen` has
drawn `meta` with `paddingTop` and no bottom since Chrome A was built, and that
is right for a line of 13-point text: the body element under it brings its own
margin and the two add up to the gap the boards draw. The row that carries a
control is a different object — 34 points tall against the text's 16 — and it is
the control's own edge, not the text's baseline, that ends up against the row
below. The screens under it were unchanged; what changed on 9 September is that
something with a height moved onto that line.

So the floor goes on `metaRow` and not on `meta`: no screen without a
`metaTrailing` control moves by a point, and the three that have one — Sessions,
the past session, and `/watch` reading the same night — get the 14 the
session-views cut draws. Fourteen rather than the sessions-stats cut's 12
because the taller row is the one being spaced.

**Nothing could see it**, which is the part worth naming. `ui-audit.mjs` reads
overlaps and truncation, and a gap of zero is neither: the elements were laid
out exactly as written, nothing was covered, and every check passed. The new
`meta-row-floor` pass measures the distance from the bottom of the meta row to
the top of what follows it and fails under 10, which is the first assertion in
the audit about a gap rather than a collision.

### B67 — a tester who was never invited read a Supabase error

```
Screen      /sign-in, the email stage
Seen        "Signups not allowed for otp" under the field, verbatim from the
            auth server
Expected    that the app is in a closed test and the host has to add you —
            which is what actually happened and is nobody's mistake
Found       9 Sept, reading the sign-in screen while fixing B66
Locked by   nothing yet. The screen's error states cannot be reached by either
            screen pass: the web export the checks are built from has no
            Supabase project in it, so /sign-in renders "Not connected" and
            every state behind it is invisible. `isNotInvited` is pure and
            would be trivial to test, but it lives in `supabase.ts`, which
            pulls AsyncStorage and cannot be imported into a node test. Moving
            it beside `signInCode.ts` would fix both and is not this branch
Status      fixed in this branch
```

**The sentence was written and never called.** `isNotInvited` has been in
`supabase.ts` since the closed test was set up, and its own comment says the
message "reads like a broken build rather than a door that is simply shut, so
the sign-in screen says it in its own words". The sign-in screen did not import
it. So the one string in the app written for the most likely thing to go wrong
during a closed test has never been on a screen, and what a tester read instead
was the raw protocol error. `explainServerError` had gone the same way on this
screen — every other caller in the app uses it, and this one showed `e.message`.

Adjacent to B66 and worth naming separately: they are the two halves of the same
morning. One is a link that could not be tapped, the other is the sentence
explaining why no link was ever sent.

### B66 — the sign-in link sent the phone to localhost:3000

```
Screen      /sign-in, and the email Supabase sends from it
Seen        the sign-in email arrives and its link does nothing — reported as
            "the button didn't have a link in it". There is no other way
            through the sheet, so the only account in the product cannot be
            got into at all
Expected    the link opens the app signed in — and failing that, ANY second
            way in, because a link in an email has four separate systems that
            can refuse it and three of them refuse silently
Cause       the href, read out of the delivered mail:
            …/auth/v1/verify?token=…&type=magiclink&redirect_to=http://localhost:3000
            The app asked to come back to exp://…/--/auth-callback. That
            address was not on Authentication → URL Configuration → Redirect
            URLs, so the auth server substituted the project's Site URL —
            silently, 200, no error anywhere — and the link verifies the token
            and then sends the phone to a port on itself
Found       9 Sept, reported off the phone by the owner
Locked by   npm run check — authLink.test.ts holds the redirect's path against
            a screen file and a Stack.Screen registration, and refuses a custom
            scheme written into authLink.ts; signInCode.test.ts holds the code
            path, which exists only to serve the field. Verified against the
            fault: with app/auth-callback.tsx removed again the leg reports
            "auth-callback.tsx is missing — the link lands on Unmatched Route".
            The blank href itself is locked by NOTHING AUTOMATED and cannot be
            — see below
Status      fixed in this branch
```

**An unlisted redirect is not refused, it is REPLACED.** `sendSignInLink` passes
`emailRedirectTo`, and the auth server checks it against the project's Redirect
URLs. If it is not there, nothing fails: the call returns 200, the mail is sent,
and the address is quietly swapped for the project's **Site URL** — which on a
new project is `http://localhost:3000`. The link is perfectly well formed and
perfectly useless, because it hands the phone a port on itself. Nothing in the
response, the mail, or any log says a substitution happened. `redirect_to=` in
the delivered href is the only place the truth appears, and reading it is the
whole diagnosis.

The address that was missing is `exp://<the dev machine's IP>:8081/--/auth-callback`,
which **changes whenever the laptop's IP or the packager's port changes** — so
this is not a thing that is set up once. `/sign-in` prints the current one on
itself for exactly this reason, and step 6 of `docs/auth-test-period.md` says to
paste it into that box. It had not been. *(It printed it only under `__DEV__`
until B86 — so on a published Expo Go build, which is the one that reaches a
phone, the line naming the missing address was not on the screen at all.)*

⚠ **THIS ENTRY FIRST BLAMED THE WRONG THING, and the wrong thing was
plausible.** It said Go's `html/template` had blanked the href — it replaces an
`href` whose scheme it does not trust with the literal `#ZgotmplZ`, which
produces a link that does nothing and matches the report word for word. That
hazard is real, it is documented by Supabase, and `docs/email-templates/README.md`
still holds the rule that avoids it. It was simply not what happened here: the
project had never edited its template, so the href was Supabase's own
`{{ .ConfirmationURL }}` and was https throughout. **A mechanism that explains
the symptom is not evidence that it occurred.** Thirty seconds reading the
actual href would have settled it before any of the guessing, which is why that
is now the first instruction in the README rather than a footnote.

**What the repository did wrong is the second half, and none of it is undone by
the correction above — the cause moved and the faults did not.** The setting is
in a dashboard no check here can see. But the sheet that sent the mail had
**one** way through it, and it was that link. `verifySignInCode` had been
sitting in `supabase.ts` since sign-in was built, complete, tested by nothing,
and **called from nowhere** — the six-digit code was written and never wired to
a field. So a silent substitution three systems away locked the host out with no
fallback, and the fallback was already in the building.

**And the link had nowhere to land even when it arrived.** `authRedirectUrl()`
has been asking Supabase to send the host to `/auth-callback` for as long as
sign-in has existed, and `app/` had no such file. This is the wall immediately
behind the one that was hit: fix the allow-list and the link now reaches the
app, which would have opened onto expo-router's *Unmatched Route* page — a
developer's error screen with none of the app's navigation on it. The session
installs correctly underneath it, because `_layout.tsx` reads the tokens off any
URL the app is opened with, so the host is signed in and reading a page that
says otherwise. Two independent faults, one report, and the second one was never
reached because the first stopped the link before it got there.

⚠ **THE CODE FIELD IS DARK UNTIL THE PROJECT HAS CUSTOM SMTP**, and that is a
dependency worth stating rather than discovering. Supabase will not let a
template be edited without it — the Body is read-only and Save is greyed out —
so a project on the built-in mailer sends the stock magic-link email, which
carries a link and no `{{ .Token }}`. The field is then on screen with no code
in existence to type into it. That is step 4 then step 5 of
`docs/auth-test-period.md`, in that order, and the app cannot detect the
difference: nothing in a client can ask which template a project has.

⚠ **Nothing in this repo can go red for the actual cause, and that is worse than
it sounds.** The allow-list is a dashboard setting; the app cannot read it, and
the auth server reports a substitution as success. Worse, the dev address it has
to hold *expires by itself* — a new IP on the café's wifi, a packager on 8082
because 8081 was busy, and the link silently goes back to pointing at
`localhost:3000` with nothing anywhere saying so. That is not a bug that gets
fixed once; it is a bug that comes back on its own schedule.

So the code is what has to carry it, and does: the six-digit code does not
travel through `redirect_to` at all, so it is the one way in that an allow-list
cannot silently break. `/sign-in` also prints the current `exp://` address on
itself — in every build since B86 — so put it in the box whenever it changes, or
accept that the link half stops working and use the code.

⚠ **The blank `href` cannot be locked by anything in this repo, and this is the
entry that says so rather than leaving the field looking answered.** The mail is
rendered on Supabase's servers from a string in their dashboard;
`docs/email-templates/magic-link.html` is that string kept where somebody reads
it, and `docs/email-templates/README.md` carries the one rule that matters —
the `href` is `{{ .ConfirmationURL }}`, which is https, and the deep link rides
inside it as a parameter where the sanitiser cannot reach it. Pasting it is
step 5 of `docs/auth-test-period.md`. What the checks now guarantee is the part
that is ours: that there is a second way in when the first one fails.

### B65 — Sessions and My stats stopped opening a night

```
Screen      G4 /stats and 1A /games — every row of the past-games list
Seen        tapping a past game does nothing. The row grows a breakdown and
            there is no way through to the night from either screen
Expected    the row opens that night, which is the whole reason Sessions
            exists
Found       8 Sept, reported off the phone the day it shipped
Locked by   ui-journeys.mjs — the `my stats` and `sessions` stops now tap the
            first row of each list and assert the settled night comes up.
            Verified against the fault: with the row's onPress removed again
            the leg reports "tapping a past game left the list on screen —
            the row navigates nowhere"
            ⚠ MOVED 15 Sept, with B79. The tap needs a real settled night on
            screen and the browser build has only the seeded one, which B79
            correctly keeps out of the book — so the journey now asserts the
            lists are empty after a demo night, and book.test.ts § "where a
            row goes" reads both screens' source and fails if a row stops
            opening the night it names. Weaker than a tap; it is what can see
            it. The day the journey plays a night of its own, the tap comes
            back. It catches the new fault too: a row that opens whichever
            night the store happens to hold, which is what every row did until
            B79 and which was harmless only while the rows were fiction
Status      fixed in this branch
```

**A layout was applied to the wrong screen, and it took a working affordance
with it.** The score-breakdown handoff's rolled-up row *"itemises in place —
tapping expands, one row open at a time"*, so the first cut made expansion the
only thing a rolled-up row could do and dropped the `onPress` that had been
there since the screen was built.

**The reading underneath was wrong twice over.** Frame `6c` is captioned *"past
session / my stats"*, which reads like a list of nights and is not one: its meta
line says `8 players`, its rows carry a `name` and a score, and its back button
says **Sessions**. It is one night's PLAYERS — the screen you reach *from* the
Sessions list. The app's `/stats` and `/games` are the list itself, and a list
whose rows open nothing has no purpose.

**What it cost is worth naming, because the layout was not the damage.** The
glyphs on those rows are what was asked for and they stay. What went was the
tap, on the one screen in the app whose entire job is to get you to a night —
and nothing could see it, because no check had ever needed to assert that a list
row goes somewhere.

⚠ **Every row still opens the same night**, because this phone holds one and
there is no sessions table to route to. That is unchanged from before this batch
and is the same open question as the seeded history — see `docs/screens.md`.

### B64 — the link the workflow printed pinned the phone to one update forever

```
Screen      none — the publish path, and every screen on the phone at once
Seen        three publishes on 8 September, each one green, each one carrying a
            different screen, and the phone drawing the same old layout after
            every one of them. Relaunching, force-quitting and reinstalling all
            did nothing
Expected    a phone that opens the app gets the newest publish on `expo-go`
Found       8 Sept, after the third round of "it still looks old"
Locked by   nothing yet — see below
Status      fixed in this branch
```

**`eas update` prints a link that addresses ONE update group**, and the workflow
handed it over as the thing to open — `docs/live-test.md` said so too: *"the
run's summary is the link to the published update — open that on the iPhone"*.
A phone that opens that address reloads that same group on every launch. It is
not a cache and there is nothing to clear: nothing was ever going to fetch
anything.

**What makes it expensive is that it is indistinguishable from a stale cache,**
and the remedy for a stale cache — relaunch, force-quit, relaunch again — is
exactly the thing that cannot work here. Two sessions were spent on that
remedy. The branch page and Expo Go's own project list both follow the branch
and were never mentioned. (The project list turned out not to exist on the
current Expo Go, which is B75 — the branch page is the whole of the answer.)

The workflow summary now leads with the branch and labels the update link for
what it is; `live-test.md` says the same in the place it said the opposite.

**`Locked by: nothing yet`**, and it is worth being straight about why. Nothing
in this repository can see what a phone opened — the checks drive a browser
against a local build, and the publish path ends at Expo. What replaces a check
here is B63's build stamp: the phone names the commit it is running, so the next
time an update appears not to arrive, the question is answered in two seconds
instead of two sessions. A real lock would be an end-to-end check that opens the
branch as a device would and asserts the commit it gets back. **Open.**

### B63 — the phone could not say which build it was running

```
Screen      GR7 /settings, at the foot — and every screen, in effect
Seen        an update published, the workflow green, the commit right, and the
            phone still drawing the previous screen. No way to tell from the
            phone whether it had a stale bundle or a bad publish, and no way to
            tell from the repository either
Expected    one line naming the commit the bundle was made from, so the two
            ends can be compared in two seconds
Found       8 Sept, an afternoon spent on it
Locked by   ui-audit.mjs — `build-stamp-missing` and `build-stamp-unknown` on
            /settings, in both themes, on both widths
Status      fixed in this branch
```

**This is not a bug about a pixel, it is a bug about not being able to ask.**
Expo Go fetches an update on a cold start and applies it on the NEXT one, so a
phone one launch behind is behaving exactly as designed — and looks exactly like
a phone that got a broken publish. Both ends of that conversation were blind:
the phone said nothing about itself, and the repository could only say what it
had sent.

`scripts/build-stamp.mjs` is the fix, and the two things it is NOT are the point
of the file:

* **Not `app.config.js`'s `extra`.** That is the obvious place and it was the
  first attempt. `expo export --platform web` embeds **app.json** — the static
  config — not the result of the dynamic one, so the value reached a phone and
  was `null` in the browser preview and in every UI check. The half nobody can
  look at is exactly the half a person is looking at while they wonder which
  build they are looking at.
* **Not `Updates.updateId`.** In Expo Go the native side belongs to Expo Go, the
  updates package is inert, and the field would answer `null` precisely when a
  host needs it.

`EXPO_PUBLIC_` is what is left, and it is the mechanism the Supabase keys have
ridden since the workflow was written: Metro substitutes it into the bundle at
build time, on every platform, so the line cannot be stale — if it is old, so is
everything around it.

**The check exists because the first attempt failed silently.** A row that
renders nothing and a row that says `unknown` are both worse than no row: they
answer the question wrongly rather than not answering it. Both are findings.

### B62 — a host's fee came off everybody and appeared on nobody's row

```
Screen      /settled, and every screen drawing a settled row
Seen        a night whose group charges a host's fee printed `in 1,500 out
            2,000 piggy 50` under a net that had the fee taken out of it, so
            the line did not come to the figure beside it
Expected    a term per rule that took something, whatever the destination —
            the row's whole claim is that it sums to the score
Found       8 Sept, reading `settled.ts` against the score-breakdown handoff.
            Not on a phone: the seeded club runs a bill and a piggy bank, and
            those are exactly the two destinations the row knew about
Locked by   packages/core/src/settled.test.ts — the Final table is asserted
            term by term with each term's destination named, so a destination
            the row cannot draw is a failing assertion rather than a silent
            omission; and ui-journeys.mjs, "the Final row carries every term
            it replaced the ledger with"
Status      fixed in this branch
```

**The mechanism is a list of two written down as if it were a rule.**
`settledRows` read a player's deductions by name — `at(result, id, 'bill')` and
`at(result, id, 'kitty')` — and `RuleDestination` has four members. `host_fee`
is offered in the app: `/club-rules` draws it as one of three choices and
`/new-night` seeds it as *Host fee · a flat amount for the house*. So a group
that used it got a row that was quietly short by the fee, on the one screen
whose entire argument is that its arithmetic is checkable without a tap.

**What made it invisible is what makes this kind of bug worth a number.**
Nothing was wrong with the net — that comes off `nightScore`, which reads every
deduction — and nothing was wrong with the deductions block, which lists every
rule that took something. Only the line joining them was short, and it was short
in a way that looks like the night simply had no such charge. The test suite
settles a night with a bill and a piggy bank, because that is the canonical
night; `ui-journeys` plays the same one. Neither could see it and neither was
wrong to miss it.

The fix is not "add `host_fee` to the list". It is that there is no list any
more: a term carries its destination, `playerDeductions` decides which rules
touched a person, and a fifth destination is a glyph to choose rather than a
line of code to remember.

### B57 — "Remove from the group" does not remove anybody's access

```
Screen      GR5 /member — the destructive action, and the note under it
Seen        a player the host removed goes on reading the book from their own
            phone: the live table while a night runs, every night, every
            settlement, indefinitely
Expected    removing somebody ends their read access, and the sheet says so
Found        7 Sept, answering the third invite cut's question about what a
            claimed player's app can be told
Locked by   nothing yet — a db:verify case asserting is_book_member is false
            for a removed player is the shape of it
Status      open
```

`removeMember` (`clubStore.ts:751`) sets `removed = 1` in this phone's SQLite.
**Nothing syncs that column**: it is absent from `syncRows.ts`, absent from
`sync.ts`, and absent from the server — `player` in `0001_init.sql` has
`id, book_id, display_name, claimed_by_user_id, created_at` and nothing else. No
path anywhere deletes a player row.

So `claimed_by_user_id` survives a removal untouched, `is_book_member` goes on
returning true, and every member-read policy `0007` installed goes on passing.
The host has hidden a name from their own roster and revoked nothing.

The note under the button reads *"Removing somebody keeps every night they
played"*, which is true, and is the sentence that conceals it — it answers the
question a host is asking (does the ledger survive?) so completely that the
other one never gets asked.

**Reset already does the right thing** and is the model to copy:
`revoke_player_invite` clears `claimed_by_user_id` and leaves the ledger alone.
Removal wants the same write plus whatever marks the row hidden, and the sheet
wants a second sentence saying access ends.

Two things follow, both on the invite flow. `handoff-invites-3` draws a screen
for the claimed player whose book will not open, widened to survive three
causes — reset, removed, book deleted. **Only reset can happen today**: removal
revokes nothing, and there is no delete-club or leave-club path in the app at
all. And the three-way answer that screen wants — one `security definer`
function keyed on the remembered player id, returning reset / removed / gone —
cannot tell the truth about the middle one until this is fixed.

*B52–B56 were found on 7 September auditing the app against `docs/verification.md`,
after the owner asked how far the calculations can be trusted if the pen and paper
beside them goes away. They are one finding in four parts: the arithmetic is the
most defended code in the repository and nothing that was built to CHECK it, KEEP
it or BACK IT UP was ever connected to a screen.*

### B56 — the demo night would have halted the queue in front of every real one

```
Screen      not a screen — `seedNight`, `forgetNight`, and the outbox
Seen        the app seeds itself with a sample night, and on a fresh install
            that night is the ACTIVE one: `openNight()` loads it and every
            screen is pointed at it. It is also the one night that never
            queued a `session.open` — `seedNight` writes local rows and calls
            nothing. So buying in on the demo night queued an entry, and after
            B55 counting a demo stack queued a count, for a session the server
            has never heard of. That is a foreign-key refusal, and the queue
            halts at its first refusal by design, so it would have stopped
            there — in front of every real night behind it, for ever, on a
            queue whose whole contract is that retrying is safe.
            `forgetNight` made it worse rather than better: replacing a stale
            seed deletes the night's rows and left its operations queued
Expected    a night the server cannot accept is never queued at all. It works
            completely on the phone; it simply never leaves
Found       7 Sept, asked whether every game's scores now go to the server —
            tracing what the answer actually is
Locked by   npm run check — `apps/mobile/src/lib/queueable.test.ts`, "is minted
            with an id that can never be queued", and `outbox.test.ts`,
            "forgetting a session" (four cases, including that it leaves every
            other night where it was in the line)
Status      fixed in this commit
```

**The fix is an id, not a new mechanism.** `sync.ts` already refused to queue
anything for a session whose id is not a uuid, and its comment describes exactly
the night we needed to keep out — *"a sample night from an old build, which
would sit at the head of the line failing forever and block every real night
behind it"*. The sample night simply was not one of them, because `seedNight`
minted it with `randomUUID()` like everything else. It now gets
`sample:<uuid>`, which the anchored gate refuses, so the existing guard does the
work at all seven queue points and at the drain.

`SEED_VERSION` goes to 5 so phones holding the old uuid-id sample night replace
it on the next launch, and `forgetNight` now purges the outbox for the night it
is dropping — which is right for any night, not just this one.

**It is the counterpart to B55 and it arrived with it.** Sending the count and
the settlement is what makes the record survive the phone; making sure the demo
night is not in the queue ahead of them is what makes the sending work at all.

### B52 — a frozen settlement lost the figure the step had moved

```
Screen      not a screen — `night_settlement`, and every screen that would
            read it back
Seen        a settled night arriving from the server was frozen with
            `JSON.stringify(result)`. `rounding.positions` is a Map, a Map
            stringifies to `{}`, and nothing anywhere raised a word. Every
            position's `by` term — what the step moved somebody by, which E4's
            rounding row and E6's receipt are both drawn from — was silently
            gone from the stored payload
Expected    a settlement written down and read back is the settlement,
            to the dollar, at every step the interface offers
Found       7 Sept, wiring the frozen record into `readNight` — the row had
            been written since the import path existed and never once read,
            so the loss was invisible
Locked by   npm run check — `packages/core/src/frozen.test.ts`, "keeps the term
            the step moved, which a bare stringify loses", which asserts the
            naive stringify has an empty `positions` and the round trip does
            not. Every mode is round-tripped; tens and coarser are the cases
            that can fail, because at whole dollars the Map is all zeroes and
            a broken freeze looks perfect
Status      fixed in this commit — `freeze` / `thaw` in `packages/core`, a
            named pair with a round-trip test, exactly as `snapshotOf` and
            `inputFromSnapshot` already are
```

**It is the reason a settlement gets a serialiser rather than two calls to the
JSON built-ins at a call site.** The failure is total and silent: no exception,
no type error, no missing field — an object where a Map used to be, with every
key gone. `thaw` therefore refuses a payload it cannot fully read and returns
null, and null falls through to a live re-derivation, which is what the whole
app did before. A night is never left drawing half a settlement.

### B53 — a settled night was re-derived by whatever engine happened to be installed

```
Screen      E6 /settled, E7 /payments, /nudge, /player, /stats — every screen
            that draws a night that is over
Seen        ten screens called `settle(settlementInput(night))` directly, so a
            settled night was recomputed from its rows every time it was drawn.
            That is correct exactly as long as `settle()` never changes, and it
            changed on 3 September: commit `9321fbd`, the fix for B36, moved
            the rounding step from snapping stacks to landing positions. A
            night settled at tens before that date and reopened after it would
            draw figures nobody at the table had ever agreed to — and
            `ALGORITHM_VERSION` is still `settlement-v1`, so nothing would have
            said so
Expected    the group's settings and rules are the DEFAULTS a new game opens
            with. They are not a revision of a game already played, and neither
            is a new version of the engine. What the room agreed and paid is
            what the app says for ever
Found       7 Sept, auditing the three layers in `docs/verification.md`
Locked by   npm run check — `apps/mobile/src/lib/closing.test.ts`, "re-derives
            to the same figures from its own snapshot, not from today's
            settings", and "carries the night's own rules, so a rule changed
            later cannot restate it". `frozen.test.ts` locks the round trip
            underneath them
Status      fixed in this commit — the result is frozen at close and read back
            through `settlementOf()`, the one accessor every screen now goes
            through
```

**Half of this rule was already kept, which is why it took so long to see.**
`Night.rules` and `Night.roundingMode` have been snapshotted onto the night
since it opens — B5 was the second half of that — so changing the club's
percentage in November has never moved September's night. What was missing was
the other axis: the night was still handed to today's ENGINE. Freezing closes
it, and the fallback for a night with no frozen record is the old live
re-derivation, so nothing gets worse for a night closed before this commit.

### B54 — the check that was built to catch the unimagined bug ran on no night, ever

```
Screen      not a screen — the close, and `docs/verification.md`
Seen        the document describes three layers and calls the middle one "the
            only layer that can catch a case we never conceived of":
            `verifyNight()`, on the phone, at close. It is 42 identities
            re-derived from the raw ledger, with 34 mutation tests proving each
            is caught, and `apps/mobile` called it from nowhere. `ClosePayload`
            had a `verification` field, `0008_verification.sql` had the column
            and its index, and the value was never once computed
Expected    every real night checks its own arithmetic as it closes, and the
            verdict is stored whether it passes or fails
Found       7 Sept, grepping for `verifyNight` outside its own tests
Locked by   npm run check — `closing.test.ts`, "runs verifyNight and keeps the
            verdict", which also asserts the verdict is not a token pass
            (`checked` over 20), and "puts the verdict inside the payload, not
            beside it"
Status      fixed in this commit — `closeOf()` in `apps/mobile/src/lib/closing.ts`
```

**A failing verdict does not stop the close, and that is the harder call.** A
night whose arithmetic does not hold is precisely the night that must be written
down and sent, or the failure exists only as something odd somebody saw at 1am.
The verdict travels inside the settlement payload rather than beside it, so a
night that failed its own check cannot reach the server looking clean.

**The host IS told, and the sentence was already written.**
`docs/verification.md` — *What happens when a night fails* — specifies both the
behaviour and the copy: the close is not blocked, and the settled screen says so
in red above everything else. `/settled` now draws that block off
`night.verification`, with the finding codes under it because a code is what a
bug report is filed on. Nothing was invented; the string is the one the document
already held.

### B55 — the count and the settlement lived on one phone and nowhere else

```
Screen      not a screen — `sync.ts`, and `npm run audit`
Seen        `queueCount` and `queueClose` were written when the server half
            landed and called from nowhere. Ledger entries synced; the final
            counts were written to local SQLite only, and the settlement was
            never sent at all. So the two things a host cannot reconstruct from
            anything else — what each stack was counted at, and what the room
            was told to pay — existed on exactly one device. `npm run audit`
            re-derives every stored night on a machine that was nowhere near
            the table; with nothing stored it audited nothing and reported no
            failures over no nights, which reads like a clean bill of health
Expected    a count is queued the moment it is typed, and the whole record —
            snapshot, rules, transfers, verdict — goes up at close
Found       7 Sept, tracing every caller of `sync.ts`
Locked by   npm run check — `closing.test.ts`, "fills every column
            settlementRow writes", which is held against the real Postgres by
            `supabase/test/03_sync_contract.sql` under npm run db:verify
Status      fixed in this commit
```

**This is the one the paper was actually insuring against.** The arithmetic was
never the exposure — it is 1,500 generated nights a run, with two hard refusals
that would rather crash than hand out a wrong transfer list. Losing the phone
was, and the count is the figure nothing else can rebuild.

### B48 — X2b never says who invited you, because nothing binds the host to their own seat

```
Screen      X2b /claim, and the night header on every settled night
Seen        "{host} added you as {name}" and "Not {name}? Ask {host}…" are both
            absent from every real claim, leaving a card with no attribution
Expected    the host's display name, which the preview is specified to return
Found        7 Sept, tracing preview_player_invite against the app's writes
Locked by   db:verify — `17_names.sql`: preview_player_invite names the admin
            once their seat is bound, and names a seatless admin by account
Status      fixed in 0029 (9 Nov): `bind_my_seat`, called by the sync for the
            admin row (`sync.ts`, `bindAdminSeat`); an admin with no seat is
            named by their account name (`profile`). A group already on the
            server is bound the next time the admin's phone syncs it
            — and the live project's one group was bound by hand on 9 Nov,
            owner's word: "Andro" is the owner's seat, and the account's name
            is Andro
```

`preview_player_invite` finds the host's name with
`where h.claimed_by_user_id = b.host_user_id` (`0011_preview_host.sql:44`).
**Nothing in the app ever sets `claimed_by_user_id` on the host's own row.** It
is written in exactly two places — `redeem_player_invite`, which sets it for a
claimant, and `revoke_player_invite`, which clears it — and `syncRows.ts:133`
goes out of its way to leave the column alone on a roster upsert. So the
subquery returns null for every book, and `invites.ts` faithfully passes the
null through to a screen that hides both lines when it sees one.

**It is not only the claim screen.** `0010_night_header.sql:49` and
`0013_night_rounding.sql:72` resolve the host the same way, for "kept by
{host}". Their comment says a host who never plays has no player row and the
screens fall back rather than inventing a name — which is right, and is not what
is happening: the host does play, and the fallback fires anyway.

The fix belongs where the book is created (`sync.ts:310`) or in a server-side
helper beside it: bind the admin's player row to `book.host_user_id`.

### B51 — the two invite screens are audited in their not-connected fallback

```
Screen      /invite and /claim, in npm run check:ui
Seen        every run measures C3e Blocked and "Not connected"; screens.md
            ticks Rules and Sheet for /invite and Rules for /claim on that basis
Expected    the audit reaches C3a, C3c, C3d, X2b, X2c and X2d
Found        7 Sept, tracing the web export's env
Locked by   this is the lock — ui-audit.mjs's PARAMS map
Status      open
```

`apps/mobile/.env` does not exist, so the web export the audit drives has
`isSupabaseConfigured === false` (`supabase.ts:17`). Both screens test it first
and return their offline frame. `/invite` opened bare has no `player` param
either, so it would render its fallback regardless.

This is B14 again, and the file says so: *"a route may name a query string, and
it is opened with it"* — the `PARAMS` map at `ui-audit.mjs:121` exists for
exactly this case. Six drawn states across two screens have never been measured
at any width, in either theme, on any run, and the ledger's ticks say otherwise.

Fix this before drawing anything new for the invite flow, or every state the
`handoff-invites` cut adds arrives unwatched.

---

## Fixed

### B82 — Sessions lost the end of its meta line at the reader's larger text

```
Screen      /games (Sessions), the line under the title
Seen        "9 nights · newest first" cut short at 120% text — 147 points of
            line in 145 points of room, beside the "All groups" control
Expected    the line stated in full at every text size the phone draws
Found       15 Sept, by the meta-line-truncated pass written for B81, on its
            first run. Not reported by anyone: it needs a nine-night book AND
            the larger text setting, which is the journeys pass and nothing
            else
Locked by   npm run check:ui — ui-journeys.mjs, "meta-line-truncated"
Status      fixed in this branch
```

*Written as B80 and renumbered in the merge alongside B81 — see the note there.*

**Found by the check rather than on a phone, which is the whole point of
writing one.** B81 was photographed; this was two points over on a screen
nobody had looked at at 120%, and it would have gone on being two points over
until a tenth night made it four.

The meta row is the only place in the app where a line of text and a control
compete for one width. The indent takes 68 from the left so the line sits under
the title rather than under the back button; the control takes what its longest
item needs from the right; the text gets the remainder and shrinks into it. At
120% the remainder is 145 and the line wants 147.

**The gap between them is the one dimension there that no board draws** — the
boards put the text at the left and the control at the right and say nothing
about the middle — so that is what was spent: 12 to 8, four points, invisible
at 100% and the two points back at 120% with two to spare. The title row keeps
its 12, where nothing competes for width.

Worth being plain about what this does not fix: the count grows with the book,
so this is room bought rather than a width made fixed. That is the difference
between this line and B81's, which was rebuilt out of terms that cannot grow —
and it is the reason this one is watched by a check now.

### B81 — the past session's meta line still truncated, one term later

```
Screen      /settled, the line under the date
Seen        "Settled · 9h 57m · 8..." on a 393 phone — the player count cut
            mid-word by the "Final, detailed" control sharing the line
Expected    a line that fits beside the control at any night's figures
Found       15 Sept, on a phone, reported by the owner
Locked by   npm run check — elapsed.test.ts, "the night's span"; and
            npm run check:ui — ui-audit.mjs, "meta-line-truncated", a pass
            written with this bug
Status      fixed in this branch
```

*Written as B79 and renumbered in the merge — the sixth time this file has
recorded that, and the second today. B78 was the highest on `main` when this
branch forked; a session on the book merged its own B79 and B80 while this one
was being checked, so those keep the numbers and these two moved up. The rule at
the top of this file, applied.*

**This is the second cut of the same line, and the first one did not go far
enough.** On 9 September the two wall-clock times came off it precisely so it
would fit next to the view control: `20:05 → 06:38 · 10h 46m · 7 players ·
settled` became `Settled · 3h 40m · 8 players`. Three terms instead of five —
and at a ten-hour night with eight players it still runs past the control and
loses the last one. Shortening a line that shares a row with a 34-point control
is not a matter of taking a term off; the line has about 200 points, and any
count of terms that grows with the night's own figures will eventually spend
them.

So the owner's call is the one that ends it rather than postpones it: **the
line is the two times and nothing else** — `20:05 → 06:38`. It is thirteen
characters at every night this app can record, because a wall clock has a
fixed width; there is no figure in it that gets longer at a longer night, a
bigger table or a larger currency. That is the property the previous two
versions did not have.

**What went, and where it is.** The elapsed figure and the player count are
both derivable from what is already on the screen: the times give the span,
and the list under them is the players, row by row. The status word was
unreachable — a night with no result never gets this far, it gets the *Not
settled* screen with its own lede, so `Not closed yet` could not be drawn on
this line. `/log` still has every stamp entry by entry.

**The times come off `clockLabel` now**, the app's one wall-clock formatter,
rather than the local `elapsed` helper this screen carried — which is deleted
with them. `nightSpan` in `elapsed.ts` is the whole of the new line and is a
pure function of two timestamps, so its shape is pinned in `npm run check`,
which runs constantly.

**AND THE AUDIT HAD TO BE TAUGHT TO SEE IT, which is the part worth keeping.**
The obvious assumption was that `figure-clipped` already covered this — the
line was visibly cut off in the photograph, and that pass is the one about
things being cut off. It does not: its own comment says *"a truncated word is
a nuisance; a truncated NUMBER is a lie... names may ellipsise"*, and it
anchors on a regex that matches an amount and nothing else. `Settled · 9h 57m
· 8 players` is a sentence, so every route passed while the line was wrong on
the phone, exactly as it had after the first cut in September.

`meta-line-truncated` carves the meta line out of that rule. A name giving way
is a name; this element is the app's own header line, and every term on it is
there because nothing else on the screen says that fact — so if it cannot be
stated in full, the line is too long for the row rather than too unimportant
to read. It is one element and one assertion, and it would have gone red on
9 September.

### B78 — the money fields on Game details cut off a four-digit figure

*Written as B77 and renumbered in the merge, which is the fifth time this file
has recorded that. B76 was the highest on `main` when this branch started; a
session working on My stats merged its own B77 first, so that one keeps the
number and this moved up — the rule at the top of this file, applied. Worth
noting a second claim that is NOT resolved: `docs/money-rules-mid-game-review.md`
proposes B76, B77 and B78 for work it has not built, and all three are taken
now. That doc needs renumbering when somebody builds it; nothing there is on
`main`, so nothing there holds a number.*

```
Screen      O1d Game details — Stakes, Straddle amount and Standard buy-in.
            Then, once there was a check, /seat and /rule as well
Seen        a box 29 points wide holding "500", and a group playing for
            thousands typing 1000 into it; at the reader's larger text
            settings the last digit of a figure already in the box goes
Expected    four digits in every one of them, at any text size the phone
            will draw them at
Found       15 Sept, asked for directly — "make sure the value fields can fit
            in and be visible the 3-4 digit figures"
Locked by   npm run check:ui — ui-audit.mjs, "amount-field-too-narrow" and
            "amount-field-uncapped", a pass written with this bug because
            nothing that existed could see it
Status      fixed in this commit
```

A `TextInput` does not grow to its content, so `fieldWidth()` computed one:
characters × a per-character advance in points. Both halves of that were wrong
at once, and either one alone would have been enough.

**The advance is points off a board and the digits are not.** Every `Text` and
`TextInput` in react-native scales with the reader's system text setting, which
is the fault `tokens.ts` names as B18 and answers with `cappedFigure` — and no
field in this card carried it. So the box stayed at 39 points while the figure
in it grew, and `1000` read as `100`. On a screen whose only job is to say what
the table is playing for, that is not a truncation, it is a different game.

**And the box was sized to the digits already in it**, which is a box three
characters wide when it holds `500`. The fourth digit of a buy-in typed into it
has nowhere to go until the re-render catches up, and on a field that is
`textAlign: 'right'` what it does in the meantime is push the leading digit out
of view. The floor is four characters now — a floor, not a cap, so five digits
still widen it.

**What could see it: nothing, and that is the part worth keeping.** B12 is this
same fault on Settle up, found on a phone on 21 August, and `ui-journeys.mjs`
was pointed at figures being cut off because of it. That pass — and the audit's
`figure-clipped`, which is the same idea — walks elements and reads their own
TEXT NODES. An `<input>` has none; its figure is a `value`. So every box in this
app that a person types money into fell out of both loops at the first line, and
thirty-seven screens were reported clean over three weeks by two checks that had
never measured one of them.

`AMOUNTS` in `ui-audit.mjs` is the pass that now does, and it is run twice per
route — once on the face the URL opens at, and again after the `BEHIND` tap,
because O1d is behind O1's *Change* pill and a pass that only measures what a
URL lands on measures a card with no money fields on it at all. It asks for four
digits at the field's own declared cap, so it fails on a field that is too
narrow AND on one that never declared a cap, which is the state this bug was.

**It found two more screens on its first full run, which is the point.** The
report was about Game details. `/seat`'s buy-in field is a fixed 72-point box
with `maxLength={9}` and a comment reasoning that nine digits fit — true at
100% and at no setting above it. The three figures on `/rule` sit in boxes that
are a share of a row the board fixed, so they do not grow with the text either.
None of it was reported by anybody and none of it could have been: they are all
`<input>`s, and until this pass existed no check in the repo had ever measured
one. All four screens carry `cappedFigure` now.

### B77 — an open group menu could only be closed by the control that opened it

```
Screen      My stats, and Sessions and the past session with it — every screen
            that draws `Dropdown`
Seen        `All groups` tapped open, then a tap anywhere else on the screen:
            nothing happens. The menu stays up, the screen behind it stays at
            32%, and the only way out is to find the control again. And on My
            stats the menu was UNDER the card it hangs over: at 360 points
            wide not one of its three rows answered a tap in its own middle —
            the scroller behind it did
Expected    a tap outside the menu closes it, which is what a menu does on
            every phone anybody owns — and the menu itself takes the taps that
            land on it
Found       15 Sept, reported by the owner using My stats
Locked by   npm run check:ui — ui-journeys.mjs, "and a tap outside closes it",
            which opens the group menu on My stats and taps the foot of the
            screen
            ⚠ MOVED TO THE SETTLED NIGHT in the B79 merge, hours later. It
            opened `stats-scope`, which was a menu only because the invented
            history put two clubs in the book; B79 deletes that, so a phone
            that has played nothing has one option and `Dropdown` draws the
            control as a label by design — the check would have reported
            "tapping the control drew no menu" for a screen with nothing
            wrong with it. It runs against `session-view-control` now: three
            options that are always there, a ranked list under the menu for
            the navigation half of the assertion, and the same backdrop,
            because the fix is `Dropdown`'s and every caller shares it.
            Nothing was given up — see below
Status      fixed in this commit
```

**Where the check went, and why that is not a fix being discarded.** This and
B79 were written the same evening by two sessions that never opened the same
file — and the two checks still collided, in behaviour rather than in text,
which is the case `CLAUDE.md` describes and the reason it says a shared
component is a shared file. B77's check depended on `SAMPLE_HISTORY` without
naming it: two invented clubs in the book are what made a one-option control
into a two-option menu. B79 deletes the invented clubs. Neither side is wrong
and a conflict resolution would have been a coin toss, so the check moved to a
control that has three options on any phone. What B77 protects is `Dropdown`'s
own backdrop, which is one answer for every caller — so the protection is
unchanged and it is now asserted somewhere it cannot be taken away by what is
or is not in somebody's history.

The dimming was right and the deafness was the bug. While the menu is up, the
body of the screen drops to 32% and stops answering taps — a row under an open
menu must not open a player — and on My stats and Sessions "stops answering" was
`pointerEvents="none"` and nothing else. So the tap landed on a surface with no
handler behind it and the gesture did nothing at all.

**Fixed in `Dropdown` rather than in the screens**, because it had three answers
to one question: `/settled` laid a `Pressable` over its own list, which covers
the list and not the title row above it, and the other two had none. A backdrop
the control draws itself is one answer, and it reaches the whole screen — it
hangs off the anchor and is stretched a phone's width and height past every edge
of it, so it covers the screen without the component having to know where on the
screen it was put.

It sits under the menu and over everything else, the control included: a tap on
the button while it is open lands on the backdrop and closes the menu, which is
what the button would have done anyway.

**And the second fault is why the first one took a while.** A backdrop that
covers the screen is no use if the screen is painted on top of it, and on My
stats it was: the scroller is a LATER SIBLING of the title row the control sits
in, so it took every tap meant for anything the title row hangs below itself —
the backdrop, and the menu. `elementFromPoint` in the middle of each of the
three menu rows returns the scroller, every time. The meta line on Sessions has
carried `zIndex: 20` for exactly this since the day it was drawn, with a comment
saying why; the title row never had it, because until My stats nothing in it
hung anything downwards. It has it now, in `Screen.tsx`, and the comment there says
what it does and does not change.

**The sweep, 16 September — every control that draws this menu, checked on a
phone-sized screen rather than argued from the component.** The fix is
`Dropdown`'s and every caller shares it, but the half that decides whether the
backdrop is reachable belongs to the SCREEN, so "it is the same component" is
not an answer about a screen nobody drove. Four callers, and a real night
played and settled through the UI first, because the group control draws as
plain text until the book has something in it:

| Where | Slot | Menu rows reachable | Tap at the foot landed on | Closed |
|---|---|---|---|---|
| Sessions, group | `metaTrailing` | 2 of 2 | the backdrop | yes, and did not open a night |
| My stats, group | `trailing` | 2 of 2 | the backdrop | yes, and did not open a night |
| The past session, view | `metaTrailing` | 3 of 3 | the backdrop | yes, and did not open a player |
| `/watch`, view | `metaTrailing` | — | — | **not driven** |

`/watch` is the one that could not be exercised: its control exists only once a
watched night has ended, the night comes off the server, and the browser build
has no server — the route draws *"This link isn't live"* and nothing else. It
is the same component in the same slot as the past session, and that is an
argument rather than a measurement. Said here rather than left to be assumed.

**And the past session's own closer is gone with this.** It laid a `Pressable`
over its own list, which covered the list and not the chrome above it; it also
could not have fired where it was, because the wrapper around it is
`pointerEvents="box-only"` and a child of a deaf box is deaf too — the computed
`pointer-events` on it read `none` in the built app. Dead code with a comment
claiming it was what closed the menu, which is worse than no comment.

**What holds it now.** `ui-journeys.mjs` drives the gesture on the past session,
which is the one menu it can reach. `Dropdown.dismiss.test.ts` holds the two
properties that make it work everywhere else, in `npm run check`: that the
control draws a backdrop tied to `open` which closes it and reaches past every
edge of its anchor, that both chrome slots are painted above the body, and that
no screen puts one of these menus anywhere else. Each of the four assertions was
checked by removing the property it names and watching it go red.

### B76 — O1's two longest rows both ended in an ellipsis

```
Screen      O1 New session — the rows Money rules and Rounding
Seen        "Kitchen & drinks · Group piggy b…" under Money rules, and
            "what a rule takes is worked out t…" under Rounding
Expected    the rules that are on tonight, and what the rounding does, in full
Found       10 Sept, in the game-settings design cut, which names both as
            faults the redraw fixes
Locked by   npm run check:ui — ui-audit.mjs, "behind-row-missing" holds the
            rows themselves; ui-check.mjs measures the two lines that carry
            them
Status      fixed in this commit
```

Both rows were a label, a sub-line and a value on one row: `numberOfLines={1}`
on the sub-line and a value hard right that took whatever it needed first. On a
393-wide sheet the sub-line got about 170 points, which is one rule's name and
half of the next. Nothing was wrong with either string — the row simply had
three things in it and room for two.

**The redraw is the fix, not a width change.** `design/handoff-game-settings/`
collapses all five settings rows into a two-line summary, and the second of
those lines is the deductions sentence with the whole sheet's width and no
value beside it: it wraps rather than truncating. The rounding explanation went
with it — the row on Game details states the step as a chip and puts *applied to
what a rule takes* under the label, where there is nothing to the right of it.

Worth saying which check would have caught this and did not: none of them. The
audit asks whether a row is THERE, `ui-check` measures type and colour against
the board, and `ui-journeys` looks for figures that are cut off. A truncated
line of prose is none of those, and it sat on the first screen of the app for
three weeks. `BEHIND` in `ui-audit.mjs` is the part of this commit that goes red
if the rows themselves ever go missing; the truncation itself is still only
visible to a person, and that is worth knowing rather than papering over.

### B74 — a host with two groups jammed their own queue, for ever

```
Screen      none — the queue, which has no screen
Seen        Settings says "Saved on this phone · 41 waiting" and the number
            only ever goes up. Every night after the second group was made is
            on one phone and nowhere else.
Expected    each group is its own book, and one group's rows never reach
            another's
Found       9 Sep, reading sync.ts against docs/storage-and-sync.md
Locked by   npm run check — syncRows.test.ts and storageCoverage.test.ts;
            npm run db:verify — 03_sync_contract.sql
Status      fixed in 58d81af
```

**Seen**, precisely. `ensureBook()` asked for `select id from book limit 1` —
the FIRST book on the account, whatever group the payload named. So a host with
two groups wrote both into one book. `player` is unique on
`(book_id, lower(display_name))`, so the second group's Petr was refused by the
database; the queue halts at its first failure, on purpose, because the log has
to arrive in order; and that refusal then sat at the head of the line for ever
with every real night behind it.

Two things were wrong and both are fixed. The book is now resolved BY THE
GROUP'S NAME, so two groups are two books. And the lookup is scoped to books
this account HOSTS — since `0007_player_identity.sql` an account can also read
books it is only a member of, so the unfiltered select could return somebody
else's book, after which every write would be refused by the host policy at the
head of the queue, permanently, for the same reason.

A rename would have re-created that fault a third way — a club renamed is a
group the drain has never heard of — so `book.upsert` carries the previous name
and the drain asks for either.

### B69 — every money rule a host edited stopped at the phone

```
Screen      E3 deductions, GR6 money rules, and the three rule sheets
Seen        the bill changed from $170 to $200 on the phone; the server, and
            therefore every other phone and the audit, still said $170
Expected    an edited rule reaches the book
Found       9 Sep, auditing the write points against docs/storage-and-sync.md
Locked by   npm run check — storageCoverage.test.ts names the op each mutation
            queues; npm run db:verify — 03_sync_contract.sql
Status      fixed in 58d81af
```

`writeRules()` is where every rule edit ends — a rule saved, deleted, switched
off, a share typed by hand — and it wrote `night.rules_json` and queued nothing.
`queueRule` had existed since the server half landed and exactly one thing ever
called it: a night OPENING. So the rules on the server were whatever the night
was born with, for ever.

The comment on `ruleRow` in `syncRows.ts` had said why that is wrong the whole
time — *"a rule is the one thing here a host edits, and an edit that never
reached the server would leave the group's rules describing last month"* —
sitting above a builder that nothing reached with an edit.

`writeRules` now sends the DIFFERENCE: a rule that did not change queues
nothing, and a rule that is gone queues a delete under the id its own upsert was
using, so a rule added and dropped in one evening never reaches the server at
all. `setClubRules` does the same for the group's standing copy, which had never
sent anything either.

### B70 — the server thought every night was still live

```
Screen      X1 watch, and any second device
Seen        a night counted, settled at the table and paid, reading `live` on
            the server until the close op drained — and reading `live` for ever
            if it never did
Expected    the status the phone is showing
Found       9 Sep, auditing the write points
Locked by   npm run check — storageCoverage.test.ts; npm run db:verify —
            03_sync_contract.sql, which also asserts the constraint below
Status      fixed in 58d81af
```

`setStatus()` wrote one local column and queued nothing, so `counting` — the
moment the cards stop — never left the phone.

**The reason this is not simply "send the row" is a constraint.** The server
checks `(status = 'settled') = (ended_at is not null)`, so a patch carrying the
moment the cards stopped onto a night that is still counting is a refused row,
and a refused row at the head of the queue is B74 again. `sessionPatch`
therefore has no `ended_at` at all: the ending goes up with the close, where the
status moves with it, and `03_sync_contract.sql` asserts that the other order is
rejected.

### B71 — a group's own settings existed on one phone only

```
Screen      GR7 settings, and every screen that draws a figure
Seen        reinstall, sign in, fetch your nights: every night comes back, and
            the group's currency, buy-in, blinds and rounding come back at the
            app's defaults
Expected    the group as it was set up
Found       9 Sep, auditing the write points
Locked by   npm run check — storageCoverage.test.ts, pull.test.ts;
            npm run db:verify — 03_sync_contract.sql, 05_member_read.sql
Status      fixed in 58d81af
```

`renameClub`, `setClubCurrency`, `setClubBuyIn`, `setClubRounding` and
`setClubStakes` all wrote SQLite and queued nothing. `book` had a name, a
currency GLYPH and a rounding mode; the phone stores an ISO code, a buy-in and
the blinds, and two of those three had no column anywhere to land in.

This is the worst kind of missing data, because it comes back looking right: a
book restored at `USD 500` reads as a group that plays for dollars rather than
as a group whose settings were lost.

`0014` adds `currency_code`, `default_buyin` and `stakes` to `book`;
`book.upsert` sends them, and the pull reads them back — but only into a club it
has to MAKE. A club this phone already has keeps its own answers, because
settings travel up exactly as names do, and a pull that wrote them back would
make the two ends argue with the winner decided by whichever ran last.

### B72 — a night pulled back was always called "Tonight"

```
Screen      Home, with two tables running
Seen        two cards, both saying Tonight, on any phone that read the book
            rather than recorded it
Expected    the names the host gave the tables
Found       9 Sep, auditing the write points
Locked by   npm run check — syncRows.test.ts (the session row's columns),
            pull.test.ts; npm run db:verify — 03_sync_contract.sql
Status      fixed in 58d81af
```

`night.table_name` exists precisely because a club can run two at once and the
group's name cannot tell them apart. `session` had no such column, so it was
lost on the way up, and every pulled night came back at the default — including
the one the host had renamed to stop exactly this confusion.

`0014` adds `session.table_name`. It goes up with the night when it opens, and
as a `session.patch` when a second table opening renames the first — that rename
is a write to a night the server already has.

### B73 — the roster's removals and the who-has-paid ticks were lost with the phone

```
Screen      GR4 players, O2 member, E7 who has paid
Seen        a second phone offers a seat to somebody removed from the roster a
            month ago; a reinstalled phone shows a settled night with every
            payment tick empty
Expected    both, as the host left them
Found       9 Sep, auditing the write points
Locked by   npm run check — storageCoverage.test.ts, syncRows.test.ts;
            npm run db:verify — 03_sync_contract.sql, 05_member_read.sql
Status      fixed in 58d81af
```

Three flags with no home on the server: `pays_kitty`, `removed`, and the row of
E7 ticks in `night_payment`.

`0014` gives the first two columns on `player` — `removed_at` rather than a
delete, because every night that names somebody still points at their row — and
the third a table of its own, `transfer_payment`.

**Storing who has paid is not the workflow principle 4 rules out.** That
principle is about the FIGURES: a night is final the moment it is counted,
deducted and settled, and nothing about payment moves a number afterwards. It
still does not — nothing in `packages/core` reads this table and a night settles
identically with every row and with none. But the host taps those ticks on E7
today, and they were being kept where a reinstall took them.

### B47 — the "invited" badge cannot appear, and a claimed seat never stops saying "no app"

```
Screen      GR4 /players, and GR5 /member
Seen        the roster never shows "· 2 invited", never draws the amber pill,
            and a player who has claimed their seat still reads
            "Name only · no app · invite" on the host's phone for ever
Expected    a live code puts `invited` on the row; a claim takes it off and
            moves standing to `member`, so the App row reads "has the app"
Found        7 Sept, reading the roster against the invite board
Locked by   npm run check — seatReconcile.test.ts runs both statements against a
            real SQLite: the badge goes on and comes off again, the promotion
            reaches name_only and never an admin
Status      fixed in this commit
```

Two holes, one cause: **nothing reconciles the roster's local flags with the
server's invite state.** `inviteMember` and `resetInvite` (`clubStore.ts:633`,
`:643`) are the only writers of `club_member.invited`, and **neither is called
from anywhere in the app**. `players.tsx:133` and `member.tsx:58` both read it.
`standing` has the same shape of fault: only `makeAdmin` writes it, so it never
becomes `member` on a claim.

`seatStatuses` (`invites.ts:135`) already returns exactly the two facts needed —
`claimed` and `liveCode` — for a list of ids. It is called from one place, for
one player, inside the invite sheet. The roster needs it for its whole list.

This is the state the invite flow is *about*, and the entry-point screen of the
handoff draws it. Until it is fixed, a host has no way to see who has been
invited without opening every row.

**Fixed 7 September.** `inviteMember` and `resetInvite` are gone — dead code
that read as if the feature worked is what let this live — and `reconcileSeats`
in `clubStore.ts` replaces both. `players.tsx` calls it on FOCUS rather than on
mount, because the invite sheet opens over the roster and closes back onto it
without unmounting: a host who had just issued a code would otherwise watch the
row they came from go on saying nothing.

It asks rather than being told, and it never clears a badge it did not hear
about — every write is driven by a row the server actually returned, so a train,
a signed-out build and a refused key all leave the roster exactly as it was. Ids
that cannot leave the phone are not asked about, or the sample club's seats
would take the whole call down with the real names beside them.

**Half of the second hole is deliberately still open.** A claim promotes
`name_only` to `member`; nothing demotes `member` back. A reset really does end
an account behind a seat, and that row will go on reading "has the app" — but
telling a reset apart from a host who has never bound their own seat (B48), and
from a removal that revokes nothing (B57), is those two bugs' work. A demotion
written before them would flip the row of every host in the product. The badge
lands right in the meantime: a reset issues a new code, so the row reads
`invited`, which is true and is the thing to act on.

### B49 — an expired code is offered as live, with its share chips enabled

```
Screen      C3a /invite
Seen        a code a month old is drawn as the hero with Copy, Message, Share
            and QR code all live; sharing it sends ten characters that cannot
            be redeemed
Expected    the expired state — what the countdown said, replaced by the date
            it died and a primary that makes a new one
Found        7 Sept, comparing seatStatuses' predicate to the server's
Locked by   npm run check — inviteState.test.ts, "B49 · what counts as a code the
            host may still send"
Status      fixed in this commit
```

`seatStatuses` (`invites.ts:145–149`) selects live invites as
`claimed_at is null and revoked_at is null` — and omits `expires_at > now()`,
which every server-side path includes. So the client's idea of "live" is a
superset of the server's by exactly the codes that have timed out, and the sheet
shows the newest of them as current.

`invite.tsx:65` then does not mint a replacement, because it only mints when
`liveCode === null`. The host sees a code, sends it, and the person on the other
end lands on X2c.

Two lines: add the expiry filter to the select, and return `expiresAt` and
`createdAt` with it — the Sent state on the invite board cannot be built without
them either.

**Fixed 7 September.** `seatStatuses` now selects `expires_at` and drops
anything `isLive` refuses. The expiry is tested on the row rather than added to
the query as a fourth `.is()`, so the rule this app depends on is a pure
function with a test in front of it instead of a clause nothing can see; there
are a handful of invites per roster and fetching an expired one to drop it costs
nothing worth measuring.

An unreadable or absent timestamp counts as NOT live. The cost of that is one
fresh code, which is what the sheet mints anyway for a seat with none; the cost
of the other answer is handing a host ten characters the app cannot vouch for.

The invite sheet needed no change: with the expired code gone from the answer it
sees a seat with no live code and mints one, which is what it has always done.

### B50 — a train tunnel tells the reader their invite is dead

```
Screen      X2 /claim
Seen        any network failure, "You already have a place in this book", and
            "Sign in first" all render as "This invite can't be used ·
            Ask whoever invited you for a new link"
Expected    a network failure stays on X2a and offers a retry; the two messages
            the server deliberately keeps distinct are shown as themselves
Found        7 Sept, reading claim.tsx against 0009_invite_privacy.sql
Locked by   npm run check — inviteState.test.ts, "B50 · why a claim did not land",
            including the default: anything unrecognised is unreachable and
            never dead
Status      fixed in this commit
```

`claim.tsx:63` catches the preview's error and sets `dead` — three lines under
its own comment saying a network failure "is NOT a dead code" and that the
screen stays on X2a. `claim.tsx:90` does the same for everything `redeemInvite`
throws.

**Corrected 7 Sept, reviewing the second cut:** of the three, only two are user
states. `Sign in first` cannot reach a person on the claim path at all —
`redeemInvite` signs them in anonymously first, which is what `connection.ts`'s
`anonymousSignIns` exists to check ("watchers and claims need" it). It fires only
when anonymous sign-in is disabled on the project, which is a build fault and
belongs in the connection report's voice, not on a screen asking a guest to make
an account. So: the network failure and `You already have a place in this book.`
are the two to draw.

The one-string rule is right and should not be touched: `0009` pads all four
dead causes to a common floor so timing cannot answer the question either. But
that migration argues at length that **two** conditions stay distinguishable on
purpose — not signed in, and already holding a seat in this book — because
neither tells a guesser anything. The client throws both away, plus a third the
server never sent. Six outcomes, one string, where the design says four.

**Fixed 7 September.** `readClaimFailure` in `inviteState.ts` is where the
reasoning lives, and the one-string rule is untouched: the four dead causes are
recognised by the single sentence they share, and nothing takes them apart.

Two states the server could always describe now have screens —
`2c Still checking`, which keeps the reader on the checking frame with a line
and a retry, and `2c Already a member`, which names the group because it only
fires for a book the caller can already read. Both strings are
`handoff-invites-3`'s, verbatim, flagged in `claim.tsx` as drawn and not yet
signed off.

**The default is the part worth keeping.** Anything unrecognised is
`unreachable`, never `dead`: a thrown error is not evidence about a code — only
the preview answering with nothing is that. Being wrong this way costs a retry
nobody needed; being wrong the other way sends somebody to ask for a
replacement for a link that works.

The third message this entry originally listed, `Sign in first`, is not a user
state — see the correction above it.


### B61 — the settled night's status pill read as a count that had not finished

```
Screen      /settled (and /payments, which draws the same pill)
Seen        `₾4,550 left`, in coral, in the same card as `MONEY IN PLAY
            ₾39,000`, on a night whose count had balanced to the lari
Expected    a status that cannot be read as "₾4,550 of the money on the table
            is still unaccounted for"
Found       8 Sept, by the owner, on an eight-handed night — reported as
            "why does it say 4,550 left when the game has been counted to zero"
Locked by   npm run check:ui — ui-journeys.mjs, "the pill states the same
            figure the card does", which now reads the new wording
Status      fixed in this commit
```

**The arithmetic was right and the sentence was wrong, which is the harder half.**
The pill is the sum of the night's UNPAID TRANSFERS — cash that has yet to change
hands over the following week — and `design/handoff-game-end/` is explicit that
it is that figure and 2a's `Left to move` by construction. On the reported night
it was exactly right: three winners collecting ₾3,980 and ₾570 going to the tin.

What made it unreadable is where it sits. `MONEY IN PLAY ₾39,000` is on the left
of the same card, and every night ends with nothing yet handed over, so every
night ends with a coral pill stating a large figure beside the money that was on
the table. `left` is then the natural word for *left over*, and the host read it
as the count having failed — and went back to re-count a night that was right.
That is the worst thing a status can do.

`to move` is 2a's own word for the same number, so the fix stays inside the cut's
vocabulary rather than inventing a third phrase: the card over there is headed
`Left to move`, and both screens now say the same thing about the same figure.
Nothing about the amount, the colour or the three states changed.

**⚠ It is a deliberate departure from the cut's copy table**, which prints
`₾400 left` for the part-settled state and `₾1,000 left` for the unsettled one,
and `CLAUDE.md` says copy is final. This one was changed on the owner's own
report of misreading it; it is recorded here, in `docs/screens.md` and in
`SettleStatus.tsx`, so the next session sees a decision rather than drift.

### B60 — the ranked list ran off the bottom of the phone at eight players

```
Screen      /settled, both modes — and every past night, which is the same route
Seen        three of eight names below the fold, and the rounding row and the
            note below those; the spend line wrapping to two lines on every
            player who was charged the tin
Expected    the whole ranking on one screen — the order IS the content
Found       8 Sept, by the owner, on the club's own eight-handed night
Locked by   npm run check:ui — ui-journeys.mjs, "the ranked list has room for
            an eight-handed night without scrolling", which measures the row
            budget rather than playing a second roster
Status      fixed in this commit
```

**Nothing was broken; the screen was drawn against a six-player night.** Every
padding, size and margin on it comes from `design/handoff-game-end/`, whose
worked night has six players — and at six it fits, which is why every check and
every photograph of this screen has been clean since 6 September. The club it is
actually used by plays eight.

The row was 80 points at eight players and is 54 now, and two thirds of that came
from the spend line rather than from the paddings: `piggy bank 330` was the
longest term on the line and the reason it wrapped, so the term is `piggy 330`
now (the owner's call — the block above still names the rule in full). The rest
is the line heights, which were nobody's decision at all: a `Text` with no
`lineHeight` takes the platform's default leading, so a 17-point name was costing
23 points and nothing in the file said so. They are written down now, and the
row's height is arithmetic anybody can check against a screenshot.

The blocks above the list each gave back a few points — the card 4 and 4, the
deductions 6, the toggle 6, the list 2 — which is what pays for the eighth row.
`docs/screens.md` carries the board value each of them departs from.

**The check is a budget, not a longer roster.** `ui-journeys` plays the seeded
night and the seeded night is six; a second roster built only to make a list
longer is a second thing to keep current. What decides the answer is arithmetic —
where the first row starts, how tall the tallest row is, where the footer begins
— so the pass measures those three and asserts room for eight. Anything that puts
the rows back up reports a budget of seven.

### B59 — `out` dropped to a line of its own with a third of the row empty beside it

```
Screen      /settled — the spend line under a name, both modes
Seen        on the phone, At the table: "in 1,500" and "out 2,000" stacked on
            two lines under Goga, Oto and Andro, with about 130 points of empty
            row to the right of them. Levani, whose terms are NARROWER, kept
            his on one line — same screen, same width, same night
Expected    one line while the row has room for one, which at these figures is
            every phone in the matrix
Found       7 Sept, on the phone
Locked by   npm run check:ui — ui-journeys.mjs, "the spend line wraps against
            the row rather than against itself"
Status      fixed in this commit
```

**The box the line wraps inside was measured off the line, not off the row.**
`styles.rowText` held the name and the spend line with `flexShrink: 1` and no
`flexGrow`, so it was sized to its own widest content — which for these rows is
the spend line itself. That makes the wrap container EXACTLY as wide as the terms
on it, and an exact fit is not a fit: the width is measured with no constraint,
rounded to the device's pixel grid, and the line is then laid out again inside
the rounded figure. A third of a point either way decides it, which is why three
rows wrapped and the fourth did not, and why the wider row was the one that
survived. `flexGrow: 1` makes the question a real one — the line now wraps
against the room the row has left beside the net, and not against itself.

**Nothing on the web build could ever have seen this.** react-native-web sizes
the same box off CSS `max-content` and never rounds it down, so the browser drew
one line either way: `ui-journeys` had been walking this screen since 6 September
and reporting it clean while the phone stacked it. So the check is not written on
the wrap. It is written on the box — the text block has to reach the net, which
is the fix itself and has the same answer on every renderer. Against the old
build it reports all six rows short, by 118 to 163 points; against the new one,
zero. The wrap is asserted too, but only where the terms actually fit the line,
so a night in the millions that genuinely runs out of room does not cry wolf.

**And the two greens on the row are no longer the same green.** `out 12,880`
under a name and `+$12,380` beside it were `win` at full strength in both places,
so the caption read as a second result rather than as the working behind the
first. The terms are now blended 65% toward `muted` — `quieted()` in
`settled.tsx` — which takes the saturation out and leaves the luminance alone.
Opacity is the obvious way to fade something and it is the wrong one here: `win`
on white is 5.43:1 to start with, so the bright theme drops under the 4.5 floor
at any fade at all, and `ui-audit.mjs` rule 9 mixes opacity into a colour before
reading it for exactly that reason. Blended, nothing on the line reads below 6:1
in either theme.

### B58 — the totals card sat flush against the meta line on both game-end screens

```
Screen      /settled and /payments — the card under the title
Seen        meta bottom 83.7, card top 83.7. No gap at all: "05:45 → 08:55 ·
            3h 10m · 6 players · settled" and the MONEY IN PLAY card share an
            edge, and the same on "Mon, 7 Sept · 6 transfers" over LEFT TO MOVE
Expected    16, which is design/handoff-game-end/README.md § 1a item 4 —
            the totals card is "margin `16px 20px 0`"
Found        7 Sept, photographing the ending flow with scripts/ui-shots.mjs
Locked by   npm run check:ui — ui-journeys.mjs, the `touches-the-head` check,
            which fires under 6 at every stop of a played night
Status      fixed in this commit
```

**The card owned the 20 and not the 16.** `TotalsCard` set `marginHorizontal:
space.card` and no `marginTop`, so it took the board's horizontal margin and
left the vertical one on the floor. Every other block on `/settled` — the
deductions, the toggle, the list — carries its own `marginTop: 14`, which is why
the fault stops at the one element: the card is the only thing in the body that
never asked.

**`Screen` cannot lay this floor, and the comment in it says why it thought it
had.** `titlePadBottom` is 6 under the title row and it is described there as
"the floor under a title … none of them can land on the title by omitting one,
which is exactly what had happened". That was true and it is still true — but
the meta line sits *below* that floor and lays none of its own (`metaPadTop: 2`,
no bottom), so a first element with no margin lands on the meta line instead of
the title. **The same fault, one element lower, on the screens that were added
after the floor was poured.** Raising `metaPadTop` would have fixed it
everywhere and been wrong everywhere: it is a token on all 37 pushed screens,
and the other 35 have first elements that already space themselves.

**One value fixed two screens, and that is the component earning its keep.**
`TotalsCard` exists because "two screens drawing their own version of one card
is how they end up stating different amounts on the same night" — its own
header comment. The same argument covers the geometry: the cut says 2a's card is
"identical construction to 1a's", so a margin on the component is a margin both
screens cannot disagree about.

**Why the route audit could never have caught it.** `/settled` and `/payments`
opened cold render "Not settled" and an empty transfers list — no card on
either. `ui-audit.mjs` walks routes, so it measured a screen the fault is not on.
This is the first blind spot `ui-journeys.mjs` was written for, stated in
`docs/ui-guide.md` as "a screen no URL reaches", and it is why the new check
lives there rather than beside the other geometry rules.

### B46 — the rounding sheet described the rule this app removed

```
Screen      /rounding, both paragraphs — the count-up form and the settle-up one
Seen        "stacks snap to the step as they are entered", and
            "the difference goes to the piggy bank"
Expected    what the step actually does: it lands the final positions,
            apportioned so they still sum to zero, and rewrites no count
Found        6 Sept, holding the sheet against design/handoff-game-end/
Locked by   npm run check — settled.test.ts asserts the identity the copy was
            contradicting; the strings themselves are held by the audit's
            /rounding route pass
Status      fixed in this commit
```

**Two sentences, both stating a rule that was removed on 2 September**, in the
one place a host goes to decide whether to turn it on.

The first told them their count was about to be rounded. It is not: `finalCounts`
is never rewritten, the balance check compares real money to real money, and
that is the whole argument in `stacks.ts`. The second promised the piggy bank the
remainder — the money the old stack rounding invented and the tin absorbed. There
is no remainder any more, so the sheet was offering the tin money the settlement
was never going to hand it, which is B36 the other way round: B36 took the false
figure off the row and left the sentence that explains it.

**Nothing could see it, and nothing here ever will.** Copy is not arithmetic; no
test asserts a paragraph and none should. What makes this one catchable is that
it is a claim about the engine, so the check that holds it is the engine's — a
suite that asserts `Σ final + piggy === 0` with no remainder term in it is a
suite that says out loud which of the two rules is running. The next session to
read the paragraph and the test together will see the disagreement in one file.

**Both survived a redesign that repeated them.** The 6 September cut writes the
same stacks sentence into its own README, and its two boards then print
`on the nets`, which is the other rule. That is recorded in
`design/handoff-game-end/START-HERE.md` rather than resolved by taking the prose:
the screens ship, the prose does not.

### B45 — the pad that types a spend was three hundred points below the figure it types

```
Screen      L2 /spend, add a spend — and L3, the same sheet on a logged one
Seen        The order was figure, note field, eight chips naming everybody at
            the table, keypad. That put the pad 343 points under the figure:
            on the 393 × 852 reference phone the body is 569 and the content
            685, so seeing the whole pad meant scrolling 116 and the running
            figure went off the top; on a 360 × 640 Android the pad's first
            key sat 21 points BELOW the fold, so the sheet opened with no
            keypad on it at all
Expected    the amount and the keys that type it on screen together, unscrolled,
            on every phone in doc 15 § 4's matrix. It is the one thing
            `Keypad.tsx` says the app's own pad exists for — "a keyboard
            sliding up would cover the running figure and the button that
            commits it" — and the spend sheet was doing it to itself
Found       6 Sept, on the owner's report: "the keyboard is away from the value
            display". Measured with `scripts/ui-audit.mjs` after
Locked by   npm run check:ui — `pad-below-the-fold` in ui-audit.mjs's sheet
            pass, which asks of /log, /spend and /share, on all six devices,
            that the pad START on screen. A sheet opens unscrolled, so anything
            above the pad is visible whenever the pad's own top is: one
            measurement holds both halves. It goes red on the old screen —
            two devices, SE and the small Android — and clean on the new one
Status      fixed in this commit
```

**The fix is the order every other amount sheet was already in.** /log, /entry
and /share are figure, one short row, pad; only /spend put a form between them,
and it did so because L2 draws the note and the chips there and the pad was
added underneath. So the pad moved up under the figure, and *Covered by* — the
eight chips, the per-person shares, the sentence explaining the case — became a
step of the same sheet, reached from a row that states who is covering it:
`Nobody yet`, `The piggy bank`, a name, or names joined with ` · `. One sheet,
one close, content replaced rather than pushed — `09-navigation.md`, and the
shape `new-night.tsx` already uses.

Content went 685 → 543. The reference phone now draws the whole sheet without
scrolling at all; the smallest Android still scrolls to reach the two rows, but
the figure and every key are together above the fold on all six devices.

**What this check does NOT hold, said plainly.** It asks that the pad starts on
screen, not that all four rows of it are. On the small Android /log clears the
threshold by about 100 points and still leaves its bottom key row 95 below the
fold — the same fault as this one, a quarter of the size, on a screen nobody has
reported. It is not fixed here and it is not gated; a check tightened to catch
it would go red on a screen this change did not touch, which is how a gate stops
being trusted.

### B44 — a rebuy typed on the amount sheet landed without a word

```
Screen      N6 /log with kind=rebuy — reached by Other amount on the player
            card and by the dock's Rebuy through the picker — and T1 /session,
            which is where the confirmation is drawn
Seen        Rebuy $500 on the player card writes the entry and Tonight says so:
            +$500 beside On the table, +$500 on the row, a bar above the dock
            holding Undo for two seconds. Other amount, one button along, opens
            the keypad; Log Petr's rebuy there wrote the same entry and popped
            ONE sheet — back onto the player card, nothing on it changed, and
            the bar (had there been one) running on the screen underneath.
            Through the dock it landed on Tonight, but announced nothing, so
            the figure moved and nothing said it had
Expected    the same act confirmed the same way whichever button started it:
            write, announce off the id the write returned, then Tonight — the
            order quickRebuy in player.tsx keeps and for the same reasons. The
            route with no confirmation and no Undo was the one used for every
            amount that is not the standard, which is the one worth confirming
Found       6 Sept, by the owner, on the phone
Locked by   npm run check — rebuyConfirmation.contract.test.ts reads log.tsx
            for the order (write, announce, dismissTo('/session')) and for the
            id being the write's own. And npm run check:ui — ui-journeys.mjs
            logs its rebuys through the dock and the keypad, and now holds
            that the bar naming the player is up on Tonight after each one,
            which is the browser leg screens.md said the confirmation wanted
Status      fixed in this commit
```

**Why it was missed on 5 September.** The confirmation was built against the
card's primary — the handoff's board draws the tap on `Rebuy $500` and nothing
else — so the announcement was made in `quickRebuy` and nowhere else, and
`/log` kept the exit it had had since N5: pop one sheet. Every route in was
right about where the *sheet* should go and none of them asked where the
*confirmation* was. The write itself was never wrong; the ledger has every one
of those rebuys. What was missing was the two seconds of Undo, and an Undo that
guards only the standard amount is guarding the one figure a thumb is least
likely to have got wrong.

### B43 — Count up cut short the one figure it exists to state

```
Screen      E2 /count-up, the balance block
Seen        "₾47,0…" where the sum is ₾47,000. Two figures at 30/800 in half a
            card each is about 123 points a figure, and a five-figure lari
            amount does not go in 123 points — so the screen whose whole job is
            comparing two sums stopped being able to print them at exactly the
            point the numbers get big
Expected    both sums readable in full at any digit count the block promises.
            The cut that found it verifies nine, "+₾123,456,789", at 393 × 852
Found       6 Sept, by the design rather than by a phone —
            `design/handoff-count-up-header/`, which replaces the block rather
            than widening it: the signed gap becomes the headline and the two
            sums go underneath at text size, where nothing has to be a display
            figure in half a card
Locked by   npm run check — countUpBlock.test.ts holds the two rules the fix
            rests on: the headline STEPS DOWN in size rather than shortening
            (38 points to a 24 floor, and the nine-digit case lands on the
            floor rather than under it), and a sum in the block abbreviates
            from a billion rather than from a hundred thousand. And npm run
            check:ui — ui-journeys.mjs's clipped pass over /count-up at three
            text scales, plus npm run currency, which walks the same screen
            with three glyphs of symbol in front of every figure
Status      fixed in this commit
```

**It is the same fault as B15 and B38 and it kept coming back for one reason:
the block was two display figures in half a card each.** B15 wrapped the total,
B38 ellipsised the sub-line under it, and each was fixed by finding room inside
that shape — a compact form here, a two-line box there. The shape is what was
wrong. A 30-point figure needs about 104 points for six glyphs before the text
setting touches it, the card has 317 inside it on the reference phone, and two
of them side by side with a divider between will not hold a currency whose
amounts run five figures. Lari does; so does koruna; so does any night at a
table where the chips are worth ten of something.

So the fix is not more room. It is that **only one figure in the block is a
display figure now** — the gap, which is the thing the host acts on — and it is
fluid rather than fixed, stepping from 38 points down to 24 as the digits
arrive. The two sums are 18-point text on rows of their own, where the caption
beside them is what compresses. The old sub-lines went with the columns, which
retires B38's two-line boxes along with the line that needed them.

**And it moves on its own for a wider symbol.** `fitFor` drops the abbreviation
threshold a decade per glyph of currency, so the block gives up at ten million
in CHF and at a hundred million in koruna without anything here knowing. Three
glyphs in front of nine digits is a different measurement, and B33 is what
forgetting that costs.

### B41 — nothing could say which migrations the live project actually has

```
Screen      — the database, not a screen
Seen        `docs/setup-supabase.md` said "the schema is one file:
            0001_init.sql. It has never been applied to this project", and
            `docs/auth-test-period.md` said to run 0005 through 0008 on top of
            0001-0003. There are thirteen migrations. Both lists were written
            when they were true and neither was updated by the eight files that
            landed after them, so the only written answer to "is the server up
            to date" had been wrong for weeks
Expected    a way to ask the database itself, from the one place a person
            actually has — the SQL Editor — and get back which files are
            outstanding by name
Found       3 Sept, asked to check the Supabase side after a SQL Editor tab was
            closed. A remote session cannot reach supabase.co (the proxy denies
            it) so there was no way to check and no document to trust
Locked by   npm run db:verify — it now runs supabase/state-check.sql against the
            throwaway database after applying every migration and fails if any
            row reads MISSING. A probe that stops matching its migration, or a
            fourteenth migration with no row of its own, takes it red
Status      fixed in this commit
```

The half of this that a check can hold is the script. The half it cannot is the
two dashboard toggles — anonymous sign-ins, and the access-token hook — which
live in Supabase's own configuration and are invisible to SQL. `state-check.sql`
prints them as a row anyway, marked `by hand`, because a checklist that silently
omits the step that fails silently is the same fault again: without the hook a
watcher's screen is simply empty, and nothing anywhere reports an error.

### B42 — a spend the piggy bank paid for stopped the whole night syncing

```
Screen      — the send queue, not a screen
Seen        `entryRow` in syncRows.ts sent ten columns and neither `covered_by`
            nor `spend_group`. Three of the four shapes 0004 gave a spend have
            no payer, so they went up as an expense with `payer_id` null and no
            cover — which the shape constraint refuses. The queue drains in
            order and halts at its first failure, so the refused pizza sat at
            the head of the line and stopped every entry behind it, on that
            night and on every night queued after it, indefinitely
Expected    both columns sent, null included, so all four spend shapes reach
            the server and the queue never has a row it cannot deliver
Found       3 Sept, reading the sync path after state-check.sql showed 0004 had
            been skipped on the live project. Nothing could see it: syncRows.ts
            omitted the columns, syncRows.test.ts asserted the omission as the
            expected column list, and 03_sync_contract.sql only ever inserted
            the one spend shape that predates 0004. Three files agreeing with
            each other, all wrong the same way
Locked by   npm run check — syncRows.test.ts, the column list plus three cases
            for the shapes 0004 added; four tests go red if the columns come
            back off. And npm run db:verify — 03_sync_contract.sql now sends a
            kitty spend, an unpaid one and two fronters sharing a spend_group
            through real Postgres, and rejects both a spend with neither a
            payer nor a cover and one with both
Status      fixed in this commit
```

The host's phone never lost anything — the ledger is local first and the screen
reads local state. What was lost is the server's copy, which is the watcher's
view and what a reinstall restores from.

Worth being precise about why the check missed it, because the tripwire was
already there and working. `syncRows.ts` says in its own header: *if a column
set changes, the test in `syncRows.test.ts` fails on purpose and names the SQL
file that has to change with it.* That is exactly right, and it fires when a
column set CHANGES. Here a migration added two columns and no one changed the
column set, so all three files stayed consistent with each other and
inconsistent with the database. A tripwire across two descriptions of a table
cannot see a third description neither of them was compared against.

Applying 0004 does not fix this. It changes the constraint that rejects the
row, not the row.

### B35 — the app still said "kitty" in two places, and went quiet when a player held it

```
Screen      E4 settle-up — the lede under the title and the payee on a transfer
            row — and E3 deductions, the head of the preview grid's fifth column
Seen        "Seven transfers clear the night. The kitty is set aside for the
            group." and a row reading "Tomáš → The kitty". `kitty` is the
            STORED value of a rule's destination; every other screen in the
            app says "piggy bank". And the sentence appeared only when the
            collector was NOT at the table, so on a night where a player holds
            the bank the screen said nothing about the float at all — it was
            folded into that player's own transfer, they were listed by name
            like anybody else, and the room handing them the cash had no line
            anywhere saying part of it was the group's
            reading `KITTY` over the piggy-bank column
Expected    frame `4a`: "The piggy bank is set aside for the group", whoever
            is holding it, and `Piggy bank` as the payee's name. On E3, the word
            every other screen uses — `PIGGY`, as E6's own column heads it
Found        1 Sep, reading `4a` against the screen. E3's column head was found
            by the check written for E4: it counted the word `kitty` anywhere on
            the page and found it on the screen E4 was pushed on top of
Locked by   npm run check:ui — ui-journeys.mjs, "settle up says the piggy bank
            is set aside": the sentence has to be on screen and the word `kitty`
            may not be VISIBLE anywhere on it. Scoped to what is visible on
            purpose — expo-router keeps the whole stack mounted, and an
            unscoped count reads the screen underneath, which is how E3's
            column head turned up in the first place
Status      fixed in HEAD
```

**E3's column is the older half and the board is why it lasted.** The rev-18 E3
frame draws the head as `KITTY` and copy is final — but the money itself was
renamed after that frame was cut, and `destinationWord` in core has been the one
place the spelling lives ever since. Every other screen followed it; this cell
was a string in markup and followed nothing. It reads `PIGGY` now rather than
`PIGGY BANK`, because the cell is 9.5/700 in a five-column grid measured against
figures in the millions and E6's columns head the same money the same way.

**Two faults from one line of code on E4.** `settle-up.tsx` had a private `word()`
returning `'kitty'`, three months after `destinationWord` in core was written to
be the single place that spelling lives — and the same map that named the payee
was also driving the sentence, so the sentence inherited a filter that had
nothing to do with it. The row filter is right: a collector sitting at the table
is a person and their row shows their name. The sentence is about the money, and
the money is set aside either way.

### B34 — the piggy bank was a win again, on Settle up

```
Screen      E4 settle-up, the `Night's net` chips
Seen        the chip row printed `finalPosition` — the balance, float included —
            so a host who plays AND holds the piggy bank read their own night
            $126 heavy in it, sorted above people who had played all night for
            more. B27 fixed exactly this figure on E6, the player card and My
            stats, and named settle-up as a screen that keeps the balance ON
            PURPOSE. That is true of the TRANSFER LIST and it is not true of
            the chips underneath: the list answers what somebody is owed when
            the room breaks up, and a chip answers how their night went
Expected    the same figure E6's row prints — `nightScore`'s score, the float
            outside it — on the same people in the same order
Found        1 Sep, from the table
Locked by   npm run check — packages/core/src/rev15-night.test.ts, "E6 — the
            formula line under a name": the chips are `resultFormula` now, which
            is the list E6 draws and whose net is asserted to be `nightScore`'s
            score for every player. Nothing yet for the screen READING the
            wrong half of it — no check can see which of the two figures a chip
            prints, and the seeded night's collector never sits down, so a
            journeys assertion would need a night whose rules put the bank in a
            player's hands. Standing invitation
Status      fixed in HEAD
```

**B27 drew the line in the right place and this screen was on the wrong side of
it.** The entry says three screens keep `finalPosition` and lists settle-up as
one of them, which is correct about the transfers and was read as correct about
the whole screen. Two lists sit on E4 and they answer different questions; the
fix is that they now come from the two functions that answer them, and the
component chooses neither.

### B26 — the stack a player was counted out for is on the card and in no row under it

```
Screen      T2/T4 the player card, on a night that has been counted or settled
Seen        Andro's card reads IN FOR $500 · COUNTED $2,480 · NIGHT +$1,980,
            and ENTRIES below it is two rows: the $500 buy-in and the $120
            pizza he fronted. Nothing on the list says where $2,480 came from.
            Dana, who cashed out at 23:15 while the game was still running, has
            her "Cashed out · stack counted · seat closed · $2,120" row — so
            the same movement of the same money is a row for one player at the
            table and invisible for the other five
Expected    the money coming off the table gets a row like the money going on
            it: one entry per thing that happened, and the column reconciles
            with the figure above it
Found       31 Aug, reading the card against its own summary
Locked by   npm run check:ui — ui-journeys.mjs, "the counted stack is a row",
            asserted on the settled card it opens off E6
Status      fixed in this commit
```

**Only a cash-out was ever an entry.** The end-of-night count is not in the
ledger and never has been — it is `night.finalCounts`, a map the host fills in
on E2 — so `entryRows` had nothing to draw for it, and the one person who
happened to leave early was the only one whose exit showed up.

That is the whole of the fault, and it is worse than a missing line: the list
is the thing a player reads to check the figure above it, and for anybody
counted at the close it added up to their buy-ins alone. `08-tonight-home.md`
§ H4 draws the row for the cash-out case and no board draws this one, because
no board draws this card after a night has been settled — so the row is H4's,
at the count's own amount, with a provenance line flagged in `player.tsx` as
undrawn rather than passed off as decided copy.

### B25 — a spend added after the count was allowed by the engine and unreachable from the screen

```
Screen      E3 deductions, and O4 tonight's money rules
Seen        the bar tab arrives at 1am, the count is in, and the only way onto
            the bill is: back out of the ending flow, find the table, open the
            admin drawer, open the bill, add it, then walk forward through
            Count up → Deductions → Settle up again
Expected    the bill and the person who paid it on the two screens where the
            deductions are actually argued about
Found       30 Aug, from the handoff — 11-bill-and-piggy-bank.md, "After the
            count": "A spend added during settle-up is allowed and recalculates
            every winner's share and every transfer"
Locked by   npm run check:ui — ui-audit.mjs, DECIDED, which opens /money-rules
            and /deductions and asks for "The bill" and "Add a spend" by name;
            and ui-journeys.mjs, which adds one from Deductions mid-run and
            checks it lands on the bill it was added to
Status      fixed in this commit
```

**The engine allowed it all along.** Nothing needed changing in `packages/core`:
E3 recomputes off `settle()` on every render, so a spend added there already
redrew every share, the preview grid and the total. What was missing was a door.
The bill hung off the table's own admin drawer, which is a place you can only be
while the game is still running — the one part of the night when the bar tab has
*not* arrived yet.

`src/components/SpendList.tsx` is the list, on both screens, so the amount and
the person who fronted it are one tap from the figures they change. The spend
sheet itself is unchanged and unduplicated: "Covered by" is four cases with a
sum rule on one of them, and a second implementation of that on the deductions
screen is the second implementation that goes wrong. `frontedSentence` moved
into the same file for the same reason — the bill had been the only screen
saying "Marek and Dana fronted it", and it is now said on three.

### B24 — a spend logged at the wrong amount could not be corrected, only voided

```
Screen      L3 the spend, opened on a spend already on the bill
Seen        the amount drawn large at the top of the sheet and no keypad
            anywhere on it. $1,200 typed instead of $120 could be voided and
            re-entered, and nothing else
Expected    L3's own first row — "Rows: Amount, Note, then Covered by" — with
            the amount editable, the way every other logged figure in the app is
Found       30 Aug, reading the sheet against 11-bill-and-piggy-bank.md § L3
Locked by   npm run check — moneyScreens.contract.test.ts, which fails if the
            pad goes back behind `existing === undefined`; and
            npm run check:ui — ui-audit.mjs, KEYPAD, which opens every screen
            where an amount is typed and looks for the pad's backspace key
Status      fixed in this commit
```

The pad was rendered `{existing === undefined && <Keypad …>}`. Adding a spend
was right; correcting one showed a figure with no way to touch it.

**A void is not a correction here.** The ledger is append-only by design, so
voiding writes a reversal that stays visible to everyone for ever — which is
exactly what it is for when a spend did not happen, and exactly the wrong shape
for a typo. The bill then reads as a spend, a reversal and a second spend, and
the room spends a minute working out that all three are one round of drinks.

**And it was hiding a second fault.** `useTypedAmount` captures its opening
figure on the FIRST render, and on that render `useNight()` can still be null —
the sheet mounts before the store answers. The spend being edited is undefined
at that moment, so the pad opened on nought, and the sheet drew **$0** over a
spend logged at $120, with the note and the fronters blank beside it. Nothing on
the screen contradicted the figure while there was no pad, so it looked like a
sheet that had simply not loaded. The state is now seeded once per spend, by id,
when the night actually arrives — once, so the night object changing on every
entry anybody logs cannot throw away a figure the host is halfway through
typing.

The figure is an OFFER, not text the host typed, which is B20's distinction:
the first key replaces the whole amount rather than appending to it, so
correcting $1,200 to $120 is three keys and not nine deletions.

### B28 — the hole quietly stopped being drawn

```
Screen      E6 settled — the player rows, /settled and /watch
Seen        on a night closed $200 short, six rows summing to $200 more than
            the table held, and no `Unaccounted` row anywhere. The pill above
            still said `$200 SHORT`, so the screen contradicted itself: money
            was missing, and the list of where the money went did not mention
            it
Expected    `Unaccounted` is the one row that must never be filtered out,
            because it IS the hole — its own comment said so
Found       31 Aug, reading the filter while fixing B27
Locked by   npm run check — `packages/core/src/rev15-night.test.ts`,
            "E6 — who gets a row on the results list" / "never drops the hole"
Status      fixed in HEAD
```

**A comment is not a check.** The filter read `boughtIn > 0 || endedWith > 0 ||
charged > 0 || credited > 0` under a paragraph explaining that `Unaccounted`
must survive it — and `Unaccounted` fails all four. It bought in nothing, ended
with nothing, and no rule charges it, because it is not at the table. Its whole
existence is a `grossResult`, which the filter never looked at.

It was invisible for the ordinary reason: the seeded night balances, the
canonical night balances, and every frame is drawn from one of them. The row
only exists on a night that did not balance, which is the night nobody has a
board for and the night a host most needs the row.

The filter now lives in `resultRows` in core, named rather than inlined, and the
hole is a case in it rather than a hope about it.

### B32 — the whole app settled up in dollars, whatever the group played in

```
Screen      thirty-one of them. Every screen that draws an amount: Tonight,
            Count up, Deductions, Settle up, the settled night, the player
            card, the log, the rules, My stats — all of it
Seen        a club picks its currency when it is made, changes it from the
            game's own settings, and reads it back on Settings → Currency.
            Every figure in the app is still a dollar. A group keeping its
            book in koruna counts Kč5,000 onto the table and is told it owes
            $1,750
Expected    the group's own currency, everywhere an amount is drawn
Found       31 Aug, from the table
Locked by   npm run check — `moneyScreens.contract.test.ts`, "every figure in
            the app is written in the group's own currency": no screen may
            import a formatter straight from core, no screen may write a
            symbol into its own markup, and the module they all import from
            has no default. And npm run check:ui — `ui-currency.mjs`, a third
            pass that walks the money screens with the book kept in CHF
Status      fixed in HEAD
```

**Every formatter has taken a currency symbol since the day it was written.**
`formatMoney(amount, currencySymbol = '$')` — the parameter was there, the
default was there, and in 141 call sites across the app nobody ever passed one.
That is the whole bug, and it is worth being precise about the shape of it: this
was never a missing feature. It was a default that was right for the club that
happened to be seeded and silently wrong for every other one.

**So the fix is an import, not a hundred and forty arguments.** Threading the
symbol through every call site would have fixed today's screens and lost the
next one somebody wrote, because the default is what a call site gets for saying
nothing. `apps/mobile/src/lib/money.ts` re-exports every formatter bound to the
club's own symbol and **has no default to fall back on**; the app imports from
there, and a new call site is right by construction. The contract test holds the
other half — nothing may reach past it to core — because an import is exactly
the kind of thing that comes back one file at a time.

**It stays out of `packages/core` for the reason core is pure.** The edge
functions import it, and there one process settles other people's books; a
module-level "current currency" there would be a fact about whichever night was
touched last. The app has one group open at a time, and the club store already
knows which.

**Three things it turned out to be, beyond the formatters.** A `$` typed
straight into the JSX on the seat sheet, where the symbol stands alone in front
of a text input rather than in front of a figure — which is why every grep for a
formatter missed it. The rounding copy, where the step is an amount:
`Nearest $10`, `stacks snap to $10`, `Rounded to $10 +$5`. And `ruleDetail` in
core, which built `$170 spent so far` out of a default of its own.

### B33 — and then none of the figures fit

```
Screen      Tonight, Count up, Settle up, the club card
Seen        with the book kept in CHF at 360 × 852 and 120% text: the buy-in
            on Tonight running 206 points into 163, both figures on Count
            up's balance block over their edges, `CHF2,120 cashed out` 17
            points past the block, and `in CHF500 · out CHF2,120` wrapping to
            two lines on three screens
Expected    a figure inside its box in any currency the app offers
Found       31 Aug, immediately after B32, by measuring it
Locked by   npm run check:ui — `ui-currency.mjs`
Status      fixed in HEAD
```

**Fixing B32 is what caused it, and it was entirely predictable.** Every
`exactBelow` threshold in this app was measured against a one-character `$`.
`Kč` is two glyphs and `CHF` is three, so a three-letter currency puts two extra
digits' worth of width in front of every amount in the app — width that was
never there and that no check could see, because both screen tools run on the
seeded club and the seeded club keeps its book in dollars.

**A glyph of symbol costs about what a digit costs**, so the fix is one rule in
one place: each extra glyph moves the abbreviation threshold down a decade. `$`
is unchanged, `Kč` abbreviates at a tenth, `CHF` at a hundredth. Twenty
thresholds stay where they were measured and none of them has to be re-measured
per currency.

**At three glyphs the figure gives one back as well.** Abbreviating earlier is
not enough on its own: `CHF4.5k` is seven glyphs where `$4,500` is six, so the
column is still worse off than it was drawn for. Dropping the decimal —
`CHF5k`, five glyphs — is what actually buys the room back, and it is the same
trade `formatCompact` already makes above a hundred.

**One thing is left, and it is left deliberately.** At 360 with a three-letter
currency, `in CHF500 · out CHF0` on the settle-up row takes two lines. Both
figures are under a thousand so no abbreviation can shorten them, and the only
other lever is cutting one, which is B12 and is never the better answer. So
`ui-currency.mjs` is looser than `ui-journeys.mjs` by exactly one rule, with the
reason written at the top of it: **a clip is a fault and a wrap is not**. What
may never happen is a figure going off the side of its box.

### B39 — the same column meant two things, and nothing on the screen said which

```
Screen      T1 Tonight (/session) and E2 Count up (/count-up) — the player list
Seen        one list, one right-hand column, two kinds of number in it:
            `Petr $1,500` (what he is in for) directly above `Dana +$1,620`
            (what her night came to). Read down, the column says Petr is
            $1,500 up
Expected    a reader can tell money-in from a result without doing the
            arithmetic themselves. The two are different facts and one of them
            is signed, which is a hint and not an answer — a player level on
            the night prints `$0`, which is unsigned, and sits under somebody's
            `$500` buy-in looking like the same kind of figure
Found       1 Sept, in `design/handoff-count-up-to-settled/docs/05-active-vs-
            settled.md`, which is the design cut that names it: "the grouping
            and the group header are load-bearing, not decoration"
Locked by   npm run check:ui — ui-audit.mjs, `DRAWN`, which now holds
            `STILL PLAYING` / `CASHED OUT` / `RESULT BEFORE DEDUCTIONS` on
            /session and the three group headers on /count-up. A pass that
            ungroups either list, or shortens the qualifier to `result`, goes
            red rather than shipping
Status      fixed in HEAD
```

**The colour was carrying the whole distinction, and colour is not a label.**
Tonight has drawn a cashed-out player's result in green or red since it was
built, so the information was there for anybody who already knew the rule. What
was missing was the rule: nothing on the screen said that the column changes
meaning partway down it, and a green figure reads as a good number rather than
as a different kind of number. At exactly zero there was not even a colour.

**E2 had the same fault twice over.** Its list was seated-versus-gone, so the
rows the host still had work to do on sat in the same group as the rows they had
just finished — and the counted row printed the stack, so `$960` under `$1,500`
was two people's chips, one of which was a result and neither of which said so.

Three groups on E2, two on Tonight, and a header on the one group whose column
changes: `CASHED OUT · 1 · RESULT BEFORE DEDUCTIONS`. **Not shortened to
`result`**, and the doc is explicit about why — the bill, the piggy bank and the
rounding step have all still to come off, so a row calling itself a result would
be the first of three different figures the same person is shown for one night.

**A header is drawn at zero too.** An empty group renders `· 0` rather than
disappearing, which is what lets a host see that nobody is left to count instead
of inferring it from a group that is no longer there.

### B31 — the collector came back into the table, holding nothing

```
Screen      E6 settled — the player rows, /settled and /watch
Seen        on a night settled at a step: `Radka  $0`, a row between two people
            who had played, for the collector who never sat down. B27 had
            taken her out of the list a day earlier
Expected    a pure collector is not a row. Their whole appearance in the
            settlement is money they hold for the room, and a rounding
            remainder is more of it, not less
Found       31 Aug, in a screenshot of the settled night, after the rounding
            step went in
Locked by   npm run check — `stacks.test.ts`, "the rounding step does not put
            the collector back in the list", which settles the same night at
            all four steps and asserts the list is the three who played
Status      fixed in HEAD
```

**Arithmetic that happened to agree, and then stopped agreeing.** The list kept
somebody whose own money had come back to them — a fronted bill — and the test
for that was `credited − held`, because `held` was the float and nothing else.
The rounding remainder put a second thing in `held`, so the expression became
`credited − float − absorbed`, which on the seeded night is $20, which is
greater than zero, which is a row.

Nothing was wrong with either half. `held` is right to carry both — a collector
who is $20 lighter because the table rounded is holding $20 less for the room,
not losing $20 at poker — and the filter was right about what it wanted. What
was wrong was reaching it by subtraction from a figure that could grow a term.
It asks `playerDeductions` for the bill credits directly now, which is the thing
it actually means and cannot pick up a third meaning later.

### B30 — a snapped stack said what it really was, and wrapped saying it

```
Screen      E2 count up — a seated player's row, second line
Seen        `in $500 · counted $2,352,480` on two lines at 120% text, on a
            night in the millions, the row growing under it. One figure on
            that line has always fitted; the rounding step put two on it
Expected    one line at every text size the app is measured at
Found       31 Aug, by ui-journeys.mjs, on the run that first played a night
            through with a step set
Locked by   npm run check:ui — ui-journeys.mjs, "figures cut off", on the
            `count up · rounded` stop, which exists for this
Status      fixed in HEAD
```

**The line grew a figure and kept a measurement.** `in $500` is one amount at
13/400 with nothing beside it, and it never needed to shorten. Rule 6 of
`E2-rounding.md` — the raw count is kept under the rounded one, so a stack is
never silently rewritten — makes it two, and two amounts plus their words is a
different line. It abbreviates at ten thousand now, which puts the worst case at
`in $500 · counted $2.4m`.

**It was found by the check that was written the same hour**, which is the whole
argument for `docs/bugs.md`: the stop that caught it — `count up · rounded` —
exists because the journey now sets a step and plays the rest of the night at
it, and the fault is one no static route could reach.

### B29 — the app had one word for two settings, and was about to have two

```
Screen      /rounding, and the E2 · E4 · E6 rows that now reach it
Seen        `E2-rounding.md` arrives asking for a control called Rounding,
            with steps of $10 / $50 / $100, set at the count. The app already
            had a control called Rounding, with steps of $10 / $100 / $1k, set
            on the game — and the two mean different things: the new one snaps
            the STACKS, the old one snaps what a RULE DIVIDES. Built as drawn,
            a host would have had two rows with the same label, in the same
            night, doing different arithmetic
Expected    one setting called Rounding, doing both, with one sheet behind it
            however many screens reach it
Found       31 Aug, reading `rounding.tsx` before building the addendum
Locked by   npm run check — `moneyScreens.contract.test.ts`, which holds the
            four steps and the row's words; and `stacks.test.ts`, which settles
            the same night at all four and hands each to `verifyNight`
Status      fixed in HEAD
```

**Neither control was wrong; the collision was.** The addendum does not know the
app rounds rule shares — its own open item 3 asks for exactly that, as future
work — so it names the setting it wants without knowing the name is taken. A
build that followed it literally would have shipped the fault `CLAUDE.md` keeps
naming: an interface disagreeing with itself, in the one place where the
disagreement is about money.

So the step is **one value read two ways**. `RoundingMode` has been snapshotted
onto the night since rev 18; `stacks.ts` reads it for the counts and
`granularityOf` goes on reading it for the divisions. A table settling in
fifties wants both, and the sheet says both in one sentence.

**The old sheet argued the opposite, at length.** Under a heading reading *What
it does not touch* it said: "nothing anybody counted… a chip count is a chip
count, and rounding a result would be inventing or destroying money." That was
the right objection and the addendum answers it rather than ignoring it — the
money invented or destroyed is `Σ rounded − Σ raw`, computed once instead of six
times, named, and given the one destination the doc allows it. Six nets rounded
independently sum to something the table has not got; three stacks rounded and
one remainder named do not.

**What has no answer, and so is not built: a group with no piggy bank.** The
remainder may go to exactly one place. Without that rule there is nowhere to put
it, so the stacks settle as counted and the step goes on doing what it always
did to the rules. `SettlementResult.rounding.on` is what says which happened, and
no frame draws the sheet in that state.

### B27 — the piggy bank was drawn as somebody's win

```
Screen      E6 settled, wherever the results rows are drawn — /settled,
            /watch — the player card at /player, and My stats at /stats
            and /games
Seen        `The piggy bank  +$126` sitting at the top of THE TABLE · AFTER
            DEDUCTIONS on the seeded night, above five people who had played
            all night for less, with no in and no out under the name. On the
            club's own night it is a person: Radka collects, never sits down,
            and reads a $126 win. A host who plays AND collects reads their
            own night $126 heavy on both E6 and their card
Expected    a row prints what the night did to that person. Money they are
            holding for the room is named once, under the deduction it came
            from, beside the person holding it — not added into a score
Found       31 Aug, from the table
Locked by   npm run check — `packages/core/src/rev15-night.test.ts`,
            "B27 — the float is not a win" and "E6 — who gets a row on the
            results list": `nightScore` splits the engine's figure, and
            `resultRows` is the list the screen draws
Status      fixed in HEAD
```

**Nothing was wrong with the arithmetic, and that is why it lasted.** `settle()`
is right to put the float in `finalPosition`: the transfers really do have to
move $126 to whoever is holding the envelope, and a settlement that left it out
would not sum to zero. Every test passed, every figure reconciled, and the
screen still told one person at the table that they had won money they had not
won.

What was wrong was the column. `finalPosition` answers *what is this person owed
when the room breaks up*, and a results row asks *how did their night go* —
two questions with one number behind them, and E6 printed the wrong one. So
`nightScore` divides that number instead of restating it: `score + held ===
finalPosition`, always, and a screen picks the half it is actually asking about.

**The bill is the case that proves the split is not "credits are suspicious".**
Marek fronts $120 for the pizza and is credited $120. That is his — he spent it
at the shop, he is out of pocket until the table pays him, and it belongs in his
score. The piggy bank's $126 is not his in any sense: he is the envelope. The
line between the two is the destination, which is the same line `workingRows`
has drawn since it was written — a bill pays back an outlay, every other kind
hands over a float.

**Where the money went instead.** Under the deduction it came from, as
`collected by {name}`. That is a string no board draws, and it is flagged as
such in the component: no board takes the float off the row, so no board has
had to name the holder. It is the one place on the screen where the question
"who has the $126" has an answer, and it is next to the figure.

**Three screens keep `finalPosition`, and it is the same decision, not an
oversight.** S3 settle-up and E7 who-has-paid are the screens that answer *what
is this person owed when the room breaks up*, and the float is genuinely part of
that — somebody has to hand the collector the envelope. E3's preview grid
(`deductions.tsx`) is the same question one screen earlier: it is the table's
payouts about to happen, drawn against the rules that produced them. The screens
that changed are the ones asking *how did their night go* — E6's rows, the
player card's "Their night", and My stats, which had been banking a club's float
as winnings every night the reader held it.

**Amended 1 September: settle-up is two screens, and only one of them keeps the
balance.** The paragraph above lists S3 settle-up among the three that keep
`finalPosition`, which is right about its TRANSFER LIST and was read as right
about the whole screen. The `Night's net` chips underneath it were still printing
the balance a week later. See B34 — the line this entry drew is unchanged; what
was missed is that one screen asks both questions.

### B23 — a settled night said it was settled three times, and tinted every row while it did

```
Screen      E6 settled, and the results rows wherever they are drawn —
            /settled, /watch, /stands, /settle-up, /log
Seen        a SETTLED pill beside the title, a SETTLEMENT / "You are square"
            panel under the reader's own card, and every player's row filled
            with a green or a red wash behind a figure that was already green
            or red
Expected    handoff-E6: the status appears once, on the prize pool line, or
            not at all; hairline rows; the green and the red on the figures
Found       30 Aug, in `design/handoff-E6/`, cut the same day
Locked by   npm run check:ui — ui-audit.mjs, `tinted-result-row`: every signed
            amount in the app is walked up to the row that holds it, and a
            tinted fill anywhere on the way is a finding
Status      fixed in dbfb72d
```

**The pill and the panel are the half that had no cost and still had to go.**
Neither was wrong alone. X1c drew a status beside the title because a night you
open three weeks later has to say what it is, and it drew a settlement panel
because a reader wants their own answer first. On one screen they say the same
thing twice in two vocabularies, and somebody who has just closed a night reads
the second one as a second question.

**The wash is the half that cost something.** A filled row is an object, and
seven of them are seven objects of two kinds — which is a ranking the sign in
front of each figure had already given, drawn again in a colour that has to
survive a phone at arm's length in bad light. It also made the reader's own row
a different weight from everybody else's, on a screen whose subject is a table
and not a person.

Nothing could see either of them. Both are drawing decisions inside a
component, and the audit's checks were about surfaces, contrast, overflow and
what may scroll — a wash passes every one of them. `tinted-result-row` is
anchored on the FIGURE rather than on a colour name, so it holds whatever the
next wash gets called, and it is not scoped to the results screens: the rule is
about what a signed figure may sit on, wherever one is drawn.

**Amended 31 August, and only in the dark theme.**
`design/handoff-E6/docs/E6-row-formula.md` puts a fill back on an E6 player row
— `rgba(111,207,151,.13)` on a win, `rgba(240,112,92,.13)` on a loss — with the
reason spelled out: at 13% on `#0A0A0B` it reads as a band, not as emphasis,
which is the thing this entry was about. The bright theme has no such alpha and
keeps the hairlines. This is not a reopening: the fill that was wrong was the
one on **both** themes, and the pill and the panel above are still gone.

`tinted-result-row` now skips a node marked `e6-row` under
`prefers-color-scheme: dark` and nothing else, so the rule still holds for every
other signed figure in the app, and a fill leaking into the bright theme is
still a finding. The exception is by name and by theme rather than by screen,
which is what keeps it from quietly becoming "results screens may do anything".

### B22 — Count up could read "done" with a whole cash-out missing

```
Screen      E2 count-up — the status block
Seen        COUNTED $2,880 of $2,880, both figures agreeing, on a night whose
            books are $2,120 light: a player left at 23:15 and their cash-out
            was never entered. The card is neutral, the primary unblocks, and
            nothing on the screen names the money that walked out of the door
Expected    the whole equation on screen in every state — everything bought in
            against everything cashed out plus everything counted — so a host
            can check the sum rather than take the card's word for it
Found       30 Aug, in the E2 handoff, which is the design's own reading of
            the same block: "a comparison against the money still on the
            table, which hides half the sum"
Locked by   npm run check — packages/core/src/balance.test.ts, which asserts
            all four terms of the equation and holds the state at *counting*
            while any stack is uncounted, including on the night where the two
            sums meet by coincidence; AND npm run check:ui — ui-audit.mjs's
            DRAWN map, which now names both column headings, so a later pass
            that drops one to buy width goes red rather than shipping
Status      fixed in this commit
```

**This one was never a rendering fault, and that is what is interesting about
it.** Every figure on the old card was correct. `chipsOnTable` is buy-ins less
cash-outs and `counted` is what the host has entered, and comparing them is the
right test — it is the one the settlement gate has always run, and it still is.
The fault is that the subtraction happens *before* the comparison a person can
see: the missing cash-out is taken off both sides, the two figures that survive
agree, and the screen has no way to say what was removed. A host cannot audit a
sum whose terms are not on the screen.

So the block states four numbers where it stated two, and `left` — the countdown,
and then the verdict — is exactly `−reconcile().difference`, the same figure the
close gate is computed from. `balance.test.ts` asserts that identity directly, so
the block and the gate cannot come to disagree about a night.

**And the second half of it: a screen that only says BALANCED is not checkable.**
Both sums stay on screen in all three states, the strip keeps its height, and
green appears in exactly one of them. The old card had one more way to be
believed than it had ways to be wrong.

### B21 — a tick on Who has paid was a one-way door

```
Screen      E7 /payments
Seen        Mark paid marks. Nothing unmarks. Tap the wrong row — four
            transfers land in the same two minutes and the rows differ by one
            name — and the night says Petr has paid when Petr has not, for
            good. The trap was known: nightStore's own comment on `markPaid`
            named it and left it, because rev 18 draws no control on a paid
            row.
Expected    one touch to tick a transfer settled, the same touch to tick it
            back off, and no obligation to tick anything at all
Found       30 Aug, from the host's own account of clearing the list
Locked by   npm run check:ui — ui-journeys.mjs, "and comes back off". The
            journey plays a night to this screen (no URL reaches it), ticks a
            transfer, unticks it, and asserts the row reads waiting again
Status      fixed in this commit
```

**The fix is smaller than the trap.** `markPaid` becomes `setPaid(from, to,
paid)`: false deletes the row rather than filing a correction, which is right
here and nowhere else in this app — the ledger is append-only because a night's
result has to be unfalsifiable, and this is not the ledger. It carries one
fact, the time of a tap, and it is the tap that was wrong.

On the screen, the whole row is the tick. The board draws the target as a `Mark
paid` chip on the right of a waiting row; the chip is still there and still says
that, it is simply no longer the only place the tap lands. A host clearing this
list is standing in a doorway with a phone in one hand, and a checklist wants a
row, not a 66-point word.

**What was deliberately NOT added: any obligation.** No screen, figure or state
in this app reads `paidAt` — the night is settled by its ledger and stays
settled whether the list is untouched, half ticked, or ticked wrong. So the
ticks got no prompt, no warning, no red, and no completion. A host who settles
in cash at the table and never opens this screen has lost nothing, and that is
the property the reversible tick protects rather than the one it costs.

⚠ **One departure from rev 18, flagged rather than quiet.** E7 puts nothing on
the right of a paid row. Once that row can be tapped it has to say so, so a
paid row carries a filled tick where the chip was. It invents no copy — the
state line under the names still reads `marked paid 00:19`, as drawn — but it
is a mark the designer has not seen. The washed block behind a paid row and the
outline around a waiting one ARE drawn, and were not built; they are now, which
is what makes a ticked row readable at arm's length.

### B20 — correcting a $500 buy-in to $50 wrote $50,050

```
Screen      N10 /entry, the "Change the amount" step — and /share behind it
Seen        the step opens on the amount as logged, $500. Tapping 5 then 0 —
            which is what a host does to fix a buy-in typed at ten times its
            size — left $50,050 on screen and offered to "Correct to $50,050".
            The only way to a figure smaller than the one being corrected was
            nine presses of delete. There was no chip row either, so a
            half-typed figure could not be put back without leaving the sheet,
            and the sheet's close dismissed the whole thing rather than going
            back a step
Expected    the keypad /log has had since the day it was drawn: a figure the
            screen offers is REPLACED by the first key, and only a figure the
            host has typed is appended to. Delete wipes an offer whole. A
            preset puts an offer back up
Found       30 Aug, correcting an entry on the phone
Locked by   npm run check — apps/mobile/src/components/typedAmount.test.ts,
            "a suggested figure is replaced whole by the first digit". The
            screen itself by npm run check:ui — ui-journeys.mjs now stops on
            "correct an entry · the amount", which is the first time any check
            has pressed a key on this sheet
Status      fixed in this commit
```

**One rule, four screens, one implementation of it.** The replace-an-offer rule
was eleven lines inside `log.tsx` — a `touched` flag and two inline handlers —
and every other screen with a keypad had written its own answer:

| screen | opened on | what the first key did |
|---|---|---|
| `/log` | the standard buy-in, or this player's last rebuy | replaced it — correct |
| `/entry` | the amount as logged | **appended to it** |
| `/share` | what the split charges them | replaced it — but after a preset was tapped, **appended** |
| `/spend` | zero, and it draws no keypad when editing one | replaced it — correct |

`/spend` was the only one already right by accident: it opens on `0`, and
`appendDigits` has always treated a lone zero as an empty field. Change the
figure it opens on — which is one line, and the obvious thing to do the day
somebody wants to edit a spend's amount — and it joins the second row.

It is worst on `/entry` and that is not a coincidence: a correction is nearly
always a figure being made SMALLER, so every digit of the wrong amount is
directly in the way of the right one. `/log` never feels it, because a rebuy
typed against a suggested $500 is usually a bigger number and the host is
typing from the first digit anyway.

`src/components/typedAmount.ts` is now the only place that decides, and
`Keypad.tsx` points at it. This is `CLAUDE.md`'s rule about arithmetic applied
to the thing arithmetic is typed on: a screen that keeps its own copy of the
keypad's rule is a second, untested implementation of it, and the four above had
drifted into three different behaviours without anybody changing their minds.

**Why nothing saw it.** No check has ever pressed a key on `/entry`.
`ui-journeys.mjs` punches digits on `/log` and takes the result on trust — B17
is the same blind spot one screen along, and it says so in its own entry: "the
note explained the behaviour instead of stating the amounts". The lock here is a
unit test rather than a journey for that reason. It asserts the arithmetic of
the keypad in figures — `offer(500)` then `5` then `0` is fifty — where a
browser pass would assert that a screen looks right while typing something else
entirely.

**And the check it needed found a third fault the moment it ran.** The lock
above is a unit test, but a drawn chip row that nothing measures is B14 waiting
to happen, so `ui-journeys.mjs` now stops on the correction sheet with the
night's largest entry in it. Its first run reported `$1,200,000` running from
−7 to 367 on a 360-wide phone. That is not the chip and it is not new: it is the
typed figure itself, at the 68 the board drew with `$500` in it, and `/log`
draws the same figure at the same size — the journey had simply never stopped on
a screen with a keypad. Both are fixed together, and both halves are needed:

- `cappedFigure` on the figure, which is B18's treatment and which the boards'
  fixed cards already have. It holds the reader's text setting to 110%.
- **the figure steps down as it lengthens** — `typedFigureSize`, past the eight
  characters the board itself drew. The cap alone is not enough: `$99,000,000`
  at 68 is 382 points across at 110%, still off both edges.

Nothing shorter than `$999,999` changes size. The step is what a calculator's
display does, and it is the only honest option here — an abbreviated figure in
the field you are typing into is a lie about what the button is about to commit,
so `formatToFit` is right for the chip beside it and wrong for the figure above
it.

Two more things went with it, both on the correction step and both making it the
amount sheet the rest of the app draws:

- **The chip row.** `AS LOGGED` and `Custom`, the shared `Preset` from
  `src/components/Preset.tsx` — so the figure as it stands is one tap away
  after a wrong key, which is the whole reason `/log` has the row. Neither
  word is invented: "as logged" is already on the card above it.
- **The close goes back a step.** `09-navigation.md` § sheets: a flow replaces
  the sheet's content and keeps one close, and that close is a step back — the
  shape `new-night.tsx` and `invite.tsx` already use. A mis-tap on "Change the
  amount" used to cost the host the entry they had opened.

### B42 — a stack lost its last digit so a name could keep all of its letters

```
Screen      E2 /count-up, the COUNTED slabs — and every list built on
            PlayerList.tsx, which is six of them
Seen        "counted $12,880" at 116 points in a 109-point box, at 120% text on
            the thousands night. The clipped end is the figure. Both the name
            and the fact were flexShrink 1, so a row short of room took the
            shortfall out of whichever was longer, and the fact is longer
Expected    the name gives and the figure does not. `ledger.tsx` already states
            that order for its columns — "the name is the one thing in the row
            that may ellipsise" — and it is the same order for the same reason:
            a truncated name is still legible, a truncated stack is a different
            number
Found       3 Sept, by the journey pass, immediately after giving the counted
            slab back its chevron. The chevron and its gap are 17 points and
            they came off the fact
Locked by   npm run check:ui — ui-journeys.mjs's clipped pass, at 120% text on
            all three nights. It found this one unprompted
Status      fixed in this commit
```

**Worth reading beside B41**, which is the other half of the same afternoon: B41
was the wrong sentence on the row, this is the right sentence with the wrong
thing yielding. One fix is per-screen and the other is in the component, and
that is the division the rule draws — the treatment is shared, the fact is the
screen's.

### B41 — the cashed-out slab on Count up said the cash-out twice and clipped it

```
Screen      E2 /count-up, the cashed-out slabs (their own group at the time)
Seen        "13:03 · out CHF2,120" beside the name, with the figure's tail cut
            off: 150 points of text in a 122-point box at 360 and 120% text,
            with the group's book kept in CHF. It clips at 393 too. The line is
            the fact that says what finished them, and what gets cut is money
Expected    a fact that fits. The board says which fact: on Tonight and on the
            cash-out picker it is `23:15 · out $2,120`, and on Count up it is
            `23:15` alone — this is the densest list in the app, three groups
            under a fixed 140-point balance card, and the cash-out figure is the
            one term already implied by the result at the right of the same slab
Found       3 Sept, by the currency pass, applying the mixed player list rule.
            The screen had been built with Tonight's fact on it, which is the
            same slab component and a different amount of room
Locked by   npm run check:ui — ui-currency.mjs, which walks the money screens
            with a three-letter symbol in front of every figure and fails on any
            line that carries money and does not fit. Putting `· out …` back
            takes it red at both widths
Status      fixed in this commit
```

**Same component, two facts, and the board is the thing that knows which.**
`FinishedSlab` takes the fact as a string precisely so the screen decides it:
the rule fixes the treatment, not the sentence. Copying Tonight's fact onto
Count up looked like consistency and was the fault.

⚠ **The fact grew two words on 6 September and the fix still holds.** With E2's
two finished groups merged into one ranked list there is no `CASHED OUT EARLIER`
heading left to carry the meaning, so the row reads `cashed out 10:45` rather
than `10:45` alone. What it still does not carry is the AMOUNT, which is the
whole of this entry: two words and a clock are about 100 points where
`13:03 · out CHF2,120` was 150, and `ui-currency.mjs` measures it on every run.
Putting `· out …` back takes it red exactly as before.

### B40 — Out of balance stated a gap its own two figures do not produce

```
Screen      E5 /settle-up, out of balance — the alert block
Seen        "OFF BY $20" over "$5,000 went in, $2,860 was counted out." The tag
            is right and the sentence is not: $5,000 is everything that went in,
            $2,860 is the final counts alone, and the $2,120 Dana cashed out at
            23:15 is on neither side of it. Read literally the sentence
            describes a $2,140 hole
Expected    two figures from the same side of the cash-outs, and a difference
            that is the tag. It is the one screen whose whole job is naming
            which money is missing
Found       2 Sept, reading the flow for the rework, and still there after the
            merge
Locked by   npm run check:ui — ui-journeys.mjs, "and the sentence names the same
            gap the tag does": it reads both figures out of the rendered
            sentence and asserts their difference is the figure in the tag above
            it. Putting the old pairing back takes it red at all three scales
Status      fixed in this commit
```

**This is the fault the balance block on E2 was rebuilt to remove**, a screen
later. `count-up.tsx` says it in its own header: *it used to read `COUNTED
$2,880 of $2,880` — the count against the chips still on the table. That is half
a sum.* E5 kept the half sum, on the screen where it does the most damage.

The fix is not new copy but a shared source: both figures now come from
`balanceCheck()`, which is what E2 states its equation from, so the two screens
cannot drift apart again.

### B38 — Count up hides half of what it has accounted for

```
Screen      E2 /count-up, the balance block's right-hand sum
Seen        "$2,120 cashed out · $2,…" — the line under ACCOUNTED FOR runs out
            of room and ellipsises the counted figure away. Measured in the
            browser: 192 points of text in a 139-point box, at 393, in ordinary
            dollars, on a $5,000 night. Not a large-text case and not a narrow
            device: it is the default frame on the reference phone
Expected    both halves of the sum readable. The block exists to state the whole
            equation — "a screen that only says BALANCED is not checkable" is
            the handoff's own sentence — and the half that gets clipped is the
            half saying WHAT has been accounted for
Found       2 Sept, measuring the flow for the rework. Two things hid it: the
            route pass opens /count-up cold, where nothing is counted and the
            line is short enough to fit; and the big-night pass could not see it
            at all — see B37
Locked by   npm run check:ui — ui-journeys.mjs, the new "clipped" pass over a
            line of words carrying money. It is red on the old build at all
            three scales and green after
Status      fixed in this commit
```

The half-block gives each figure about 123 points and this line has to carry two
of them plus their words. Both sub-lines are two-line boxes now, at a fixed
height, so the block still never changes size between counting, balanced and off
balance — which is the rule that matters here: entering a stack must not reflow
the list under the host's thumb.

`design/handoff-four-screens/` replaces this line with counts rather than
amounts (`3 counted · 3 cashed out`) and moves the money to a progress line.
That is the better answer and it is not this fix: it redraws the block, and a
bug on the current screen should not wait for a redesign.

### B37 — a line that is mostly words but carries money is checked by nobody

```
Screen      every screen. A hole in the check, not in a screen
Seen        ui-journeys.mjs runs two passes and B31 fell between them. The
            "wrapped" pass skips any run with more than 12 characters of
            non-money text, because that is prose and prose may wrap — the line
            in B31 has 22. The "clipped" pass only measures elements whose own
            text is a bare FIGURE: its pattern allows three non-digit characters
            either side, which is a currency symbol, not a sentence. So a line
            reading "$2,120 cashed out · $2,390 counted" is prose to the first
            and not a figure to the second, and hiding money in it costs nothing
Expected    money that is cut off is reported, whatever words sit around it
Found       2 Sept, working out which check would catch B31 and finding that
            none would
Locked by   itself. The new pass is the check, and B38 is the fault it was
            written against: red on the old build, green on the new one
Status      fixed in this commit
```

**This is the entry that matters of the two.** B38 is one line on one screen; B37
is the reason a green gate said nothing about it, and it would have said nothing
about the next one either. Every figure in this app is drawn beside a word
somewhere.

### B36 — the piggy bank's rule said $184 and the settlement handed it $200

```
Screen      E3 deductions, E6 the settled night, E4 settle up — three screens
            printing one figure two different ways
Seen        on any night with the rounding step on. `E2-rounding.md` rule 3
            snapped every STACK to the step; rule 5 sent the difference,
            Σ rounded − Σ raw, to the piggy bank. So the piggy-bank rule's
            total was 5% of the wins and the money the tin actually received
            was that plus the remainder, and nothing on any screen joined the
            two. On the four-screens sample night: $184 stated, $200 moved.
            The count was being rewritten to make it land, too, so the balance
            block on Count up was comparing money that went in against chips
            nobody had counted
Expected    one figure. Whatever a rule says it takes is what the transfer
            moves and what the record prints
Found       2 Sept, reading the four-screens handoff against the engine — the
            Results screen it draws has no rounding row, which left the gap
            with nowhere at all to be explained
Locked by   npm run check — stacks.test.ts, "never prints a figure another
            screen disagrees with", which asserts at every step that the rule's
            stated total, the collector's final position and the money
            transferred to them are the same number. Plus verify.ts's
            night.rounding.conserved: the moves must sum to zero, so no party
            can absorb a remainder ever again
Status      fixed by changing the rule, not the screens — the step now lands
            the POSITIONS, apportioned by largest remainder across every party
            at once so they still sum to zero. There is no remainder to place.
            design/handoff-four-screens/docs/rounding.md has the derivation
```

**The fix is a rule change and it costs something, which is the honest part.**
Positions must be multiples of the step and must sum to zero, so the collector
has to be one of the parties that moves — leave the tin out and the players
alone would have to sum to −$184, which is not a multiple of $10, and no set of
rounded figures can do it. The tin lands on $190 instead of $184. That trade is
the right way round: a few dollars moving is survivable, two screens disagreeing
is not, and it was the disagreement that produced this entry.

It also gives back the sentence the addendum overruled. *Rounding a count
invents or destroys money* — true, and now nothing rounds a count. `endedWith`
is what was counted, the balance check is exact, and a percentage rule charges a
percentage of what somebody actually won.

### B19 — the night's result hangs out of the player card, and the three figures were never spaced

```
Screen      H4 · T4 · /player, the summary card, once a player is cashed out
Seen        two faults, one drawn and one measured. The row put a fixed 22
            between the first two pairs and pushed the third to the edge, so at
            $500 · $2,120 · +$1,620 the gaps were 22 and 50 — the spacing was
            whatever the figures left over. And on a night in the millions the
            same row put "−$1.2M" at 233.9…330.8 inside a card that ends at
            324, at the reader's text cap: six points of the result outside its
            own card, and twelve at 30/800 before the size came down
Expected    three figures evenly spaced, all of them inside the card, at any
            amount the night can produce and at any text size the phone allows
Found       30 Aug, from the phone — reported as the spacing looking wrong,
            which is the same decision one amount earlier
Locked by   npm run check:ui — ui-journeys.mjs, the new "player card · counted
            out" stop: it cashes Petr out mid-night and measures his card at
            each of the three sizes of table, at 100% and at the text cap.
            Putting either half of the fix back takes it red — the old spacing
            with the new size, or the new spacing at the old 30/800. Plus
            ui-audit.mjs's PARAMS, which opens /player on the seeded night's
            cashed-out player so the three-up state is in the route pass at all
Status      fixed in this commit
```

**The spacing and the overflow are one decision at two amounts.** T4 draws the
row as a fixed 22 between the first two pairs and `margin-left: auto` on the
third. That hands every point of slack to one gap, so what the spacing *is*
depends on how wide the figures happen to be: at the drawn amounts it reads as
a row nobody composed, and at a night's real amounts the auto margin pushes the
result off the card. It is `space-between` with a floor of 8 now — equal gaps
that grow and shrink together, the last figure still ending at the card's edge
rather than past it, and the middle label centred over its own figure.

Spacing alone did not close it. Three figures at 30/800 are 284 points of the
288 a 360-wide phone has inside that card once `moneyMaxFontScale` has let them
grow, which leaves nothing to space them with; the three-up size is 28 now,
which is 14 points back. The two-up figure stays at the board's 32 — the three-up
one was already a different size, so the one that moved is the one that is never
seen beside its own twin. Both deviations are written where they are made:
`StatPair` in `player.tsx` and `statPairValueTight` in the tokens.

**Why nothing saw it.** Three gaps, and the first two are B14's, one route along:

- **The state was not reachable by any check.** `/player` opened bare says
  "Nobody by that name tonight", so the route pass measured one line of copy.
  It is in the audit's `PARAMS` map now, opened on Dana, whom the seeded night
  has already cashed out.
- **The journey never cashed anybody out.** B17's rewrite added Dana's card,
  which is the three-up state at the SEED's figures — $500, $2,120, +$1,620,
  small at every scale, because the rebuys never touch her. The night's own
  figures never reached this card. It now cashes Petr out mid-night for $100,
  which makes the result the whole of what he came in with: the widest of the
  three, at whatever size of table is being played.
- **And it took the text cap to show it.** At 100% the millions card is inside
  its box at either size and either spacing. B18's second pass is what turns
  this one red, which is the argument for that pass in one line.

### B18 — money grew with the phone's text setting; the cards did not

```
Screen      S1 session, T2 player (cashed out), E2 count-up, E2b stands,
            E5 settle-up, X1c settled, 1A/1B stats and games, the nights chart
Seen        two photographs from a real phone. Tonight read "$28,5…" where the
            table was $28,500. The player sheet of somebody who had cashed out
            read "IN FOR $1,500 · COUNTED $3,200 · +$1,7" with the third figure
            hanging off the side of its own card and the word NIGHT above it
            cut in half by the edge of the screen
Expected    the whole figure, or a k/M form of it, inside the card
Found       30 Aug, from the phone, against a run of check:ui that was clean
Locked by   npm run check:ui — ui-journeys.mjs measures every screen TWICE now,
            once at 100% and once at 120% text, and reports what only the
            second pass finds. Against the old build it reports 25 findings
            across the three scales; against the new one, nothing
Status      fixed in this commit
```

**The width was never the problem, and that is why nothing caught it.** Both
photographs are a 393-point phone — the card is 89.7% of the screen in each, and
393 is where a 20-point margin puts it. What was different was the TEXT: every
`Text` in react-native scales with the reader's system text size unless it is
told not to, and there was no `allowFontScaling` and no `maxFontSizeMultiplier`
anywhere in the thirty-seven screens. Meanwhile every card, gap and padding is a
fixed number of points off a board drawn at 402 × 874. The figures grew and the
boxes did not.

Rendering the seeded night at 393 with the font sizes multiplied by 1.2 —
nothing else changed — reproduces both photographs, down to which glyph the
ellipsis lands on.

**The thresholds had no margin to spend.** They had been measured to the point
at 100%, which is the one text size a browser ever renders:

| Slot | Held | Needed | Survived up to |
|---|---|---|---|
| Tonight's headline at 360 | 166 pt | 164 pt for `$99,999` | **101%** |
| The player card's three figures at 360 | 244 pt | 248 pt as drawn | **didn't** |

The player card's row is the second line of that table: it was already over its
own card at 360 at normal text size, before any of this. It had never been
measured, because every run of `ui-journeys.mjs` opened a SEATED player, whose
card carries two figures and an em dash. Three figures only appear once somebody
has cashed out — which is every player by the end of the night, and the card a
host looks at most.

Three things, then:

- **A cap.** `moneyMaxFontScale` in the tokens, spread onto a figure as
  `cappedFigure`, is 1.1 — a tenth is what the narrowest phone has room for, and
  the working is in the comment there. A cap rather than switching scaling off,
  because a reader who needs larger text should get it; the figure stops growing
  at the point where the card can still hold it whole.
- **Thresholds with room in them.** Tonight and Count up go from 100,000 to
  10,000, the two in-and-out lists from 100,000 to 10,000, the player card from
  10,000 to 1,000. The settled sheet's result, the two history headlines and the
  basis of a percentage take one for the first time.
- **A figure never shrinks.** `flexShrink: 0` on the result in four places. The
  name beside it may wrap and a label may ellipsise; a figure may not, and when
  both were allowed to give it was the figure that went — "−$150" came apart
  into "−" on one line and "$150" on the next.

**Why the check could not see it, and what it does now.** It measured at 100%
because that is what a browser does. It now measures every stop a second time
with every font size multiplied — padding, gaps and card widths left alone,
which is exactly what the phone does — and reports only what the second pass
adds. `maxFontSizeMultiplier` is native-only and react-native-web drops it, so a
capped figure would have looked broken at a size the device will never draw it
at; `cappedFigure` carries a `data-fontcap` beside the prop so the pass can
honour the cap. The two are one constant in the tokens for that reason.

**What is still open.** The cap is on the figures this pass measures, not on the
app. Nothing stops a screen that has not been through here from drawing a fixed
box around text that scales, and the general fix — one `Text` wrapper every
screen imports — is an app-wide sweep, which CLAUDE.md says runs alone with
nothing else in flight. It is not this commit.

### B17 — the big-night check had quietly been playing a night in the thousands

```
Screen      none — the check itself, ui-journeys.mjs
Seen        the run printed "every figure fits · 11 screens of a night in the
            millions" while the largest figure it had drawn all run was
            $14,900. Its rebuys were the digits 7000, 2500 and 900, typed on
            the keypad, and the note beside them said the keypad APPENDS them
            to the suggested buy-in — "so these land on top of it and come out
            in the millions, which is the point". The keypad replaces. It has
            replaced since `appendDigits` began resetting on the first key.
Expected    a night whose figures are the size the check exists to catch
Found       30 Aug, running the check and reading what it had drawn
Locked by   itself, now that the amounts are written out in full rather than
            described: SCALES in ui-journeys.mjs names the two nights, and each
            run prints what was on the table and the widest figure it drew, so
            a run that has stopped testing what it says it tests says so on its
            own last line
Status      fixed in this commit
```

**Nothing was broken. The check was passing over screens it never drew.** Every
seven-figure column this file was written to guard — the count-up card, the two
in-and-out lists, the results chips — went unmeasured from whenever that keypad
behaviour changed until today, under a green run each time, and B15 and B16
below are what was sitting behind it the whole while.

The lesson is the one in the comment rather than the code: **the note explained
the behaviour instead of stating the amounts.** `7000` meant a $5,007,000 rebuy
only if you believed the sentence next to it. The scales are written out now, in
dollars, and the run reports the table it actually played.

Three other things came out of the same look, and each was a hole of its own:

- The run started at `/session`, so `/` was never underneath it in history and
  `goBack` walked off the app. **My stats and Sessions had never been measured
  with a real night on them** — both draw a 40-point headline, the widest type
  in the app, off a total that grows with every night played. It now loads the
  club and crosses to Tonight as a route change rather than a second document
  load, which keeps the in-memory database and puts the club back under the run.
- The run counted every stack correctly first time. **E5, "It doesn't add up",
  had never been on screen** — the one screen that states two of the night's
  largest figures in a single sentence. Everyone is now counted with a hundred,
  which lands on E5 by design, and the run reads the difference off it.
- It ran at 393, the phone the boards were drawn at. **Every fault below is
  invisible at 393 and plain at 360**, which is the narrowest device in the
  matrix and the one the route pass has been running at since B3. This runs at
  360 now.

### B15 — Count up's total wrapped, and squeezed "ALL IN" into two characters

```
Screen      E2 count-up — the COUNTED card
Seen        at 360 on a table past six figures, "$2,352,880 of $2,352,880" did
            not fit the card's one line: the target dropped underneath the
            count and the label beside them broke into "ALL" over "IN". At
            $239M it is the same picture with wider figures. Nothing clipped —
            the box simply grew — so every check in ui-journeys.mjs passed over
            it, all three of which ask about width
Expected    one line, whatever the table is worth: 280 points inside the card
            at 360, less 12 of gap and 51 for "5 TO GO", is about 217, and the
            pair costs 195 at "$99,999 of $99,999" and 221 at six digits
Found       30 Aug, in the screenshots of the run B17 repaired
Locked by   npm run check:ui — ui-journeys.mjs, "wrapped", which is a fourth
            question the file now asks: a money slot may not fall onto a second
            line. Against the old build it reports the card at both the
            millions and the ceiling scale; against the new one, nothing
Status      fixed in this commit
```

Both figures take `formatToFit` at 100,000 — the same threshold S1's money card
uses, for the reason written there: abbreviating one of a pair and not the other
puts "$2.4M" beside "$2,352,880" in one card and reads as two scales rather than
two sums. **No precision is lost by it.** The exact difference is what this card
is for, and it is stated to the unit one screen along: a night that does not
balance says "OFF BY $2,352,380" on E5.

**Why nothing saw it.** The three checks in `ui-journeys.mjs` all measured
width — clipped, off-screen, out of its box — and a wrap is what happens when a
box is allowed to grow instead. A slot is told from a sentence by what is left
when the figures are removed: twelve characters or fewer ("of", "in · out",
"Rebuy") is a slot, and anything wordier is prose, which is allowed to wrap and
mostly mentions money.

### B16 — a result split down the middle on the two in-and-out lists

```
Screen      E5 settle-up (out of balance) and E2b stands — the counted rows
Seen        at 360 on a seven-figure night, "−$1,201,400" broke across two
            lines inside its own cell, and the line under the name went with
            it: "in $1,201,500 · out" over "$100". On E5 the row is tighter by
            an avatar and a chevron, so it went first
Expected    a figure on one line. A number split in half is the thing this
            app's format helpers exist to prevent — "−$1,201," over "400" is
            not a shorter way of writing −$1,201,400, it is two other numbers
Found       30 Aug, by the "wrapped" check above, on the first run that reached
            E5 at all
Locked by   npm run check:ui — ui-journeys.mjs, "wrapped". Against the old
            build E5 reports six findings at the ceiling scale and two at
            millions, and stands one; against the new one, nothing
Status      fixed in this commit
```

`ROW_FITS` is 100,000 on both screens, and it is E5's number on both: about 208
points are shared by the in-and-out line at 13/400 and the result at 18/700,
which holds "in $99,999 · out $99,999" beside "−$99,999" and does not hold six
digits. Stands is the roomier of the two and could have carried a higher one —
it takes E5's anyway, because they are the same six rows a host reads twice
within a minute, and a table that abbreviates on one and not the other reads as
a figure that changed rather than a column that is narrower.

### B14 — B3 again, on the share sheet, for a week after B3 was fixed

```
Screen      /share — the preset row, opened by tapping any figure on E3
            Deductions
Seen        at 360 the word "Custom" runs 257.69…320.97 inside a padding box
            that ends at 263.66…314.98: six points out of the left of its
            button and six out of the right, touching the rounded edge on both
            sides. Both themes. The captions — BY THE RULE, NOTHING, SET — sat
            on the ground below the chips rather than inside them.
Expected    the board's chip, the same object /log already uses: the figure
            over its caption, on a raised surface, choosing it swaps the fill
Found       29 Aug, reported from the phone
Locked by   npm run check:ui — ui-audit.mjs, "label-out-of-its-control", with
            /share now opened WITH ITS PARAMS (the new `PARAMS` map) so the row
            is on screen when the pass runs; and ui-journeys.mjs, which now
            taps a charge on Deductions and measures the sheet on a night in
            the millions
Status      fixed in this commit
```

**This is not a new bug. It is B3, in the second of the two places B3 lived.**
B3 rebuilt the chip in `log.tsx`, wrote down why, and left `share.tsx` on the
shape it had just replaced — same `Button variant="preset"`, same 24 points of
padding a side, same word coming out through both sides of its own button. The
measurement above is B3's measurement, to the hundredth of a point, on a
different route eight days later.

So the fix is not the chip a second time. The chip is now
`apps/mobile/src/components/Preset.tsx` and both screens draw it, which is the
only version of this fix that cannot half-land again. A copied component is a
bug with a delay fuse: `docs/screens.md` even recorded the divergence — *"/share
still has the older shape and the same 24"* — and recording it is not the same
as it being anybody's next job.

**Why nothing saw it.** `/share` has been in the audit's `ROUTES` since B2 put
it there, and the pass has been opening it at `/share` with no arguments the
whole time. The sheet needs to be told which rule and which person; without them
it renders its empty fallback — a titled sheet with no body — and every check
passes over it, because a sheet holding nothing holds nothing wrong. Seventeen
route-passes' worth of green over a screen whose body was never built.

Two things close it, and the first is the one that matters:

- `ui-audit.mjs` now carries a `PARAMS` map, and `/share` is opened at
  `?rule=kitchen&player=seed-lena` — the seeded night's own bill and somebody it
  charges. Against the old build the pass reports the finding twice, once per
  theme, at 360; against the new one, nothing. Any other screen that is nothing
  without its arguments gets a line in that map.
- `ui-journeys.mjs` now taps a charge on Deductions, which is how a host reaches
  this sheet, and measures it with the big night's figures on it. It is the only
  path to `/share` that has a real night behind it — the browser build keeps its
  database in memory, so no URL can carry one.

### B13 — the phone's own figures were filed under somebody out of the design

```
Screen      not one screen — home's "What you paid", E6's You row, G4 My stats,
            and every control useIsAdmin draws
Seen        the app opens with the host being Marek, a name out of the handoff's
            canonical night. Saying "this is me" on the roster changed the
            roster and nothing else: the night went on attributing the host's
            buy-ins and their result to the seeded guess, My stats stayed empty,
            and the host lost the write controls on their own live game
Expected    the host is themselves, by name; and saying so once moves whose
            figures are called yours on every table still running
Found       29 Aug, on the phone
Locked by   npm run check — hostSeat.test.ts, "never overwrites a name the host
            chose" and "never rewrites a night that is settled"
Status      fixed in this commit
```

Two halves, and the second is the one that had teeth.

The **name** was a seed problem. `sampleNight` has to stamp `meId` onto
somebody, and it stamped the canonical night's Marek — so a screen could be held
against the frame it was drawn from, which was worth doing and was never meant
to be the answer a person read. `hostSeat.ts` gives that seat the host's name
instead, keeping the id, and repairs the roster's copy of the row once. Keeping
the id is the whole trick: a fresh one would have stranded the club_member row
beside the night's and put two of the same person in the group.

The **standing** was a correctness problem. `useIsAdmin` asks whether the club's
admin *is* the night's `meId`, and `makeAdmin` only ever moved the first of the
two. So the one control in the app for saying who you are put the two answers
out of step, and out of step means not admin — the host tapped their own name
and the app stopped letting them record a buy-in. `makeAdmin` now moves both.

`CLAIM_LIVE_NIGHTS` stops at a settled night on purpose, the same line
`renamePlayerInPlay` draws: a result already filed under a seat stays filed
there. That is a real limit and not an oversight — a host who names themselves
after settling a night keeps that night's result on the old seat, and the honest
fix for it is the ledger's own, not a rewrite of the book.
### B5 — a night forgot the group's rounding the moment it was reloaded

```
Screen      not a screen — startNight, and every settlement figure downstream
Seen        a group that settles to tens opens a night; the night settles to
            tens until something reloads it from SQLite, and to whole dollars
            for ever afterwards. The server's copy said whole dollars from the
            start: `queueSessionOpen` has carried `roundingMode` since the
            server half landed and its only caller never passed it.
Expected    the night settles at what the group set, tonight and on next
            launch, on this phone and on the server's copy of it
Found       22 Aug, reading the INSERT while adding the stakes beside it
Locked by   nothing yet — see below
Status      fixed in this commit
```

M7 is explicit that rounding **changes computed amounts, not just formatting**,
so this is a money bug and not a display one. `startNight` put the mode on the
in-memory night and left it out of the row it wrote, and the mapper at the other
end reads `rounding_mode` off that row: correct all evening, wrong on the next
launch, and wrong on the server from the first second.

**Locked by nothing yet, and the field says so on purpose.** The three screen
tools cannot see it — nothing is cut off, no rule is broken, the screen is
right. What would see it is a test over `startNight` and `openNightById`
together, and there is no harness for either: they are the two functions in
`nightStore` that need a real `expo-sqlite`, and every test in `src/lib` today
is over a pure module. That harness is worth building and is a bigger job than
this fix.

### B4 — O1 shipped without the first row the board draws

```
Screen      O1 New session — /new-night, *The game*
Seen        four rows: Default buy-in, Currency, Start time, Money rules. The
            board draws Stakes first, "$5 / $5", with a chevron. Home told
            hosts "You'll set the buy-in and blinds once, here" and there was
            nowhere on the screen to set a blind.
Expected    the drawn row, reading the same three layers as the buy-in beside
            it — this game → last game → club default → app default
Found       22 Aug, checking the screen against the board
Locked by   npm run check:ui — ui-audit.mjs, "drawn-row-missing"
Status      fixed in this commit
```

The row was not forgotten. It was flagged out, in a comment on the exact line it
belonged on, because rev 18 § 5.2 adds `stakes { small, big }` and the straddle
to the Group and none of it was built: *"drawing the row against nothing would
be a control that forgets what you tell it."* That was the right call in the
moment and it is why this is a design bug rather than a careless one.

What made it a bug anyway is that the flag outlived its reason. The comment was
addressed to whoever built the group settings; nobody did, and meanwhile home
started promising the blinds could be set here. A flag is a note to a future
session, and a note nothing can read out loud is indistinguishable from a screen
that is simply wrong.

**Why nothing saw it.** Every check in this repo asks whether what is on the
screen is correct. The frame check measures the panel, the sheet pass measures
its height, the rule pass measures contrast and overflow — and a screen missing
a row passes all three, because everything still on it is perfectly correct. The
new `DRAWN` pass in `ui-audit.mjs` asks the other question: are the words the
board puts on this screen on it. Removing "Stakes" from O1 now takes it red at
both widths and both themes, which was checked by doing exactly that.

### B3 — "Custom" hangs out of both sides of its own button on the amount sheet

```
Screen      /log — the preset row on N5 buy-in, N6 rebuy
Seen        at 360 the word runs 257.7…321.0 inside a padding box that ends at
            263.7…315.0: six points out of the left of its button and six out
            of the right, touching the rounded edge on both sides. At 375 the
            same, smaller. The caption under it — STANDARD, X2, SET — sat on
            the ground below the chip rather than inside it, and the figure was
            17px where doc 10's type scale says 16.
Expected    the board's chip: one object, the figure over its caption, on a
            raised surface, and choosing it swaps the fill
Found       22 Aug, reported from the phone; measured at 360 and 375
Locked by   npm run check:ui — ui-audit.mjs, "label-out-of-its-control", and
            the route pass now runs at 360 as well as 393, which is the half of
            the lock that actually matters here
Status      fixed in this commit
```

Three faults, and the one that breaks the screen is **B2 again**. `Button` pads
24 a side, which is right for a button carrying a sentence and four times too
much for a third of a sheet: a slot at 360 is 101 wide, so 24 a side leaves 53
points for a word that needs 63. Same 24, same shape of failure, a different
screen — and it is fixed the same way B2 was: here, not in `Button`, where the
24 is correct for every other caller.

The other two came from the same decision. The row was a `Button` with a caption
printed underneath it, and the board draws no such thing: it draws one chip
holding the figure over its caption, on a raised surface, and choosing it swaps
the fill. Built as the board draws it, the caption is inside the chip, the
figure is at doc 10's 16, and there is no padding left to overflow.

**Why nothing saw it.** Two gaps, and both are now closed:

- `figure-out-of-its-box` — the check that caught B2 — only looks at FIGURES,
  because the doctrine it was written for is that a truncated number is a lie.
  "Custom" is a word, so the check skipped it. `label-out-of-its-control` asks
  the other question: does any label, figure or not, stay inside the padding box
  of the control drawn around it.
- The route pass only ever ran at 393, where "Custom" fitted **by half a point**.
  The note at the top of `ui-audit.mjs` already said what was wrong with that —
  "a figure that fits at 393 can still be cut at 375" — and left it to whoever
  remembered to export `UI_AUDIT_WIDTH`. Nobody did. It now runs at 360 too,
  every time, because a check that only goes red at a width it never runs at is
  not a lock.

Against the old build the new pass reports the finding twice, once per theme.
Against the new one, and across all 37 routes at both widths, zero.

### B2 — the "100s" chip is drawn outside its own box on Rounding

```
Screen      /rounding, the six-up chip row
Seen        the label 3.6 points wider than the chip holding it, both themes —
            a chip whose word touches its neighbour's
Expected    the label inside its box
Found       22 Aug, by ui-audit.mjs, the first time it ever ran on this screen
Locked by   npm run check:ui — ui-audit.mjs, "figure-out-of-its-box"
Status      fixed in this commit
```

`Button` pads 24 a side, which is right for a button with a sentence on it. This
row has six chips: at 393 a slot is about 52 wide, so 24 a side leaves 4 points
for a word that needs 38. Fixed in `rounding.tsx` rather than in `Button`,
because the 24 is correct for every other caller.

**The interesting part is not the bug, it is that it was invisible.** `/rounding`
and `/share` arrived with the rounding work on 20 August and were never added to
the audit's `ROUTES`. The sheet session added them to `SHEET_ROUTES` a day later
— so their heights were measured and nothing else about them was — and the audit
went on printing a clean pass over 35 of 37 screens, which looks exactly like a
clean pass over 37. Both are in `ROUTES` now, and the count at the top of
`docs/screens.md` is what catches the next one.

### B1 — sheets came up at heights nobody had chosen

```
Screen      all 21 sheets
Seen        some short, some tall; the tall ones with their own grabber and
            title behind the Dynamic Island
Expected    a top edge at the cap the boards draw — safe-area inset + 21,
            which is 80 on the reference phone
Found       21 Aug, testing on the phone
Locked by   ui-audit.mjs sheet pass — 21 sheets across 6 devices; and
            Sheet.geometry.test.ts, which pins both constants inside
            npm run check and reads them back out of the audit script so the
            tool and the app cannot drift apart in silence
Status      fixed in 1bf738f
```

This one is the worked example, and not because the fix was clever. It is
because of the sentence in its own commit message:

> AND A TEST, because the reason this survived is that nothing could see it.

Twenty-one screens were wrong, on every phone, from the beginning. Nobody was
careless. The fault was simply outside what anything ran — no test covered a
screen, and the browser reports no safe-area insets, so even the tools that did
exist measured the cap at 21 instead of 80 and passed. It took standing a fake
safe area up before the bug became visible at all.

Against the old build that new pass reports 52 findings. Against the new one,
zero. That is the difference between a fix and a fix that holds.

`docs/sheet-heights.md` has the full derivation, including the two places doc 15
disagrees with itself.
