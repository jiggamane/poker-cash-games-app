# The Poker Club

A home cash game's ledger: the host records every movement of money, the app
counts the table at the end, applies the group's rules, and says who pays whom.
Not a tournament app — no clock, no blinds, no eliminations.

## Branching — read this before the first commit

**`main` is the trunk.** This repo spent a week without one: ten threads each
built on their own branch off the same commit, none merged, and the default
branch stayed at a snapshot from days earlier. `docs/branches.md` is the record
of that and of what is still stranded.

So, every session:

```bash
# at the start — build on what shipped, not on an old snapshot
git fetch origin && git checkout -B <this session's branch> origin/main

# at the end, once `npm run check` passes
git checkout main && git pull && git merge --no-ff <branch> && git push origin main
```

Then say which commit is on `main`. Resolve conflicts rather than leaving them,
and say what was resolved. **Never leave the only copy of the work on a side
branch** — that is the failure this file exists to prevent.

**That merge is pre-authorised. Do not ask for permission to do it.** The owner
has given standing consent for this repository, and it holds for every session
and every task in a session — you do not need it repeated, and asking again is
itself the problem: work sitting on a branch waiting for someone to say yes is
exactly the week this file was written about. A session prompt that says to
develop on a named branch is telling you where to *work*, not withholding the
merge.

Two things still hold, and they are the whole of the condition:

- **`npm run check` passes first**, and `npm run check:ui` too if you touched
  `apps/mobile`, and `npm run db:verify` too if you touched `supabase/`. A red
  merge is worse than a stranded branch.
- **Push the branch as well as `main`.** It costs nothing and it is what makes
  the work recoverable if a merge ever goes wrong.

Merge anything you would have shipped: finished work, a fix, a doc. If a change
is genuinely a question rather than an answer — a spike, an approach you would
not defend — say so and leave it on the branch. That judgement is yours, and it
is the only case where the merge waits.

### Two sessions must not open the same file

The stranded-branch problem is solved. This is the one that replaced it, and it
is why fixes have been disappearing.

On 20 August eight sessions ran in parallel off the same commit. Three of them
edited `deductions.tsx`. Two each edited `log.tsx`, `session.tsx`,
`money-rules.tsx`, `new-night.tsx`, `seat.tsx` and `player.tsx`. Every one of
those merges then had to be adjudicated by hand — whose version of the screen
survives — and the merge commit for `38d02e9` is three paragraphs of exactly
that.

**A conflict resolution is a coin toss between two correct fixes.** Branch B
forked before branch A's fix landed. B wins its region of the file, and A's fix
is gone. Nothing broke, nobody was careless, the tests still pass, and the bug is
back on the phone. That is the whole mechanism, and it will keep producing "I
fixed that last week" for as long as parallel sessions share files.

So:

- **Parallel sessions are fine only on disjoint files.** Decide the split before
  starting them, by screen — one session owns `deductions.tsx`, and no other
  session opens it that day.
- **A shared component is a shared file.** `Sheet.tsx`, `Button.tsx`,
  `RuleList.tsx`, `tokens.ts` are touched from everywhere. Anything app-wide —
  a sweep over every sheet, a token change — runs **alone**, with nothing else
  in flight.
- **When in doubt, run them one after another.** Two sessions in sequence cost
  an hour. One silently reverted fix costs the next three sessions, and it is
  found by scanning the app on a phone rather than by a red check.

If you do hit a conflict in a screen, `docs/bugs.md` is the thing to read before
resolving it: an entry there tells you that the side you are about to discard
was a deliberate fix for a named fault, which the diff alone will not.

## Keep replies short

Report in a few lines: what changed, what the checks said, what is left open.
The reasoning belongs in the code comments, the bug log and `docs/screens.md` —
those are read later, by somebody who needs them. A chat message is read once.

Long is the default and it has to be resisted deliberately: a paragraph per
command turns a session into something nobody finishes reading, which is how a
real flag — an invented string, a screen not yet seen on a phone — gets missed
in the middle of it. Say those plainly and stop.

## Checks

```bash
npm run check      # typecheck + the money tests. Both must pass before a merge.
npm run check:ui   # the screens: every route against the handoff's rules, all 24
                   # sheets across six devices, and a big night played through
                   # checking no figure is cut off. Run it before a merge if you
                   # touched apps/mobile. Needs Playwright.
npm run db:verify  # applies every migration to a throwaway Postgres and asserts
                   # the money invariants. Run it if you touched supabase/.
npm run odds:verify # the odds calculator's engine against the facts about poker:
                   # all 133,784,560 seven-card hands against the published counts
                   # and against a second, slow ranking of every one of them; about
                   # a minute. Run it if you touched packages/core/src/odds.
```

`check` is seconds and is for every commit. `check:ui` builds the app and drives
a browser, so it is a minute or two and is for the merge. They are deliberately
two names: folding them into one would make the fast one slow enough to start
being skipped, and the fast one is the one that runs constantly.

**A screen bug that neither of them can see is not finished being fixed.** The
tools existed and ran only when somebody remembered, and twenty-one sheets were
wrong on every phone from the first day until the 21st. Write the bug in
`docs/bugs.md` before fixing it, and name the check that now goes red if it
comes back. `docs/screens.md` is the ledger of which screens are watched by
what, and which have been held against their boards.

## What the design says, and where

`design/handoff-rev18/` is the current handoff — rev 18, cut 19 August — and it
wins over anything older, `design/handoff-2026-08-13/` (rev 14) included. Start
at its `START-HERE.md`, then `docs/CHANGELOG.md`, which is cumulative and names
what each revision supersedes.

**Eight partial cuts sit on top of it**, each superseding rev 18 only where it
speaks and nowhere else. Everything rev 18 says about every other screen still
stands. Read them newest first:

- **`design/handoff-game-admin/`, cut 26 September — start here.** Running the
  game: who can take one, **passing it to a person from the Table admin drawer**
  (the receiver does nothing — it arrives as a card), the role line every phone
  reads under Tonight's title (*You're recording · started 20:05* / *Watching ·
  Lena is recording* / *Watching · passed to Lena at 23:10*), the late-changes
  review restyled, GR4's *Who can run a game* filter, and the membership gates
  on opening a game. It speaks on Tonight, the pass sheet, the announcement,
  `/late-changes`, `/players`, `/watch` and O1's gate, and nowhere else. The
  server side is `0020_pass_to_a_person.sql`; the 0016 code sheets are gone.
  **It names the tiers Free / Regular / Full, and so does the server**
  (`0022_tier_names.sql` renamed 0018's pro and club to `full`): one set of
  names everywhere. ⚠ The repo said that from 27 October; the LIVE project got
  0021 and 0022 only on 29 November, with `0031` closing 0021's internals
  (B108, B113) — run `supabase/state-check.sql` before believing a migration
  is on the real project. Regular has one host night a billing period,
  counted on the server and checked inside `pass_night` and on opening a night
  (`0021_membership.sql`). `apps/mobile/src/lib/membership.ts` is still the one seam
  every screen reads, fed by `membershipStore.ts` from `my_membership()` and
  `roster_membership()`; with no answer it still says Full and `known: false`.
  **Owner, 26 September: Free / Regular / Full are the names**, and the admin
  sees each person's tier on the pass sheet at the moment of passing — nowhere
  else. Not yet seen on a phone with a Regular on it (`docs/screens.md`). Its
  `README.md` § 7 lists fourteen strings marked UNSURE; `docs/screens.md` has
  the seven places the app departs from it and why.

- **`design/handoff-game-settings/`, cut 10 September.** O1 New
  session, and the sheet behind it. **The settings collapse and the seating
  leads:** the five rows of *The game* are one reviewable line with a *Change*
  pill, and everything they held is edited in one card on **O1d Game details** —
  which retires the four settings sheets that used to be a step each. The
  seating is the body of the sheet: a row per seated player with the buy-in
  typed in place, the rest of the group as a two-column grid of one-tap adds.
  It speaks about that one screen and no other. `docs/screens.md` has the six
  places the app departs from it and why, and the argument for `BEHIND` in
  `ui-audit.mjs`, the map that holds a row moved behind a control — which since
  15 September also re-runs the money-field pass on what it opened.

- **`design/handoff-session-views/`, cut 9 September.** The past
  session (`/settled`, and `/watch` reading the same night), and nothing else on
  any screen. **One player list read three ways** — Final detailed, Final
  grouped, On table — behind a dropdown control in the meta line, with the block
  under the table changing with it (`DEDUCTIONS` or `CHIPS`) and the footer
  button with that. **No rules between rows and no chevrons:** separation is the
  60-point row alone, which is the cut's central point about the version it
  replaces. It supersedes the score-breakdown cut below on those two screens and
  leaves it standing on `/stats` and `/games`. `docs/screens.md` has the five
  places the app departs from it and why.

- **`design/handoff-count-up-header/`, cut 6 September — start here.** The block
  at the top of E2 Count up, and nothing else on that screen or any other. The
  two-column card is retired: **the signed gap is the headline**, fluid from 38
  points to a 24 floor, with the percentage beside it and the two sums in full
  underneath at text size, so nothing in it can truncate at any digit count. No
  eyebrow and no verdict strip. Counting a stack animates it into its rank slot.
  ⚠ **It calls itself rev 18 and numbers its changes S108–S114, which collide
  with the repository's rev 18** — cite either by date. Its `START-HERE.md` has
  the collision and the two places the app deviates from it on purpose.
- **`design/handoff-game-end/`, cut 6 September.** The end of the night as three
  surfaces and one sheet — 1a Settled night, 2a Who pays whom, the Rounding
  sheet. **It drops `Full ledger` and `/ledger` with it**, by name: *"Do not
  build it, do not link to it."* The four columns that screen drew are the terms
  line under each name on `/settled`, which can say what the table never could —
  a player who owes a share of the bill and paid it at the counter reads `bill 50
  +100 back`, two terms, never netted. `Left to move` and the status pill are one
  `paymentProgress` call across both screens, which is the cut's own rule.
  ⚠ **This bullet was missing until 16 September, and the list said seven while
  listing six.** That is why the two lines below went on describing `/ledger` as
  a screen for ten days after `0e6667f` deleted it — a cut nobody cited cannot
  correct anything, and the file said out loud that one was missing.
- **`design/handoff-count-up-to-settled/`, cut 1 September.** The
  ending flow as one thing: E2 counts, E4 agrees the transfers, E6 reads the
  night back. It decides two things and carries the other two docs forward
  unchanged. **E6's row states the night's terms under the name** — `game
  +$1,620 · food −$54 · piggy −$23` — with `7e`, the four-column table, kept
  behind *Full ledger*. ⚠ **That half is superseded: the 6 September game-end
  cut above drops `Full ledger` and `/ledger`**, and the terms line is the whole
  of it now. **Settled players are grouped, muted and signed** on Tonight and on
  E2 alike, because the right-hand column changes meaning between an active row
  and a settled one and nothing else on the row said so. Its `docs/03` and
  `docs/04` are byte-identical to the E2 cut's two docs; where it and an older
  cut disagree about a screen it speaks on, this one wins.
- **`design/handoff-E6/`, cut 30–31 August, and the rev-18 E6 frame on top of
  it.** The settled night, rebuilt from the frame the owner pointed at: the
  three-figure summary, the formula line, the rule outcomes at the foot. Its
  columns layout was `/ledger`, and `/ledger` is dropped — those four columns are
  the terms line under each name on `/settled`. Its receipt rows are still what
  the player card draws. `docs/screens.md` records where this and the 1 September
  cut disagree — one place, about a term of `$0` — and that it is unanswered.
- **`design/handoff-E2/`, cut 30–31 August.** The status block on E2 Count up,
  which it replaces with the whole equation — bought in against cashed out plus
  counted — and the rounding step, which E2 owns. Its logic doc is the
  behaviour, its board is the layout, and layout **2a** with colour option
  **2f** is the one that was built.

`docs/screens.md` records, per screen, what each cut left open and what was
decided against a doc rather than by one — read it before reopening any of
these three screens.

**Where a board and a spec disagree, the spec wins on behaviour and the board
wins on layout.** Three files govern every screen:

- **`docs/09-navigation.md`** — a screen is either PUSHED (Chrome A: round back
  button, and *nothing at all* in the top-right corner) or a SHEET (Chrome B:
  grabber, close, swipe down). If it ends with a Save, an Add or a confirm it is
  a sheet; if it is a place you can stay in it is a push. The two vocabularies
  must never mix: which one is on screen is the only thing telling a person
  whether to swipe or tap back. A multi-step flow REPLACES ONE SHEET'S CONTENT
  and keeps one close; a sheet never pushes.
- **`docs/15-screen-geometry.md`** — the frame, the sheet object, the gaps and
  the surfaces. Everything else assumes it.
- **`docs/08-tonight-home.md`** — the live session screen, in full.

`boards/` holds the six boards, and they are the pixel source: every dimension,
weight and colour is inline on the element. Copy them; do not re-derive them.
`boards/Journey Map 5 - Flow logic.dc.html` is the journey map — read it before
wiring any navigation. `reference/screens-*.html` are the older per-set build
references and lose to the boards where they disagree.

**Copy is final.** Every label was written deliberately, several of them to
defuse an argument at a table. If a string is missing for a state that is not
drawn, flag it rather than inventing one.

## Money

`packages/core` is the only place arithmetic happens. A screen that adds up its
own column is a second, untested implementation of the same sum — read the
figure off the engine instead, and if it looks wrong, fix the engine, which has
tests. `canonical-night.test.ts` asserts the handoff's canonical night to the
dollar, and the app is seeded with that same night so a screen can be held
against the frame it was drawn from.

Amounts are integers in minor units. `Money` refuses anything fractional.

## The app

Expo SDK 58, pinned to what Expo Go supports — see `apps/mobile/AGENTS.md`
before touching a dependency. The ledger is append-only: corrections and voids
are new rows, never edits.

**This line said 54 until 8 September, three SDKs after the app moved, and 57
until 26 October, four days after Expo Go 58 reached the App Store.** It is
the exact fault `AGENTS.md` was rewritten to name — a pin that has fallen behind
Expo Go reads like a pin that is protecting something, and the cost of being
behind is silent, because an `exposdk:` mismatch is refused with nothing on the
screen. The version lives in `AGENTS.md` and in the `exposdk:` literal in
`apps/mobile/app.config.js`; both move in the same commit, and this sentence
moves with them.

⚠ `app.json` HAS NO `sdkVersion` FIELD, so the runtime version a publish stamps
comes from the fallback in that literal — `out.sdkVersion ?? '58.0.0'` — and not
from the config. It is correct today (Expo Go 58.0.5, in the App Store since 22
October, asks for `exposdk:58.0.0`, and the literal moved to it on 26 October) and it is held up by
one hard-coded string rather than by the field it appears to read. **Open:** put
`sdkVersion` in `app.json` so the two cannot disagree, or say in the config why
it is deliberately absent.
