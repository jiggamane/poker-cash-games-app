# The screen ledger

Thirty-nine screens. This says, for each one, what is watching it and whether
anybody has held it against the board it was drawn from.

The point is to turn *"the app has bugs"* — which is not a thing anybody can
finish — into *"nine conformed, twenty-eight to go"*, which is. A count that
goes up is worth more here than a plan, because the failure this project keeps
hitting is not bad work, it is work being redone.

## How to read it

**Chrome** is from `docs/09-navigation.md`: a screen is either PUSHED (round
back button, nothing at all top-right) or a SHEET (grabber, close, swipe down).
The two vocabularies must never mix — which one is on screen is the only thing
telling a person whether to swipe or tap back. The column is generated from the
audit's own `SHEET_ROUTES`, so it is what the app actually does, not what was
intended.

The three check columns are what runs in `npm run check:ui`:

- **Rules** — `ui-audit.mjs` pass 1. Every route in both themes, at 393 and at
  360: the surface ladder, the contrast floor, what may scroll, what may break
  mid-word, and whether a label stays inside the control drawn around it. The
  narrow width is there because B3 fitted its button at 393 by half a point and
  hung out of both sides of it at 360. It also holds a screen to the rows its
  board draws — see **Drawn rows** below.
- **Sheet** — `ui-audit.mjs` pass 2. The 24 sheets across six devices — four
  iPhones and two Androids — against the height cap. Only sheets have one.
- **Night** — `ui-journeys.mjs`. A whole night played through, checking no
  figure is cut off, outside its card, off the phone, or broken across two
  lines. Only reaches the twenty stops a night actually produces, which is the
  point: those are the ones no URL opens and the ones a host stares at for ten
  minutes. It runs at 360, the narrowest device in the matrix — B15 and B16 both
  fit at 393 and wrapped at 360 — and it plays the night at three sizes of
  table: **thousands**, which proves nothing is abbreviated that had room to be
  exact; **millions**, which is what breaks the columns; and **ceiling**, nine
  digits, which is all the keypad will take. Each run prints what was on the
  table and the widest figure it drew, because B17 was a run that had stopped
  testing what it said it tested and said so nowhere.

  **Every stop is measured twice** — at 100% and at 120% text — because a
  browser only ever renders the first and a phone is usually not on it. B18 is
  what that missed: figures that scale with the reader's text setting inside
  cards that are a fixed number of points off a board. A figure that declares a
  cap (`cappedFigure` in the tokens) is strained only as far as its cap, so the
  pass measures what the device will actually draw.

**Conformed** is the one no script can fill in. It means somebody opened
`docs/screen-specs/`, found this screen, and held the built thing against the
drawn thing with `ui-check.mjs` — every padding, gap, size, weight and radius.
Tick it only when that has been done, and put the commit next to it in the notes
below if it is worth remembering.

A ticked check column does not imply a ticked Conformed box. The scripts prove a
screen obeys the stated rules; only the board says whether it is the screen that
was drawn.

## The rule that makes this worth keeping

**Do not reopen a conformed screen casually.** If a change has to touch one,
re-run `check:ui` and re-hold it against its board before the merge. A ledger
whose ticks are not re-earned is worse than no ledger, because it says a screen
is settled when it is not.

| Screen | Chrome | Rules | Sheet | Night | Conformed |
|---|---|:--:|:--:|:--:|:--:|
| `/` | push | ✓ | — | — | ☐ |
| `/auth-callback` | push | ✓ | — | — | ☐ |
| `/booster` | sheet | ✓ | ✓ | — | ☐ |
| `/boosters` | push | ✓ | — | — | ☐ |
| `/bill` | sheet | ✓ | ✓ | — | ☐ |
| `/bill-rules` | sheet | ✓ | ✓ | — | ☐ |
| `/claim` | push | ✓ | — | — | ☐ |
| `/club-rules` | push | ✓ | — | — | ☐ |
| `/count-up` | push | ✓ | — | ✓ | ☐ |
| `/deductions` | push | ✓ | — | ✓ | ☐ |
| `/end-time` | sheet | ✓ | ✓ | ✓ | ☐ |
| `/entry` | sheet | ✓ | ✓ | ✓ | ☐ |
| `/games` | push | ✓ | — | ✓ | ☐ |
| `/groups` | push | ✓ | — | — | ☐ |
| `/hand-over` | sheet | ✓ | ✓ | — | ☐ |
| `/house-rules` | sheet | ✓ | ✓ | — | ☐ |
| `/invite` | sheet | ✓ | ✓ | — | ☐ |
| `/late-changes` | sheet | ✓ | ✓ | — | ☐ |
| `/log` | sheet | ✓ | ✓ | — | ☐ |
| `/member` | sheet | ✓ | ✓ | — | ☐ |
| `/money-rules` | sheet | ✓ | ✓ | — | ☐ |
| `/new-group` | sheet | ✓ | ✓ | — | ☐ |
| `/new-night` | sheet | ✓ | ✓ | — | ☐ |
| `/nudge` | sheet | ✓ | ✓ | ✓ | ☐ |
| `/odds` | push | ✓ | — | — | ☐ |
| `/pass-game` | sheet | ✓ | ✓ | — | ☐ |
| `/payments` | push | ✓ | — | ✓ | ☐ |
| `/pick` | sheet | ✓ | ✓ | — | ☐ |
| `/pick-tool` | sheet | ✓ | ✓ | — | ☐ |
| `/piggy-bank-rules` | sheet | ✓ | ✓ | — | ☐ |
| `/player` | sheet | ✓ | ✓ | ✓ | ☐ |
| `/players` | push | ✓ | — | — | ☐ |
| `/rounding` | sheet | ✓ | ✓ | — | ☐ |
| `/rule` | sheet | ✓ | ✓ | — | ☐ |
| `/rules` | push | ✓ | — | — | ☐ |
| `/run-out` | push | ✓ | — | — | ☐ |
| `/rule` | sheet | ✓ | ✓ | — | ☐ |
| `/seat` | sheet | ✓ | ✓ | — | ☐ |
| `/session` | push | ✓ | — | ✓ | ☐ |
| `/settings` | push | ✓ | — | — | ☐ |
| `/settle-up` | push | ✓ | — | ✓ | ☐ |
| `/settled` | push | ✓ | — | ✓ | ☐ |
| `/situation` | sheet | ✓ | ✓ | — | ☐ |
| `/share` | sheet | ✓ | ✓ | ✓ | ☐ |
| `/sign-in` | sheet | ✓ | ✓ | — | ☐ |
| `/spend` | sheet | ✓ | ✓ | ✓ | ☐ |
| `/stats` | push | ✓ | — | ✓ | ☐ |
| `/table-rules` | sheet | ✓ | ✓ | — | ☐ |
| `/tools` | push | ✓ | — | — | ☐ |
| `/watch` | push | ✓ | — | — | ☐ |

**47 screens · 47 under the rule pass · 28 under the sheet pass · 13 under a big
night · 0 conformed.** (`/boosters` and `/booster` added 9 November, and
`/pick-tool` the same day.) (The three rulings screens and the odds calculator were
added to this table on 24 October; the count had stood at 39 since before the
rulings merge, and the rows are `ROUTES` and `SHEET_ROUTES` in `ui-audit.mjs`.)

**Running the game — `design/handoff-game-admin/`, cut 26 September, built the
same day.** Tonight, `/pass-game`, `/late-changes`, `/players`, `/watch`, home's
card and O1's gate. Every string on those screens that this cut speaks to is
the board's now, except the ones listed here. **Nothing below has been seen on
two phones**: the server half is proved by `supabase/test/13_pass_to_a_person.sql`
and the phone's by `handover.test.ts` and `membership.test.ts`, and the cold
screens by `check:ui` — a game actually crossing a table has not been watched.

*What the app does that the board does not say, and why:*

1. **Money rules stays in the drawer.** The README's § 6 takes it out ("board T3
   wins over the brief"). Kept: the board wins on layout and the spec on
   behaviour, and `09-navigation.md` says O4 opens "from O1, or Tonight" — with
   no other control on Tonight, taking the row out makes a rule agreed before
   the night impossible to change during it. The rows read Seat · Cash out ·
   Money rules · **Pass the game** · End, with Pass directly above End as drawn,
   and the collapsed hint is the board's *seat · cash out · pass · end*.
2. **They, not she.** States 7 and 8 read "It opens on her phone the next time
   she looks" and "Every entry she makes shows here as she makes it"; the pass
   confirm reads "It arrives on his phone and he records from then". The app
   does not know anybody's pronouns and will not guess them from a name, so all
   three say *they*.
3. **The watcher's band is X1's line, not 2b's.** 2b draws "Marek admins the
   game" (UNSURE) where 20b draws "Read-only. Only Lena can write to the ledger."
   for the same state. The decided line is used on both; the UNSURE one is not
   on any screen.
4. **Invite from the pass sheet swaps the sheet, it does not nest.** "Invite
   replaces the sheet's content with GR6 and keeps the close": GR6 is C3
   (`/invite`) in this app, its own sheet, so the pass sheet is replaced by it
   (`router.replace`) — one sheet on screen, one close, and a sheet never
   pushes. Coming back is reopening Pass the game from the drawer.
5. **The announcement is on Tonight and on home only.** The board says "above
   the Settings pill on any other screen"; only home has a Settings pill, so
   only home carries it away from the table. And **the system notification for
   a closed app (9b) is not built** — `expo-notifications` is not a dependency,
   and adding one is `apps/mobile/AGENTS.md`'s decision, not this cut's. A game
   passed to a closed app arrives on the next open, as a card.
6. **`/late-changes`' primary is disabled at zero ticked**, as the board says,
   which means a night cannot leave every change out in one tap; it used to
   offer *Leave them out*. Ticking some and adding leaves the rest LEFT OUT.
   Rows the phone cannot carry (a setting, a rule) keep the earlier invented
   sub-line *"a setting · redo it by hand if it is wanted"* and cannot be ticked.
7. **GR4's meta line stays the count.** Frame 18 shows "Everyone who has ever
   sat at this table" under the title; the cut speaks about the filter and the
   groups, and the line under the title was never mentioned, so the app keeps
   *N on the roster · k invited*. The add-a-name field is the admin's alone now
   (19 is read-only), which it was not before.

*The seam, and the two vocabularies — joined 26 October.* `membership.ts`
answered Full for everybody — rev 18 § 4's "build none of it, keep one policy
seam" — until the owner joined the two vocabularies: **pro and club are Full;
Regular is a plan of its own with one host night a billing period, counted on
the server** — and on 27 October made them one: `0022_tier_names.sql` renamed
pro and club to `full`, so the server stores free / regular / full and nothing
anywhere says pro or club. `0021_membership.sql` is the join — `my_membership()` and
`roster_membership(ids, night)` answer by seat, `pass_night` refuses Free and a
Regular whose night is spent (and spends it as the game moves), and a trigger
on `session` does the same for the phone opening a night — and
`membershipStore.ts` feeds those answers into the seam (`setMemberships`), so
the pass sheet's *Can't take it tonight* rows, the confirm (4), the nobody state
(5), GR4's *Watch only*, home's lapsed line (16) and O1's gates (13–15) are all
reachable now, on the host's phone and on the phone recording tonight. A member
reading GR4 gets no rows from the server and still sees the placeholder, by
design: nobody but the phone passing the game sees a tier. **Nothing of this has
been seen on a phone with a Regular on it** — `14_membership.sql` proves the
server and `membership.test.ts` the seam. `docs/design-request-game-admin.md`
is the prompt re-issued against Pro / Club on 26 September; the boards that
came back answered the 25 September version, which is the one built.

*What the join decided without a board, and should be checked:* the billing
period is the person's own month from the day their Regular started (a store
subscription, Stage 4, will push `ends_at` and not move the anchor); a Regular
may start a group, because `can_start_group()` reads "any plan" and a Regular
has one night to open in it; a host whose plan lapsed cannot open a NEW night
on the server (state 16's gate, now with a floor under it), and a night the
phone opened anyway stays on the phone with the sync sentence below.

*The owner's call, 26 September: **Free / Regular / Full are the names**, and
the admin sees each person's tier on the pass sheet at the moment of passing.*
The sub-line leads with it — *Full · at the table*, *Regular · at the table ·
uses their one host night*, *Regular · host night used · back on 1 Oct*, *Free ·
can't run a game* (`passLine` in `membership.ts`, tested). **Only there**: GR4's
view still never prints a tier, and no phone but the one passing sees one. It
is drawn only when the seam has a real answer — `Membership.known` — so today
every row still reads the board's *At the table · can take it any night*,
because printing "Full" beside everybody on the strength of a placeholder would
tell the admin something untrue about their friends. (How 0018's pro / club
became these three was open here until 26 October; it is answered above.) The
other session's draft
boards on `claude/multi-admin-game-access-cpwbpw` (`design/board-game-admin/`)
drew Pro / Club / Free names on both screens; they are superseded by this call
and were never merged.

*Strings the board marks UNSURE, all on screen as written:* "Pass the game" ·
"uses their one host night" · "Used tonight" · the Ask share text · "Until then
nothing new is recorded." · the 12b sub-line · "Tick all" / "Untick all" ·
Full's "you run games as often as you like" · "YOURS" · "Wait for 1 October"
(drawn as *Wait for {date}*) · GR4's section names · "Marek passed the game to
Lena" as a feed row. Not on screen: "Marek admins the game" (3 above) and
"Your Full ended on 25 Sep · renew to open one" — home draws *Your membership
ended · renew to open one*, because the seam has no date to give and no tier
name to print; both wait on the seam.

*Strings that are mine, none drawn:* `pass_night`'s two refusals, seen only
when the sheet's list was stale — *That person is on Free and can’t run a game.*
and *That person has used their host night. It comes back on 15 Nov.*; the sync
sentence for a night the server would not open — *This account can’t open a
game on the server right now — no plan, or the host night is used. The night is
safe on this phone and goes up once it can.* (`sync.ts`, `isHostNightGate`);
the card's title when the other phone has
no seat in the group ("The game was passed to you" / "The game was taken
back"); "Another phone is recording" where the recorder has no name; "From
other phones" on `/late-changes` when changes came from more than one; "From
another phone" when the phone has no name; a take-back the server refuses is
shown as the server's sentence in the band; the *Tonight's book* sentence in
Settings, which survives from 23 September because nothing draws what became
of the changes a phone made after the game moved. `/hand-over` (GR9, the club's
admin) is untouched: it moves the group, not tonight, and the cut does not
speak on it.

*What the role line does at 360.* § 4 measures the longest line at ~244 points
in 272; the app draws the line as a row whose name is the one part that shrinks
(`ellipsizeMode` tail on the name alone), so the first word and the time never
truncate and the line never wraps. `check:ui` holds "You’re recording" on the
cold screen at 360; a 13-character name has not been measured.

**`/sign-in` lost its code field on 20 September — B88, and its copy is
invented like `/auth-callback`'s.** The *Check your email* stage held a six-digit
field and said "a link and a six-digit code are on their way"; no code has ever
been sent, because `{{ .Token }}` only reaches the mail once custom SMTP is on
and the template in the dashboard has been replaced by hand, and neither has
happened. The stage is now about the link alone: what to do if the button in
the mail is dead (paste the address printed under it — the one fallback that is
in the stock template too), a *Send another link* primary that counts down
Supabase's 60-second floor rather than letting a host meet a 429, and the
*Redirects to* note B86 put on every build, which with the link as the only way
in is the whole diagnosis of an allow-list miss. **No board draws a sign-in**,
so every string on both stages is invented; that is flagged here rather than
passed off. `docs/bugs.md` B87 has the argument, and `authLink.test.ts` is what
goes red if a code field comes back.

**`/auth-callback` is new on 9 September and is drawn by no board** — B66. It is
where the sign-in link lands, and it had no screen at all until then: the
redirect had been pointing at a route `app/` did not answer to, so a working
link opened the app onto expo-router's *Unmatched Route* page. It takes
`/claim`'s classification and `/claim`'s measurements — the two screens a link
lands on cold, with no chrome of either kind — because there is no board for
either of them and inventing a second look for the same object is how two
screens that should be identical stop being identical. Its copy is invented, and
that is flagged here rather than passed off: nothing in any handoff draws a
sign-in, and there was no string to reach for.

**`/settled` gained one block on 7 September that no screen check can see, and
it is flagged here rather than left to be found.** The *Did not check out* alert
draws only when `night.verification.ok` is false — a night whose arithmetic
failed its own re-derivation at close (B54). The copy and the behaviour are
`docs/verification.md`'s, not invented. `ui-audit` and `ui-journeys` both walk a
night that passes, so neither has ever drawn the block; what is locked is the
arithmetic behind it, in `closing.test.ts`. Seeing it needs a night corrupted on
purpose, which nothing seeds.

**`/stands` came out of this table on 6 September, having been deleted on the
5th** — the row outlived the screen, so every count above it had been one high
for a day and the tally said 38 where `ui-audit.mjs` was walking 36. That is the
exact fault the "A coverage hole this file found" section below is about, in the
other direction: a ledger claiming a screen it does not have is as wrong as one
missing a screen it does. **The counts and the audit's `ROUTES` are now derivable
from each other — if they disagree, one of them is lying.**

`/ledger` was the thirty-eighth, added 1 September and **deleted 6 September**:
`design/handoff-game-end/` drops *Full ledger* by name — *"do not build it, do
not link to it"* — because everything it carried now reads on one line under
each player's name on Final. It came off the route pass with the screen; the
night pass, which used to open it by tapping the button, counts the terms on the
row instead. See the note on the two game-end screens below for what the line
does that the columns could not.

`/games` and `/stats` joined the last of those on 30 August. They are where a
night's figures live once the evening is over, and the run had never reached
them: it started at `/session`, so the club was not underneath it in history and
there was no way back out to them. See B17.

That last zero is honest rather than pessimistic. Screens have been held against
their boards — `2e687a9` did a pass over the whole app — but it was never
recorded per screen, so there is no way to tell which of the thirty-seven it
actually settled. Ticking them off from here is cheaper than trusting a memory
of it.

## Drawn rows

`ui-audit.mjs` carries a `DRAWN` map: route → the literal words that route's
board puts on the screen. A row deleted, renamed or flagged back out of
existence takes the rule pass red.

It exists because of B4. Every other check in the repo asks whether what is on a
screen is correct, and a screen missing a row passes all of them — everything
still on it is right. O1 shipped for weeks without *Stakes*, the first row of
its own board, and no tool here could say so.

**O1 and E2 are filled in.** Every other route's list is empty, and each one is a
few minutes with a board. Keep it to what the board actually draws: a screen may
hold **more** than its board — O1 states the currency, which is drawn nowhere —
and the pass is worth nothing the moment a string is in it that nobody drew.

E2 went in on 30 August with the balance block, and it is the clearest case for
why this map exists: the block it replaced was *correct in every figure it drew*
and wrong because of the one it did not — see B22. What holds it now is that
both column headings are in the map, so the next pass that wants width cannot
buy it by dropping a side of the equation.

Holding **less** is the fault this catches, so a row may only leave the map when
a decision says the row itself is gone — never because a screen stopped showing
it. One has: O1's *Start time*, on 29 August. When that happens the comment
beside the entry says which decision, and there is a note further down this file
saying it too.

**A row moved behind a control is a third case, and `BEHIND` is what it is
for — 10 September.** `design/handoff-game-settings/` collapses O1's five
settings rows into two lines and a *Change* pill, with the rows themselves on
**Game details**. To a map that only reads a route opened cold, that is
indistinguishable from deleting them: the strings are gone from the bare screen
and the reason is a redraw rather than a decision to remove anything. So the
audit grew a second map — route → `{ tap, rows }` — which taps the named control
and asks for those rows on whatever it opened. It runs after `DRAWN` and
`DECIDED`, because the tap is what everything after it then measures, and the
rule for what may go in it is one line: **a control that opens something**. A tap
that saves, dismisses or writes a row is not a thing a check may do to a screen.

`/new-night` is the only entry today and it carries all six of O1d's rows. It is
also what makes the `DRAWN` entry above it honest: that route now lists three
strings where it listed four, and without `BEHIND` the four that left would read
as a screen that had quietly lost half of itself.

**And the tap is no longer only for copy — 15 September.** `AMOUNTS`, the pass
that measures the boxes people type money into, runs again on whatever `BEHIND`
opened. Every money field on O1d is behind that pill, so a pass that measured
only the face a URL lands on measured a card with none of them on it and called
it clean — which is exactly what happened for as long as B78 was live. Anything
else added here that measures rather than reads should go the same way.

**T1 went in on 1 September**, with the two group headers and the qualifier that
makes the right-hand column readable — `STILL PLAYING`, `CASHED OUT`, `RESULT
BEFORE DEDUCTIONS`. E2's three replaced *Still seated* and *Already confirmed*
in the same cut. Those two strings left the map because the groups themselves
were replaced, which is the one reason a row may leave it; B32 in
`docs/bugs.md` is the fault they were replaced over.

**E6 still could not be filled in, and the reason is worth writing down** rather
than leaving it to look like nobody got round to it. `/settled` reads the night
the app currently holds, and the seeded night is still being played — so the
rule pass, which opens every route cold, gets the *Not settled* fallback and
never sees `PRIZEPOOL`, `NET, AFTER DEDUCTIONS` or `DEDUCTIONS` at all. A
`DRAWN` entry for it would go red on a screen that is correct. `ui-journeys.mjs`
does reach the real one — it plays a night through and stops on it — but it runs
its own overflow checks rather than the rule pass, so the map is not available
there either. Giving the route pass a settled night to open is the fix, and it
is a job of its own. Meanwhile the night pass carries the assertions the map
would have: the three terms are on the row, and they add up to the net beside
them on screen.

## The head, and what scrolls with it

Doc 15 § 5 check 1 says *no screen scrolls as a whole; only lists scroll*, and
that rule is a rule against an **accident**. The head used to sit inside the
scroll view on every screen, so a long body carried the title and the back
button off the top and left the reader with nothing saying where they were.
`Screen` pins the head, `ui-audit.mjs` goes red on any scroller holding a
title, and that is still the default.

Two screens have since been asked for something else, and asking is a per-screen
decision written in two places that have to agree:

| Screen | `headScroll` | What moves |
|---|---|---|
| `/stats` | `meta` | the club name under the title; the title row stays |
| `/players` | `all` | the whole head, back button included |

`Screen` takes the prop; `HEAD_SCROLLS` in `ui-audit.mjs` is the list of routes
allowed to, and the check is **two-way**. A route on the list must actually
scroll what it says it scrolls, and a route off it may scroll nothing — so the
old fault goes red the moment a screen picks the behaviour up by accident, and
a screen given it deliberately cannot quietly lose it in a later merge. The
finding is called `head-scroll`.

The reasoning, so it is not re-litigated screen by screen: **a pinned head earns
its space by saying where you are.** On My stats the title does that and the
club name does not — it is part of what is being read, on a screen a person
reads for a while. On the roster there is nothing on the screen but the list;
90 points of pinned chrome cost a row and a half on every phone and say nothing
the list does not already say. Neither is a licence for the third screen: the
default is still `none`, and a screen that wants to move its head says why, here.

## Where E2's measurements are now

`docs/screen-specs/` is generated by `scripts/extract-design.py` off the 12
August boards, and its **E2 · Count up** table is the block that B22 replaced —
`COUNTED`, `$2,610`, `of $2,880`, `2 TO GO`, `Still to count · 2`, `Already
gone`, `Apply the money rules`. All of it is superseded.

Do not edit that file to say so; it says "GENERATED · do not edit" at the top
and it is the honest record of what the 12 August boards drew. The current
measurements for this screen are on **two** boards now, and they cover different
halves of it:

- the header block — `design/handoff-count-up-header/`, option **1b**, cut
  6 September. It retires layout **2a** below, and with it the whole of what
  `design/handoff-E2/boards/Settled Status.dc.html` said about this block: the
  two columns, the divider, the bar's alphas, the footer strip and colour
  option **2f**. Nothing else in that handoff moves — the rounding step is
  still its `docs/E2-rounding.md`;
- the player list, its three groups and its type scale —
  `design/handoff-count-up-to-settled/boards/Cashed Out States.dc.html`, frame
  **1a**, with the scale written out in that cut's `docs/05`. The 6 September
  cut draws its own counted row (`padding 11 14`, radius 10, the net at 800/19)
  and **that is not what was built**: the README's own instruction is to
  recreate the block "using its established components", and the established
  component is `FinishedSlab` under `design/handoff-player-list/`'s rule, which
  is app-wide and a day older. The block is the only thing that changed.

⚠ The E2 frames on the second board sit on the OLD E2 chrome — an `Apply the
money rules` button and a `78% accounted for` strip, both superseded by layout
2a. Take the list off it and nothing else, exactly as the rounding addendum's
own warning says of its frames.
The extractor still points at the old board directory and reads frames at
402 × 874; pointing it at the newer cuts is a job of its own.

## Counting a stack, and what a cash-out does to the count of it

B85, 20 September, off five photographs of an evening that could not be closed.
Count up read `✓ Balanced`, *Next* read **Not yet**, and the two screens went on
saying that to each other. `docs/bugs.md` has the whole of it; what belongs here
is what it means for these screens.

**A cash-out closes the seat, and the count of that stack is spent with it.**
The rule was already answered in `docs/design-handoff-request.md` 3d — somebody
who cashes out and buys back in ends the night holding the cash-out PLUS
whatever is in front of them at the end — and it is `seatedIn()` in `ledger.ts`
now, one implementation that `reconcile`, `endedWith` and `standingsOf` all
read. `balanceCheck` still takes the answer as an argument on purpose: `/watch`
has no stacks of its own and passes an empty one.

**The count sheet opens on the count it is replacing.** `count-up.tsx` has
promised since the counted slab kept its chevron that tapping a row *"reopens
the same keypad with the same prefill and overwrites it"*. It did not — it
opened at zero every time, under a headline already quoting the loss that zero
implied, one *Save* from writing a ₾0 stack over a ₾4,700 one. It is a
SUGGESTION and not typed text (B20), so the first key still replaces the whole
figure and a genuine re-count is as fast as it was. A cash-out still opens at
zero: it is not replacing a figure, and the stack in front of somebody leaving
is the one number nobody should be nudged towards.

**What holds it:** `counted-then-cashed-out.test.ts` plays that night entry by
entry, settles it, and holds every player's figure to what the phone drew;
`seating.test.ts` walks six shapes of night — counted then cashed out, cashed
out and back in, a busted stack counted at zero, nobody counted at all, a voided
cash-out, a corrected one — and asserts of each that `balanceCheck().left` is
exactly `−reconcile().difference`, that the night settles, and that the verifier
finds nothing. That identity is what `balance.ts` has claimed about itself in
prose since it was written, and what nothing asked until it was false.

## E2's block, and the two places it does not do as it is told

Both are deviations from `design/handoff-count-up-header/`, the newest cut on
this screen. The first is an older decision winning; the second is a NEWER
instruction, given against the built screen the day the cut landed. Neither is
the cut being argued with on its own ground — the block's layout, sizes,
structure and every other string are its.

**`In play · 8 players`, where the cut writes `Bought in · 8 players`.** The
word for that figure was settled on 5 September, a day before the cut, and it
was settled across three screens at once — see *One word for money in* below.
The cut speaks about one block; the instruction was about a host seeing the same
$5,000 under three different nouns inside ten minutes. So the caption keeps the
app's word. `ui-audit.mjs` asks for `In play` and says as much beside it: do not
put `Bought in` back by reading the cut. Everything else in the block is the
cut's copy verbatim.

**Nothing in the block is coloured until every stack is in** — 6 September, on
the owner's instruction, against a screenshot of the block at 42% counted
reading `−$2,880 · 42%` in coral. The cut has three states driven by one
subtraction: coral over and short, green level. That reads right at the end of a
count and it is wrong for the whole middle of one — a host two stacks into six
is short by the four nobody has counted yet, and the block spent that entire
stretch in the colour this app reserves for money that has gone missing, at its
largest type, over a night where nothing had gone wrong. So the gap, the
percentage and the accounted-for sum are plain text while any seated player is
still to count, the border is a hairline, and the bar is grey filling a track.
The verdict colours arrive when there is a verdict: green level, coral not.

*It is the same rule B22 is about, read the other way.* That entry is a block
that said DONE while a cash-out was missing, and the gate `balanceCheck` grew
for it — *counting* holds until every seated player is in, including the busted
one whose $0 is a count — is exactly the gate this reads. A card may not
congratulate a host on a sum they have not finished, and it may not accuse them
over one either. **It also restores rev 18's own sentence** over a newer block:
"the card stays neutral — no green, no red — until counted equals what is on the
table" (`13-after-the-night.md`, before the cut rewrote that paragraph).

*What it costs.* The mid-count screen is now one colour, so a host who has typed
a stack ten times too large sees `+$4,100` in white rather than in red, and
finds out at the end rather than at the moment. That is the trade the
instruction makes deliberately: the end of the count is where this block's
verdict has always lived, and E5 is the screen that names a difference and
offers to go and fix it. `countUpBlock.test.ts` holds all three states,
including that one.

**And one string in it is not signed off.** The still-to-count clause —
`Accounted for · 8 counted, 1 still to count` — is PROPOSED in the cut's own
changelog, not decided. It is built because the block is unreadable without
something in that clause while stacks are out, and because the cut's reference
file draws it. Replacing it moves no layout.

## What the block no longer needs copy for

*Superseded on 6 September, and kept because it is the argument for two of the
strings that went.* `design/handoff-E2/` drew the ACCOUNTED FOR sub-line as its
composition —
"$2,120 cashed out · $1,450 counted" — and states the rule for one term being
zero: show the other alone, never a $0 term. It says nothing about the state
where **both** are zero, which is every night between the host opening E2 and
the first stack going in, and which the board does not draw.

Copy is final and inventing a line for it is not ours to do, so the screen holds
the space and prints nothing in it. The block keeps its height, which is the
requirement the handoff does state, and the sums beside it already say the night
has nothing accounted for.

There is a second gap of the same kind. The logic doc says `left` can be
negative, and the *counting* state's string is `"${left} LEFT TO ACCOUNT FOR"` —
which a host who types 2,000 for a 200 stack reads as "-$1,800 LEFT TO ACCOUNT
FOR" before the last stack is in. It is arithmetically exact and it is not a
sentence anybody wrote. Nothing else can be shown without inventing one, and
the OVER verdict is not available: no verdict is drawn while a stack is
uncounted, deliberately.

**Both were lines to ask for, and neither is needed any more.** The composition
sub-line is gone — the second caption states a count of people, not a pair of
amounts — and so is the verdict string, with the strip that carried it. The gap
is a signed figure now, and a signed figure has no sentence to invent for the
state where it is negative. What is still to ask for is the light twin of the
new block, which this cut leaves to us exactly as the last one did.

## A coverage hole this file found

`/rounding` and `/share` were in the sheet pass but not in the rule pass. Both
arrived with the rounding work on 20 August; the sheet session added them to
`SHEET_ROUTES` a day later and `ROUTES` was never updated, so their heights were
measured and everything else about them was not.

Nobody would have noticed, because a script that silently checks 35 of 37 things
prints exactly what a script that checks all 37 prints. Both are in `ROUTES`
now. **When a screen is added, it goes in both lists** — and the count at the
top of this table is the thing that catches it if it does not.

There is a second version of that hole, and B14 is it: a route can be in every
list and still be measured empty, because the screen needs an argument to have a
body at all. A count of routes cannot see that — the tally says 37 either way.
**A screen that takes params gets a line in the audit's `PARAMS` map**, and if
its real state needs a night rather than a URL, a step in `ui-journeys.mjs`.
`/player` was the second one found — the route pass had been measuring the line
"Nobody by that name tonight" for as long as the route has existed.

And a third version, which is B19: a screen can be in the night pass, at real
figures, in the right state, and still be the SEEDED figures. Dana's card is the
three-up state at $500 · $2,120 · +$1,620 whatever size of table is being
played, because the rebuys never touch her — so the state was measured and the
amounts were not. The journey cashes a player out mid-night now, which puts the
night's own figures on the card it is testing.

And a fourth, found 7 September and **still open**: a route can be in every list,
carry its params, and still be measured in the frame it draws when the server is
absent. `apps/mobile/.env` does not exist, so the web export this table is built
from has `isSupabaseConfigured === false` — and `/invite` and `/claim` both test
that first and return their offline frame. So the ticks above for `/invite`
(Rules, Sheet) and `/claim` (Rules) are ticks on **C3e Blocked** and on **"Not
connected"**. C3a, C3c, C3d, X2b, X2c and X2d have never been measured at any
width, in either theme, on any run. B51, and `docs/invite-flow-review.md` §
Pass 3 is the working. Fix it before drawing anything new for the invite flow.

## Notes per screen

*Add a line here when a screen is conformed, or when something about it is worth
telling the next session that opens it.*

⚠ **`/rules`, `/situation` and `/table-rules` — 23 October, the rules library,
step 1 of `docs/rulings.md`.** COPY NOT DRAWN: no handoff covers any of it. The
design doc marks every invented string UNSURE and `docs/rulings-screens.html`
is the mockup the three were built against, in both themes.

*What is on the screens.* `/rules` is a push from Settings (back → Settings):
a search field over the library, the six areas as hairline lists, then **Your
rules** — one row per table parameter, the value in the group's words or
*Not set* in amber — and *Share the rules sheet*, which is plain text through
the share sheet. `/situation` is a sheet: the question as the title, the
DRAFT or VERIFIED pill leading the line under it (under, not beside — the
owner's call against `Pill.tsx`'s own rule, because the question runs to
three lines), the answer as prose, a **Your group** card for every parameter
the answer reads, the source, the tournament note collapsed and only where it
differs, and *See also* rows that replace the sheet's content in place. No
Record, no Helpful, no name: reference only. `/table-rules` is a sheet ending
with Save; tapping a row replaces its content with the choices and keeps the
close.

*Decided here against no doc at all.* Every answer ships as `draft` and shows
with a DRAFT pill, so the owner can verify them on a phone; the design doc had
drafts hidden. The buy-in row reads the standard buy-in from Settings rather
than being edited, because its value is an amount and the sheet edits by
choice. A bound rule's *Change* replaces the situation sheet with Table rules
rather than stacking a sheet.

*What the checks see.* All three are in `ui-audit.mjs`'s `ROUTES`, the two
sheets in `SHEET_ROUTES`, and `/situation` opens on `showdown.mucked-winner`,
the longest answer with a tournament row. `situations.test.ts` is the content
lint; `tableRules.test.ts` and `calculators.test.ts` the sentences and the
arithmetic; `search.test.ts` and `rulesSheet.test.ts` the two lib files.
Nothing drives the search field or the option step yet.

⚠ **`/rule`, `/money-rules`, `/house-rules`, `/club-rules`, `/piggy-bank-rules`
and `/deductions` — 14 September, fees that are not a share of a win.** COPY NOT
DRAWN: no handoff cut covers a rule charged by the hour or per head, so every
string named below was written against the app's voice rather than taken from a
board. `docs/fees.md` is the survey behind it and the list of what was left out.

*What is on the screens.* The rule editor's **How much** is a wrapping chip row
of six rather than a segmented control of two — `A share of the win · A sum for
the table · So much each · Each, by the hour · Out of each buy-in · The table,
by the hour` — because six will not fit a segment at 375pt and they stopped
being two choices. Two sections appear with the kind that needs them: **Charged
by** (the half hour or the hour; every hour begun, to the nearest, or to the
minute) on a rule charged by time, and **Never more than** on any rule that
states what one person pays. **Split** is hidden for those, because a stated
amount per head has no total to divide — the engine refuses the pair.

*What the reading screens now say.* Every one of them wrote `percent ? n% : $n`
inline, and each would have said "$20" about a room charged by the hour. They go
through `rateLabel` in `src/lib/money.ts` — "$5 an hour each", "$5 a buy-in",
"5%, $50 at most" — which returns exactly what they said before for a percentage
and for a fixed sum, so nothing already on a screen moved.

*The one thing left as it was.* A deduction block's ROWS still turn on
`amountKind === 'percent'`, not on the family: a percentage row shows its own
working ("5% of $1,620"), and a fee by the hour has a working of its own —
"four hours at $5" — that no frame draws. Its rows read as charges, which is
what they are.

⚠ **`/payments` AND `/nudge` ARE HIDDEN — owner, 4 December.** *"The ledger and
the payments and their tracking — I'd rather have this part hidden from the app
at this stage, because that needs more work."* Both routes are built, audited
and unreachable: their one door was the `Who pays whom` bar on `/settled`, and
`PAYMENTS_HIDDEN` in `apps/mobile/src/lib/hidden.ts` removes it, so Final has no
bar. `ui-journeys.mjs` carries the same constant and asserts the door is shut
(it skips the mark-paid and nudge leg while it is). `ui-audit.mjs` still opens
both routes by URL, deliberately — hidden is not deleted. `ui-shots.mjs` (not in the gate) still taps the bar and will stop there.

**And the transfer list on `/settle-up`, the same evening** (owner: *"hide the
transfer list on settle up too"*). The screen stays, because it is where a night
is closed: rounding row, the night's nets, *Change a rule and look again*, *Close
the session*. Gone while the constant is true: the sentence counting the
transfers (its second half, *The piggy bank is set aside for the group.*, stays
when there is one), the list, *Nothing to move*, and the payment counts on the
rounding sheet (it opens as E2's). ⚠ **One string to sign off:** the bar on
`/deductions` read *See who pays whom* and now reads **Settle up** — the next
screen's own title and Home's pill for the same step, reused rather than
invented, but nobody chose it for this bar. `ui-journeys.mjs` asserts the list
and the count are absent.

**`/settled`, `/payments`, `/rounding` and `/count-up` — 6 September, the
game-end cut** (`design/handoff-game-end/`). It supersedes the 5 September `R1`
/ `R2` cut on the two game-end screens and nothing else; every other screen in
the app is untouched by it.

*What was decided, and built.* `/settled` is ONE ranked list behind an `At the
table` / `Final` toggle rather than three stacked blocks, re-sorted on every mode
change — the cut's own rule, and `settledRows` does the sort so the two orders
cannot come from two implementations. Under each name is the spend line: `in`
`out` `bill` `piggy bank`, and on the one row that matters a fifth term, `+100
back`, for a player who owes a share of the bill and paid for it at the counter.
`/payments` gets the identical totals card, and its `Left to move` figure and
both screens' status pills are one `paymentProgress` call — the cut is explicit
that they must never be computed twice.

⚠ **THAT SHARED CARD TOOK ITS HORIZONTAL MARGIN FROM THE BOARD AND NOT ITS TOP
ONE**, so on both screens it sat flush against the meta line — B58, found on
7 September by photographing the flow rather than by any check. It is the same
class as the fault `Screen.tsx` describes at `titlePadBottom`: that floor is
under the TITLE, the meta line lays none of its own, and every other block on
`/settled` spaces itself with a `marginTop` the card was missing. The night pass
now carries `touches-the-head`, which fires under 6 points between the pinned
head and the first thing in the body — and it had to go there rather than in the
rule pass for exactly the reason recorded above about E6: opened cold, these two
routes render their empty states and the card is not on the screen to measure.

⚠ **AND THE HEAD GOES DOWN WITH THE BODY NOW** — `headScroll="all"`, asked for
by the owner on 8 September after the vertical pass above, because eight players
plus the rounding row and the note still did not all reach the phone at once.
The head is 97 points — a 32-point date, the meta line, the back button — pinned
over a list that is the whole content of the screen, and none of it changes while
you read: the date is the one thing you already knew when you opened the night.

It does not make more fit AT REST and was not expected to; the layout above the
fold is unchanged. What it buys is that one flick clears the chrome instead of
scrolling the list under it, so the standings, the rounding row and the note can
be on the screen together — and it leaves room for a ninth player, a tenth, and
for a phone whose owner has turned the type up. The FOOTER is still pinned:
`Who pays whom` is the one thing on this screen you act on.

`/settled` joins `/players` in `ui-audit.mjs`'s `HEAD_SCROLLS`, which is a
two-way check rather than a mute — a route on that map has to actually scroll
its head, and a route off it may not, so doc 15 § 5 check 1 still catches a
screen that picks the behaviour up by accident. All three `Screen`s in
`settled.tsx` carry it, the two empty states included: cold, this route draws
*Not settled*, so that is the head the audit's probe reads, and one entry must
not be satisfiable by one branch and broken on another.

⚠ **AND ALL OF IT WAS DRAWN AGAINST A SIX-PLAYER NIGHT** — B60, 8 September,
found by the owner on the club's own table of eight. Every padding on `/settled`
is the cut's, the cut's worked night has six players, and at six the screen fits
exactly: six rows, the rounding row and the note, with about seventy points of
slack. At eight it lost three names below the fold. A ranked list you have to
scroll to finish reading has stopped being a ranking, so the screen took a
vertical pass and these are the departures it made, each from the board value in
brackets:

| | board | now | why |
|---|---|---|---|
| `TotalsCard` top margin | 16 | 10 | shared with `/payments`; still well clear of the 6-point floor B58 put under it |
| `TotalsCard` padding | 14 | 10 | |
| `TotalsCard` figure | 34/34 | 30/31 | five figures of lari still fit the half-card |
| deduction row padding | 7 | 4 | the block is a ledger, not a list of cards |
| toggle segment padding | 9 | 6 | |
| block top margins | 14 | 8 | deductions, toggle and list alike |
| row padding | 11 | 7 | |
| name | 17 | 16/19 | the line height is stated now — see below |
| term | 13 | 12.5/15 | |
| net | 19 | 18.5 | |

**The line heights are the half of it that was nobody's decision.** A `Text`
with no `lineHeight` takes the renderer's default leading, so a 17-point name
cost 23 points on the phone and nothing in the file said so. Stated, the row is
54 points and is arithmetic anybody can check against a screenshot.

**And the spend line's last term is `piggy 330`, not `piggy bank 330`** — the
owner's call on the same day, and a departure from the cut's copy table, which
prints the term in full. It is what decided whether the line wrapped: six
characters on the longest term, on every row that was charged the tin, and a
wrapped line is 17 more points of row on the screen that had none to give. The
word carries nothing that the row needs — `bill` and `piggy` are the only two
terms of their kind and the block above still reads `Group piggy bank` in full.
`ui-journeys` matches `^piggy [0-9,]+$` now.

**The pill says `to move` where the cut said `left`** — B61, the same day and the
same report. `₾4,550 left` in coral, in the same card as `MONEY IN PLAY ₾39,000`,
was read by the owner as ₾4,550 of the table still unaccounted for, on a night
that had counted to zero. The figure is the sum of unpaid transfers and was
correct; `to move` is 2a's own word for it — its card is headed `Left to move` —
so both screens now say the same thing about the same number without a third
phrase being invented.

**What holds all of it is a row budget, not a longer roster.** `ui-journeys`
plays the seeded six-player night, and a second roster built only to make a list
longer is a second thing to keep current. The pass measures where the first row
starts, how tall the tallest row is and where the footer begins, and asserts room
for eight — so any padding, size or wrap that puts the rows back up reports a
budget of seven. Nothing in this pass changed what is on the screen: no term, row,
rule or figure was dropped to make the room.

⚠ **AND THE SPEND LINE WRAPPED AGAINST ITSELF RATHER THAN AGAINST THE ROW** —
B59, 7 September, found on a phone and invisible to every check in the repo. The
block holding the name and the terms was sized to its own content, so the line
wrapped inside a box exactly as wide as the line, and the pixel grid decided the
rest: `in 1,500 out 2,000` stacked on two lines with 130 points of empty row
beside it, on some rows and not others. **react-native-web cannot reproduce it**
— it sizes that box off CSS `max-content` and never rounds it down — so the night
pass now asserts the fix rather than the symptom: the text block must reach the
net, which is the same question on both renderers. The two terms are also a step
quieter than the net now (`quieted()`, blended toward `muted` rather than faded
with opacity, which the bright theme's contrast floor does not allow), because
`out` and the net were the same green and the row read as two answers.

*And `/ledger` is deleted*, which is the same decision from the other end: the
four columns were `resultColumns`, which nets what somebody fronted against what
they owe into one signed `food` figure because a four-column table has one column
for the bill. The line has room for both, so it is a better statement of the same
night and there is no second place to go for it.

⚠ **THE STEP IS THE FIFTH TERM ON THE LINE, AND THE CUT DOES NOT DRAW IT.**
`final` is the engine's figure and the step is inside it; `/ledger` had a fifth
column for exactly this. Without it a rounded night draws four terms beside a net
they do not come to. It is drawn only where `roundedBy` is non-zero, which is the
only night it is not silent on.

⚠ **ROUNDING LANDS THE POSITIONS, AND THIS CUT ARGUES WITH ITSELF ABOUT IT.**
README rule 4 says stacks are rounded as they are entered and `Σ rounded − Σ raw`
goes to the piggy bank. That is the 31 August rule, replaced on 2 September
because it made two screens disagree about the tin by the size of the remainder
(`stacks.ts`; B36). **Both boards in the bundle print `on the nets`**, which is
the positions rule, and so does the README's own copy list. The screens win, the
engine is unchanged, and the sub-lines in the rounding sheet say what actually
moves — a position — rather than the cut's `No stack moves by more than ₾3`,
which under this rule would quote a distortion the app does not apply while
hiding the one it does. The two paragraphs in the sheet that still described the
removed rule are B46.

⚠ **`+₾100 → piggy` ON 2a IS CALLED A REMAINDER AND IS NOT ONE.** The cut's own
worked night counts `1963 · 2047 · 1512 · 478`, which is ₾6,000 exactly and
rounds at ₾10 to ₾6,000 exactly. The ₾100 is the piggy bank's deduction. The row
draws the step's real effect, which on that night is nothing.

⚠ **`Close the night` IS NOT DRAWN ON `/payments`.** The cut's 2a closes the
night from that screen; this app closes it at settle-up, before `/payments` can
be reached at all, so the button would either do nothing or claim to do something
that already happened. Once every row is ticked the footer goes and the pill
reads `Settled`, which is the state the button existed to reach. Chrome A forbids
a pushed screen a second way out, so there is nothing to put in its place.

⚠ **AND THE MIXED-LIST RULE GOES THE OTHER WAY ON `/payments`, DELIBERATELY.**
The app's rule — 3 September, below — draws a finished item as a shorter tinted
slab and takes its tap away. The cut draws transfers as one list where a ticked
row dims in place and stays tappable, and it is right here: a player who has
cashed out is done for the night, but a payment marked off is a claim about the
world, wrong often enough that the app already had to build a way back (B21). A
row that stays a row IS that way back. **Do not generalise this to the player
lists**, where the rule stands.

⚠ **THE PILL ON A SETTLED NIGHT REVERSES WHAT THAT SCREEN USED TO ARGUE**, and
both halves survive. `/settled` said a confirmed result carries no status pill of
its own, and it was right: nothing about a closed night's arithmetic is
provisional. The pill is not about the arithmetic — it counts unpaid transfers,
which is the one fact about a settled night that keeps changing over the week
after it. So the meta line still ends with the night's state and the pill states
what is left to move.

*Open.* `Bought in · 8 players` is still drawn as `In play · 8 players` on
`/count-up` — the 5 September instruction is a day older than this cut and about
every screen rather than that one. See the `/stands` note below; the audit holds
the word and says so.

**`/stands` is deleted, and `IN PLAY` is the word** — 5 September, on the
owner's instruction, off the game-outcomes journey map
(`design/cjm-game-outcomes/`, and `docs/game-outcomes-cjm.md` for the argument).
Two decisions, and both are deviations from a drawn board, so they are here
rather than only in a commit.

*A stack lands, and the list settles.* **`design/handoff-count-up-header/`'s
S114** is the only animation on E2 and the first FLIP in this app: the counted
row travels from its uncounted slot into its rank slot over 620ms and fades
.55 → 1, every row below it translates from its old position to its new one over
560ms staggered 26ms down the list, the arrived row holds a green wash and
releases it over 1300ms, and the header's bar re-scales on the same curve.
Colour never tweens. Under Reduce Motion only the wash survives.

*How it knows where anything was*, because this is the part a next session will
have to reason about. Three groups, three coordinate spaces: a counted row
arrives from a group it is no longer in, so each GROUP reports its own offset
and each ROW reports its offset inside that group, and the sum of the two is one
ruler every row on the screen is measured against. Positions are re-derived for
every row on every sweep rather than only for rows whose own layout changed —
most of what step 2 animates is rows that moved because the group ABOVE them
lost one, and their own layout never moved at all. `count-up.tsx`'s `makeRuler`
is the whole of it.

*Three things that are deliberately not animated.* The wash is drawn **over** the
slab rather than as its fill, so nothing in `PlayerList` — a component six
screens share — had to learn about this screen; at 28% the difference is a
faint tint on the glyphs. The bar is the one thing here that cannot ride the
native driver, because `flexGrow` is a layout property, so a change of SEGMENT
COUNT is set rather than animated — a bar growing into a colour it is about to
be is the same fault as tweening the colour. And nothing at all moves on first
paint, on a correction that does not change a rank, or on a row whose position
did not change.

*What no check can see.* All of it. `ui-audit` and `ui-journeys` measure a
screen at rest, and a browser has no Reduce Motion setting to turn on, so the
sequence above is held by nothing but this note and the comments in the file.
The figures it moves are checked; the movement is not.

*E2b is gone.* **Where everyone stands** drew Count up's finished players again
— same two calls, same two groups, one tap away — and added a sort and a rank
number. E2's finished players rank biggest winner first in its place, and the
screen, its route, its link, and its legs in `ui-audit`, `ui-currency`,
`ui-frames`, `ui-journeys` and `ui-shots` are deleted.

*The ranking was within each group; on 6 September it became one group.* Until
then a counted slab and a cashed-out-earlier slab ranked separately, because
only one of them reopens the keypad and one heading over two affordances is the
thing three groups existed to prevent. **The owner's instruction is that every
cash-out counts equally on this screen, whenever it happened** — a player who
left at 10:45 with $2,120 and a player counted out at the close with $960 are
the same kind of fact by the time anybody reads this list, and the room asking
who is up wants one order, not two.

So the finished half is one group, `COUNTED`, ranked by net across both kinds.
Which also settles what E2b was deleted for: the leaderboard is now one list
rather than two, and E2b's own ordering — across the two — is what the screen
draws.

*What the split was carrying, and where it went.* A counted row reopens the
keypad and a cashed-out row does not (see *Two finished slabs keep a chevron*
below), and under one heading the ROW has to say which. It does, three ways: the
fact reads `cashed out 10:45` rather than the bare `10:45` a heading used to
excuse, the chevron is on one and not the other, and the player-list rule
already gives a slab that is a target 44 points against 39 for one that is not.
The heights now do useful work in a mixed list instead of only marking a group.

*And the group's name is the block's own word.* `COUNTED · 6` sits under
`Accounted for · 6 counted`, which is the 6 September cut's S111 — counted
stacks and cash-outs summed, cash-outs not called out separately. The two agree
to the person now; before, the block said six and the list answered with a five
and a one. `DONE`, which rev 18 used for the middle group, is the alternative if
`COUNTED` ever reads wrong over a row that was never counted.

⚠ *And it leaves one question with nowhere to go.* `session.tsx` sent Tonight's
`Cashed out` group to E2b in as many words — *"Ranking them by RESULT is the
other candidate and belongs to E2b, which is the screen that ranks. Asked."*
Those rows draw their result at the right edge, so the argument that just won on
E2 applies to them unchanged. **Open.** Left in seat order rather than changed
on the strength of a decision made about a different screen.

*One word for money in: `In play`.* $5,000 was `total in` on Tonight,
`BOUGHT IN` on E2 and `PRIZEPOOL` on E6 — one figure under three nouns, on three
screens a host sees inside ten minutes, with nothing saying they are the same
number. `/watch` already said `IN PLAY`, so that is the word and the other three
now use it.

Two figures keep their own names because they are different numbers, not the
same number spelled differently: **`On the table`** on Tonight is what the
seated players still have in front of them ($2,880 against $5,000, and Tonight
draws both only when they differ), and **`In for`** on the player card is one
person's stake rather than the night's.

⚠ *Two costs, recorded rather than argued away.* It is a **deviation from the
four-screens board**, which draws `PRIZEPOOL $5,000` at item 4 of Screen 3; and
`IN PLAY` is **past tense on a settled night**, where nothing is in play any
more. `CLAUDE.md` says copy is final and it is being overridden here on the
owner's instruction. The alternative is a fourth right word for the fourth
screen, which is the thing being fixed.

**`/player`** — 3 September, on the owner's instruction: *"a smooth and
informative touch-free transition between the rebuy and the return to the Home
Screen"*. Holding **Rebuy $200** now writes the entry, states what just happened
in the button's own box — `Maja added $200` over `In for $700 · back to
Tonight` — sweeps a bar out over 1.1s and dismisses the sheet onto Tonight. No
tap between releasing the hold and being back at the table.
`apps/mobile/src/components/Handoff.tsx` is the block; the composition and the
copy are in `player.tsx` at the quick rebuy.

> ⚠ **SUPERSEDED, 5 September — none of the paragraph above is in the app.**
> The entry below (`RB-E Table total`) replaced it: `Handoff.tsx` and its
> contract test are deleted, the hold is a tap, and the confirmation is on
> Tonight rather than on the sheet that is leaving. **The finding it was
> written for survives** — the host must not be left holding a card they have
> finished with — and the sheet still dismisses itself, which is the one part
> of this that is still true. Kept rather than cut because the reasoning is
> what the replacement argues against, and a session that deletes the record
> of the first answer makes the second one look arbitrary.

*What it changed that was decided the other way.* The card's own note said
*"nothing has to announce itself, because the screen the host is already looking
at is the receipt"*, and the receipt is still there — the row in ENTRIES, IN FOR
going up. What it never did was hand the screen back, so the most repeated act
of the evening ended with the host reading a card they had finished with and
hunting for the close.

⚠ **NOT DRAWN, ANYWHERE.** `08-tonight-home.md` H3b draws the hold and what a
release before the end does; no board draws what the app shows once the write
lands, because until now it showed nothing. Every word is lifted off this screen
— IN FOR is the card's own label, Tonight is the name at the top of what it
returns to — and the one new verb is the host's own. **Two states are still
undrawn and are asks, not inventions**: a write that fails (it falls back to the
button, which is what this screen has always done with one) and what a
screen-reader hears, which is the two lines read aloud.

*Reachable by nothing that runs.* The status is behind a one-second hold, so
`ui-audit.mjs` — which opens `/player` at a URL — cannot see it, and
`ui-journeys.mjs` logs its rebuys through the dock, which is the other route in
entirely. `handoff.contract.test.ts` is the lock, and it is a source read: the
component is drawn, the hold is still there, the copy is those words, the write
is awaited before the status, and nothing on the sheet navigates while it
closes. **If the hold path ever gets a browser step, that test is the thing to
delete.**

⚠ **SUPERSEDED ON 5 SEPTEMBER, AND THE BLOCK IT DESCRIBES IS DELETED.** Read
the entry below before touching either screen. `Handoff.tsx` and
`handoff.contract.test.ts` are gone; `rebuyConfirmation.contract.test.ts` is
the lock now.

**`/player` and `/session` — the rebuy is confirmed on Tonight, and it can be
undone** — 5 September, `design_handoff_rebuy_and_results/` Part 1, board
`RB-E Table total`. The confirmation moves off the sheet that was tapped and
onto the table underneath it, which is where the money is: `+$500` beside *On
the table* as that figure changes, `+$500` as a tag beside the player's name,
and a bar above the dock holding **Undo** for two seconds. Both tags fade to
nothing across those two seconds; **the row and the total keep their new
values**, because they are read off the ledger and were never part of the
announcement. `src/components/RebuyConfirmation.tsx` draws all three,
`rebuyAnnouncement.ts` is the state behind them, and the composition is in
`session.tsx` at the money card, the seated rows and the dock.

*And a fourth drawn part, added the same day.* The owner asked for **the last
rebuy entry to be shown in colour on the player sheet**, fading after two
seconds like everything else. `FreshEntryWash` is it: a `winWash` block behind
the entry row, on the announcement's own store and the tags' own clock, so
there is one announcement in the app and it cannot disagree with itself.

**It is not for the way out.** The sheet is gone by ~300ms, so nobody reads it
there. It is for the way back **in** — tapping the same player again inside the
two seconds, which is the *"did that land?"* reflex, opens the card with the row
that just landed already marked. The alternative put to the owner was a
permanent marker on the newest rebuy; that was not taken, because it would be a
fifth rule with no fade in a flow where everything else expires at two seconds.

Two details worth keeping: it finds the row by **`entryIds` off the
announcement**, never by picking "the newest rebuy" — a guess there marks
somebody else's money, and both ids light up after a collapse — and it fades a
**wash behind the row rather than the row's own opacity**, because fading the
row would take the time, the words and the figure down with the colour.

*What it changed that was decided the other way, four days ago.* The 3 September
handoff above confirmed the rebuy **inside the sheet** — the primary became a
status, a sweep drained across it, the sheet dismissed itself. It fixed the half
of the problem it was aimed at and left the other half: the act was announced on
the screen that was leaving, while the figure it moved — the largest type in the
app — changed behind a panel nobody was looking at. What survives it is the
finding that the sheet must hand itself back with no tap, and it still does, in
300ms and with no scrim left behind.

⚠ **THE HOLD IS GONE, AND THAT REVERSES A DOCUMENTED DECISION.** `HoldButton`'s
own note says why it was there: a quick rebuy commits straight to the ledger
with nothing between the thumb and five people's money, and *"a tap is too cheap
for that"*. The handoff draws this button as a tap and answers the same worry
from the other end — **Undo is live for two seconds after the write**, and a
reversal of a rebuy that happened beats a barrier in front of one that has not.
It is also what makes the handoff's own rapid-tap rule possible: two 1s holds do
not fit inside a 2s bar. `HoldButton` is untouched and still guards the
end-of-night row in the dock, which is destructive and has no undo.

*Undo is a void, not a delete.* It appends a reversal against every entry the
bar is carrying — `voidEntry`, the same call `/entry`'s own **Void this entry**
makes. The rebuy stays in the night's record with its reversal underneath.

*Two taps inside two seconds are one bar* — `Petr rebought $1,000 · 2 entries`,
and Undo then reverses both. **⚠ Two taps on two DIFFERENT people are not
drawn**: the collapsed copy names one person, so there is no sentence for two
and none was invented. The newer announcement replaces the older bar outright,
and the older rebuy keeps its figures exactly as if its bar had faded. An ask.

⚠ **NO HAPTIC.** The handoff asks for a success haptic on the tap. This app has
none anywhere: `expo-haptics` is not a dependency and `apps/mobile/AGENTS.md`
pins every version to SDK 57's own manifest. Flagged rather than faked with
`Vibration`, which is a buzz and not a success. **It is the one line of the
behaviour that is not built.**

⚠ **THE ROW'S CAPTION DOES NOT CHANGE, BECAUSE THERE IS NO CAPTION.** The board
draws `buy-in + 2 rebuys → buy-in + 3 rebuys` under the name on Tonight's row.
This app's Tonight rows carry no such line — `design/handoff-player-list/`,
3 September, says the fact sits *beside* the name and never stacked under it,
and Tonight passes an empty one. Adding it back is a change to that rule and to
`PlayerList.tsx`, which is a shared component and a session of its own. **Open.**

*Three deviations of measure, all recorded rather than quietly taken.* The board
draws Tonight at its own scale and this app draws it at `08-tonight-home.md`
rev 11's, so: the total's tag is the board's **20/800** beside a **44** headline
rather than the board's 34 — kept absolute, because 26/800 next to a 44 headline
is a second headline. The name tag is **7 from the name** by way of a −11
margin, because `ActiveRow` lays out `name · fact · right` on a 9 gap and
Tonight draws no fact, which costs a second gap. And the bar hangs off the top
of the dock rather than at the board's `bottom: 122` — the same air measured
from the other side, so it rises with the drawer and cannot fall out of step
with a dock that changes height.

⚠ **AND ON A 360-WIDE PHONE THE TOTAL'S TAG STANDS ASIDE**, which is the same
ten points of headline arriving as a bill. Measured in the built app at 360: the
card's inside is 288, the right-hand column takes 90 of it and up to 130 with
`$99,999 in play` on it, and `$4,500` at 44/800 is 124 — which leaves 32 points
for a tag that needs 55. At 393, the width every board is drawn at, there are 84
and it fits. So the card measures itself (`figureRoom` in `session.tsx`) and the
tag is drawn where there is room, because the handoff's hard rule, stated twice,
is that a confirmation may cover chrome and never money — and that right-hand
column is money. The row's tag and the bar are unaffected, and the figure still
changes, which is the fact rather than the announcement of it. **Open**: what
would buy it back is Tonight's headline at the board's own 34 rather than 44, or
that right-hand column narrower, and both are a board decision rather than this
session's.

*The bar's fill is two layers of tokens rather than a fifteenth green.* The
board's `#1E2620` is the win colour at about 15% over the ground, and `winTint`
is 14%, so the bar is drawn as the ground with `winTint` over it.
`tokens.ts` is app-wide and a session that opens it runs alone — `CLAUDE.md`.

*Reachable by nothing that runs, still.* `ui-audit.mjs` opens `/session` at a
URL, where nothing has just been rebought; `ui-journeys.mjs` logs its rebuys
through the dock, which is the other route in. So
`rebuyConfirmation.contract.test.ts` is the lock, and it is two halves: the
store is tested for real — the collapse, the two clocks, what Undo is handed —
and the two screens are read as source. **A browser leg that taps `Rebuy $500`
on the player card, checks the bar, and taps Undo is the check this wants and
does not have**; `ui-journeys.mjs` was outside this session's files.

*6 September — the keypad's rebuy is the same rebuy, and half of that leg now
exists.* B44: `/log` with `kind=rebuy` — *Other amount* on the card, and the
dock's Rebuy through the picker — wrote its entry and confirmed nothing; from
the card it popped back onto the card while the table underneath stayed
silent. It now does what `quickRebuy` does, in its order: write, announce off
the write's own id, then `dismissTo('/session')` whichever way it was reached,
because Tonight is the only screen the confirmation is drawn on. The contract
test reads `log.tsx` for that order, and `ui-journeys.mjs` — which logs every
one of its rebuys on the keypad — now holds that the bar naming the player is
up on Tonight after each. **Still unwalked in a browser:** the card's own
`Rebuy $500` tap, and Undo. Both are one `holds` away in the same file.

**`/session`, `/count-up` and `/stands`** — 3 September, the mixed player list
rule (`design/handoff-player-list/`). One treatment for every list where some
players still have money on the table and some are finished, replacing the three
each screen had invented for itself. `isFinished` is the only flag either
treatment depends on; `apps/mobile/src/components/PlayerList.tsx` is the whole
of it and its header carries the reasoning.

*What it changed that had been decided the other way.* `RESULT BEFORE
DEDUCTIONS` came off every group label, because the slab is what says settled
and the words no longer have to — `ui-audit.mjs` required that string and does
not any more. And E2b inverted: the finished group is ranked and comes first,
with cashed-out players ranking alongside counted ones, because only a final
result can be ranked and a stack that left at eleven is as final as one counted
at one.

*What was NOT taken, and confirmed by the owner on 3 September.* The primary on
E2 stays `Next`, and the balance card kept its verdict strip and its three
states — the board carries an older frame on both, and later cuts decided them.
⚠ **The strip has since gone**, on 6 September and by a cut that speaks on the
block: sign, colour and the percentage beside the figure carry the state, and
the words underneath were saying it twice. `Next` stands.

*The one place the rule is bent, which is this app's business rather than the
board's.* **Two finished slabs keep a chevron**, and the rule they share is *a
figure is fixed where it was entered*. The ledger is append-only, so a wrong
figure is corrected by entering it again, and these two rows are the only door
to the screen that does that:

- **A counted stack on Count up** reopens the keypad it was typed on. Without
  it, E5's `Fix` leads nowhere: out of balance is the one recovery path in the
  app, the fix is always a count, and the button hands the host back to a screen
  where every row is counted and nothing on it can be changed.
- **A cashed-out player on Tonight** reopens their card. `/player` is the only
  route to `/entry` anywhere in the app, and the roster opens `/member` — the
  club record — not the night's card. Dropping this chevron does not tidy a
  finished row, it strands the fix for the most expensive typo of the evening.
  It is also the same row the count-up-to-settled cut left open below — *whether
  a settled player on Tonight can be un-cashed-out* — and the same answer: the
  row is a door either way.

A cashed-out row on Count up does **not** open, by the same rule read the other
way: that figure was typed on Tonight, so Tonight's slab is where it is retyped.
Since 6 September it sits in the same ranked group as the counted rows, so that
difference is stated by the row rather than by a heading — the chevron, and the
44 against 39. Everywhere else — E2b, the picker, E1 — a finished slab cannot take a
press at all, because `FinishedSlab` calls the prop `opens` and only those two
rows pass it.

**Ask**, because the handoff states the ban plainly and this is a considered
refusal of two of its rows rather than an oversight. If the answer is that the
chevrons come off, the correction flow needs a home first.

*And one fault it introduced and the currency pass caught* — B41. The slab is
one component and the fact is a string, so the screen chooses the sentence: the
board draws `23:15 · out $2,120` on Tonight and on the picker, and `23:15` alone
on E2, because E2 is the densest list in the app. Building E2 with Tonight's
fact clipped the money at both widths in a three-letter currency.

**`/session`, `/count-up` and `/ledger`** — 1 September, the count-up-to-settled
cut (`design/handoff-count-up-to-settled/`). The player lists on the two screens
that show one while the night is still open, and the ledger behind E6's footer.

⚠ **THIS CUT AND THE E6 REDRAW LANDED THE SAME AFTERNOON, from two sessions, on
the same screen.** They agree about the row — both put the night's terms under
the name as a sentence — and the redraw is the broader piece: it rebuilds E6
from the rev-18 frame and makes the formula generic over rule destinations, so a
host's fee has somewhere to go. **The redraw won E6 in the merge**, whole, and
this cut kept the two screens it did not touch plus the ledger its footer note
asked for. What is written below is what that resolution left standing.

*What was decided, and built.* Settled players are grouped, muted and signed on
Tonight and E2 alike, because the right-hand column changes meaning between an
active row and a settled one and nothing else on the row said so — B32. Two
groups on Tonight, three on E2, seat order within each, headers drawn at `· 0`.
And `7e`, the four-column table, is `/ledger` now, behind the *Full ledger*
button the frame has always drawn and the E6 footer had no destination for.

⚠ **SEAT ORDER NO LONGER HOLDS ON TONIGHT'S STILL-PLAYING GROUP — most money in
first, on the owner's instruction, 3 September**: *"the more player has bought
in the higher he should be in the list"*. The doc's sentence is "Groups never
reorder. Within a group, seat order", and this screen had been changed FROM
buy-in order TO seat order to obey it, so the reversal is deliberate and the
doc's own wording is not the thing to read here. **Do not put seat order back
from `05-active-vs-settled.md`.**

What it costs is what seat order was protecting, and it is still true: logging a
rebuy moves that row up the list, so the row under the host's thumb is not the
one that was there a moment ago. What it buys is that the biggest stacks at the
table are at the top of the screen.

Two things were held to, and the second is a question. The order is only applied
where the key is DRAWN — every still-playing row carries what its player is in
for at the right edge, so the sort can be checked by running a finger down the
column. And **`CASHED OUT` is left in seat order**, because the buy-in is not on
those rows at all: the fact is when they left and the figure is their result, so
sorting them by buy-in would be an order the reader cannot see. Ranking them by
RESULT is the other candidate and it is E2b's job — *Where everyone stands* is
the screen that ranks. **Ask** whether that group should rank by result here too.

Locked by `npm run check:ui` — `ui-journeys.mjs`, "the table is ordered by what
people are in for", which reads the rendered column after three rebuys have been
logged and fails if any figure is larger than the one above it. Verified red with
the sort removed. An ordering is precisely the kind of change a merge decides by
coin toss — nothing breaks, no test goes red, and the list is quietly back the
other way round on the phone — so it is asserted rather than trusted.

*The one place this cut overrides a doc it otherwise carries forward.* A counted
row on E2 prints **the signed result, computed from the raw count**, where
`E2-rounding.md` rule 6 put the rounded stack there. `05-active-vs-settled.md`
is nine days newer, is about this exact column, and says `result = counted −
boughtIn` with "neither figure has had the bill, the piggy bank or rounding
applied". Taking the rounded figure instead would leave `in $500 · counted $965`
sitting under `+$470`, which is a row whose own two figures do not produce the
third. Rule 6's guarantee is intact: the count is never rewritten and is still
printed under the name, and what the night will settle that stack at is on the
rounding bar directly above the list. **Worth putting back to the designer**,
because it is the one place the two cuts have to be read against each other.

*And one the two SESSIONS disagree about, left as it landed.* `02-E6-results-row.md`
says a term of exactly zero still prints — "Never omit a term to save width; the
row's whole argument is that the same three terms appear in the same order for
everybody." The shipped `resultFormula` drops a zero term instead. Both are
defensible and they are answers to different questions: the doc is describing a
row with three FIXED terms, where a gap would read as a missing figure, and the
built row is generic over whatever rules a night has, where a `$0` term for a
rule that did nothing is noise. Nobody has decided which the row is. **Ask** —
and note the doc's rule, applied to a night with no bill and no piggy bank,
prints `food $0 · piggy $0` on every row, which no board draws either.

*Left open on the two list screens, and flagged rather than invented:*

- **No fade on E2 at eight players.** The doc keeps `1a` (fade) and `1c`
  (recessed slab) open and says three groups plus eight players overflows E2 by
  61 points. This app's E2 scrolls as a whole screen rather than as a list
  inside a fixed frame, so neither treatment applies as drawn; the type scale is
  `1a`'s, which is the build. If the fold matters more than the whole-screen
  scroll, `1c` is the alternative and the doc states the trade.
- **Whether a settled player on Tonight can be un-cashed-out**, and what the row
  does meanwhile. The doc lists it as open; the row is a door either way — the
  chevron stays, dimmed.
- ~~**Whether `CASHED OUT EARLIER` on E2 should collapse**, given it can never
  change from that screen.~~ **Closed 6 September, the other way:** the group
  does not collapse, it is gone — its rows rank in with the counted ones. A
  question about whether to hide a heading was answered by not having one.
- **No transition** is specified for a row moving between groups when somebody
  cashes out, and none is built. The row moves and nothing is left behind.

*And on `/ledger`, which is a screen no board draws as a screen:* the chrome is
this app's own push, the title is the button's own words rather than invented
copy, and the table scrolls — the doc leaves "whether `7e` there is scrollable
or paged" open, and paging a table nobody has drawn a pager for would be
inventing two things instead of one.

*And one glyph.* The doc asks for E2's tick at stroke 2.4; the app's shared
`check` is 2.2 and is drawn on four other screens. Two tenths of a point against
a change to a shared component, which `CLAUDE.md` says runs alone and with
nothing else in flight. Left alone deliberately.

**`/stats` and `/players`** — 30 August, and a departure from doc 15 § 5 check
1 that the next session should not "fix" back. My stats scrolls the club name
out from under its title; the roster scrolls its whole head, back button and
all. Both are deliberate, both are held by `HEAD_SCROLLS` in `ui-audit.mjs`,
and the section **The head, and what scrolls with it** above says why. Every
other screen still pins its head, and the check still goes red if one stops.

**`/new-night` was redrawn on 10 September** — `design/handoff-game-settings/`,
frames O1c-2, O1c-3 and O1d, which supersede "O1 New session" on Journey Map 1
and move nothing else in the app. `ui-frames.mjs` names that board for this
route now; holding the built screen against the frame it replaced would report
the new one as drift from a drawing that has been superseded.

*The game* — five list rows carrying Stakes, Default buy-in, Currency, Money
rules and Rounding — is gone, and this is what replaced it:

- **Two lines and a *Change* pill.** `₾5 / ₾5 · ₾500 buy-in` over the
  deductions sentence, which is the rules that are ON tonight plus the rounding
  clause. The five settings are inherited from last time and rarely move; the
  space that buys goes on the seating, which is what the sheet is for.
- **Game details (O1d) is what *Change* opens**, and it is one card: the stakes
  and the buy-in as fields typed in place, the currency as a row that still
  opens the picker, and the rounding as a row of steps. The money rules are the
  second card, each with its switch. Four sheets became one card, and only the
  currency still opens a list of its own — it is the only one of the four with a
  hundred and fifty-six answers.
- **The seating is rows, not chips.** A seated player carries the difference
  from the standard under their name and the figure with a dashed underline;
  tapping the figure opens it in place, and while it is open the primary is
  replaced by a bar with the running total and *Done*, and the seat count moves
  into the header. Everyone unseated is a two-column grid of one-tap adds.
  **Since 14 December the tap also opens the new seat's amount** (B144): the
  standard buy-in is a prefill, selected, not a settled answer — the owner's
  call, restoring what O1 did before this cut. One tap still seats; the
  figure is simply already open. Watched by `ui-journeys.mjs`
  `seatsWithAnOpenAmount`, the first check to stand on O1 with people seated.
  **And since 14 December there is no per-seat *Done*** — owner's call. O1c-3
  replaces the primary with an accessory bar while an amount is open; the app
  does not. Each name carries its buy-in, standard or typed, and *Open the
  table* is the one confirmation, always on screen with the running total
  above it. An open amount closes when it loses focus or on the return key,
  and the count stays on the button rather than moving into the header.
  **Nor a ✓ or a typing hint** (owner, same day): O1c-2's ✓ that unseated a
  row and O1c-3's *Type the amount … is putting in* are both gone. A seated
  row is its name and its figure; emptying the figure and leaving it puts the
  name back in the grid, which is the way off the table now.

Both of the settings rows that truncated are fixed by that, which is **B76** in
`docs/bugs.md`: the deductions sentence has the sheet's whole width and wraps,
and the rounding explanation sits under a label with nothing to its right.

Six departures from the new boards, all deliberate, none to be "fixed" back:

- **Five rounding steps, not six** — `1 10 50 100 1000`, since 15 September.
  O1d draws `1 5 10 50 100 1000`. `RoundingMode` has no 5 at all, so that one
  cannot be offered; `cents` is carried so an old night settles as it did but is
  deliberately not offered, because honouring it needs amounts stored in minor
  units and `granularityOf` throws on it rather than quietly taking the wrong
  money. **`thousands` used to be held back with it and is not any more.** It
  was left off on the weaker of the two grounds — not asked for — and it has now
  been asked for; nothing in the engine ever stood in its way. The row is
  written off `roundingSteps()`, which reads the same list `/rounding` does, so
  the two controls cannot come to offer different settings. A chip that sets
  nothing is worse than a short row.
- **A straddle row on the money card, under the blinds.** O1d draws the stakes
  as two figures and stops. `03-data-model.md` carries the straddle beside them,
  rev 18 § 5.2 fixes its control by name, it is stamped onto the night, and it
  had a screen until this cut folded that screen into the card — so dropping it
  would have been the cut deciding something it does not speak about. It takes
  the shape of the rounding row, which is drawn.

  **It sat at the foot of the card until 15 September and sits under Stakes
  now**, asked for directly. A straddle is a forced bet and belongs to the same
  decision as the two figures above it; three unrelated settings between the
  line that states it and the control that sets it was the card disagreeing with
  its own sentence.

  Two things went with the move. `stakesLabel` writes a MANDATORY straddle as
  the third blind — `$5 / $5 / $10`, which is how a table says what it is
  playing — and an optional one stays out of it, because a figure in that slot
  says "you are posting this whether you like it or not" and an optional
  straddle is not that. `stakesSummary` therefore names a mandatory straddle
  rather than repeating its figure: `$5 / $5 / $10 · mandatory straddle`, where
  it used to say the same ten dollars twice. ⚠ Both are COPY NOT DRAWN, like
  `straddleLabel` before them and for the same reason — no board draws a game
  with a straddle.

  And the Stakes sub-line went. It carried `straddleLabel` — `$10 straddle ·
  mandatory` — on the stated ground that "a straddle that is being played is not
  a thing to leave a host to find out at the table". The control is the next row
  down now, which answers that better than a sentence did, and on a four-digit
  straddle the sub-line was ellipsising anyway.
- **Four digits fit in every money field on the card** — B78, 15 September. Not
  a departure from the board so much as a thing no board states: `fieldWidth()`
  computes a box for a `TextInput`, which does not grow to its content, and it
  computed it in points off a board while the digits inside it scaled with the
  reader's text setting. The fields carry `cappedFigure` now and the box is
  sized at that cap, with a floor of four characters. `AMOUNTS` in
  `ui-audit.mjs` is what holds it, and it runs twice per route — the second time
  after the `BEHIND` tap, because this whole card is behind O1's *Change*.
- **No currency code on the summary line, and the buy-in says `buy-in`** — 15
  September, asked for directly. O1c-2 draws `₾5 / ₾5 · ₾500 in · GEL`; the line
  reads `₾5 / ₾5 · ₾500 buy-in` now. Two changes, one of them cosmetic and one
  not.

  The code went because every figure on the line already carries the symbol —
  `stakesLabel` and `formatMoney` both write it — so `GEL` was the one clause
  that told a reader nothing the line had not already said, and it was spending
  room the blinds had just started needing: a mandatory straddle is a third
  figure in `stakesLabel` since this same day, so the worst case grew from two
  figures to three while the line stayed one row. The currency is **still set**
  on Game details, one tap behind *Change*, and the row there is untouched —
  hiding a restatement is not the same as removing the control, and a club that
  keeps its book in another money still says so in exactly one place.

  `in` became `buy-in` because `₾500 in` leans on the sentence that is no longer
  beside it once the settings collapse to this line — it reads as a preposition
  before it reads as a noun. `index.tsx` already wrote `$500 buy-in` on the
  club card, so this is the two screens agreeing rather than a new string.

- **"Type the amount they are putting in."** O1c-2 writes *she*, of the one
  player it draws. Nothing in this app knows a player's pronoun, so the line is
  the same sentence in the one form that is right for everybody.
- **An empty table has words for itself.** O1c-2 is drawn with three people
  seated. With nobody seated, *Who is playing* would head an empty list and
  *Rest of the group* would call the whole group the rest — so the second
  heading only appears once somebody is seated, and a line under the first says
  what to do.

**The primary says the seat count now** — `Open the table · 3 seated`, which is
what O1c-2 draws — and that replaces a decision of 29 August rather than an
oversight, so it is worth stating both halves. *Start time* came off this sheet
that day because a night is stamped with the clock at the moment its table is
opened, and the clock went into the button to say so. Nothing about the stamp
has changed; what changed is that the button now sits under a line reading
`₾1,800 on the table`, on a screen whose entire body is the seating, and the
figure it confirms is how many people are in it. `useNow` is gone from this
route with the clock.

**Two of the older notes still stand.** *Currency* opens a picker rather than
stating a figure nobody can change — the currency is still the GROUP's
(`03-data-model.md` carries it there and nowhere else) and the row's sub-line
says so, but setting the game up is where a host is thinking about it, and a
club created in dollars by a default nobody chose had no obvious way out. And
*Rounding* is set before the table opens rather than only after it: it changes
what people actually pay, and a group playing for thousands used to play the
first hand on whole dollars and find out at settle-up.

**The sheet chrome is the app's, not the cut's.** O1c-2 and O1d put the group's
name above the screen name as an uppercase eyebrow, at `800 27`, on a panel of
`#0F0F12` with a 22 radius. Chrome B is `800 32` with the sub-line under it, on
the `sheet` token at radius 26 — which is doc 15 § 3, and what all twenty-one
sheets in this app draw. Following the cut here would either fork the header for
one screen or change `Sheet.tsx`, which is a sweep over every sheet in the app
and the thing `CLAUDE.md` says runs alone with nothing else in flight. The three
differences are `known` on the `ui-frames.mjs` pair, with the reason printed
instead of the delta, so the pair reads as settled rather than as drift.

**What holds the rows now.** `DRAWN` for this route is O1c-2's three strings —
*Who is playing*, *Change*, *Someone new* — and the six rows behind the pill are
in `BEHIND`, the map added with this cut, which taps *Change* and asks for them
on the screen it opened. `DECIDED` has no `/new-night` entry any more for that
reason and not because the rounding row stopped being checked; the section
**Drawn rows** above has the argument. `ui-currency.mjs` walks one tap further
in for the same reason.

**`/deductions` has no table on it any more — 4 September.** *Everyone after
deductions*, the block at the foot of E3, was five columns under heads reading
`GROSS BILL PIGGY NET`, in a dashed frame with a `PREVIEW` tag on it. That is
what rev 18 draws (`13-after-the-night.md` § E3) and what the screen built. It
is rows now, in the same frame with the same tag: the name, the working under
it, and the position hard right.

    Dana                                                        +$1,543
    game +$1,620 · food −$54 · piggy −$23

**It is the change the settled night made on 2 September, one screen earlier in
the flow**, and the reason is the same one: a grid of figures reads as a second
ledger beside the rule blocks above it, and every cell in it is already printed
in full, to the dollar, in the block it came from. What the columns had that the
blocks have not is the TRANSPOSE — one person, every rule, on one line — and the
formula line is exactly that. The two screens now say a person's night in one
shape, off one engine call: `resultFormula`, which E4's `Night's net` list
already used.

**The screens differ on what they fold in, and that is deliberate.** E6 does not
fold a deduction into anybody's result — the row is what they did at the table
and the deductions are a block of their own (`design/handoff-four-screens/`).
E3's block is titled *Everyone after deductions* and folding them in is the
whole of what it is for; it is the working, while there is still time to change
a rule, and it is tagged `PREVIEW` for that reason.

**And it can state the rounding step now.** The table drew `ruled` — the
position before the step — because four numeric columns is the ceiling at 393
and the step is a fifth, so the frame carried a line reading *"Before rounding —
the step lands at settle-up"*, which no board drew. A sentence has no such
ceiling: the step is a term like any other, the figure on the right is the one
E4 settles, and the caveat is gone with the grid that needed it.

**⚠ It is a departure from rev 18, which draws the columns.** No later cut
draws E3 — `handoff-count-up-to-settled` speaks on E2, E4 and E6, and
`handoff-four-screens` on Tonight, Count up, Results and Settle up; the only
mention of this screen in either is `05-active-vs-settled.md` saying the
deductions happen here. So it is decided against the pattern those two cuts set
for the same figures on the screens either side of it, not by a doc that draws
E3. The board is still `Screens - After the night.md` § E3 and it
still draws the grid. **Open, and the one to put in front of the owner.**

`ui-journeys.mjs` holds both halves at its `deductions` stop — no column heads,
and a formula line under a name — because `/deductions` opened bare is E3's *Not
yet* state, which has no preview on it at all, so the route pass can see neither.

**`/deductions` is the people first and the rules under them — 6 September.**
Asked for by the owner, and it turns E3 over. It was: a header card totalling
what leaves the table, then a block per rule, then *Everyone after deductions*
at the foot, then the bill. It is now the preview at the top, the rounding step
under it, the line saying where the money goes, then the rule blocks, then the
bill and the way back to the rules.

**The total is gone and nothing replaced it.** `LEAVES THE TABLE · $296` was the
first thing on the screen and is the one figure on it nobody is owed: it appears
on no row, in no transfer, on no receipt and on no later screen. What each rule
takes is still printed in full, to the dollar, per person, in the block it came
from — this screen has never added anything up and still does not. The card's
second line survives it, without the figure: `$120 back to Andro, $50 to Lena ·
$126 to the piggy bank`, under the step, because "leaves the table" is not the
same as "is gone" and the room asks.

**And the two rules a room argues about are reachable from it.** A charge row
opened `/share` — one person's share of one rule — and that was the only door on
the screen; the rule ITSELF (five per cent should be ten, split equally rather
than by the size of each win) meant the chip at the foot, which lands on the
LIST and leaves the reader to find again the rule they were looking at. The head
of a block opens that rule now, in the editor `/money-rules` opens. The rounding
step is the same `RoundingBar` E2 and E4 draw, with `from: 'settle'`, and it is
on E3 because `rounded −$4` is a term on the preview lines above it and was the
one term with no way back to the thing that set it.

**⚠ One word of drawn copy changed.** Rev 18's line under the preview is
*"Provisional until you settle. Tap any figure ABOVE to change it."* The figures
are below it now, so the word is `below`. A promise pointing at the wrong half
of the screen is worse than a rewritten one; the word is the whole of the
change, and the sentence is otherwise verbatim.

**⚠ It is a second departure from rev 18 on this screen**, on top of the table
becoming rows on 4 September — rev 18 § E3 draws the header card and draws it
first. No later cut speaks on E3. **Open, and the one to put in front of the
owner** — though this one was asked for by the owner, which the columns were
not. `ui-journeys.mjs` holds it at its `deductions` stop: the order is
MEASURED — the first preview row above the rounding row above the bill — because
a screen drawing the same strings in the old order passes every text check in
the file; and the phrase *leaves the table*, which the handoff bans from the
rest of the flow and E3's card was the last place saying, is now asserted absent
from that stop.

**`/money-rules` and `/deductions`** — both carry the bill and the person who
paid it, as of **30 August**. `11-bill-and-piggy-bank.md` has always allowed a
spend added during settle-up — "recalculates every winner's share and every
transfer" — and the engine always did; the bill hung off the table's own admin
drawer, which is the one part of the night when the bar tab has not arrived yet.
B25 in `docs/bugs.md` is the history. The list is one component,
`src/components/SpendList.tsx`, on both screens and using the sheet the bill
already used: "Covered by" is four cases with a sum rule on one of them, and a
second implementation of that is the one that goes wrong — B14's lesson, and
`frontedSentence` moved into the same file for the same reason.

**`/deductions` is the one of those two that the route pass cannot check.** The
seeded night is mid-count, so the bare route renders E3's *Not yet* state, which
correctly has no bill on it — asking for the row there would be red on a screen
behaving perfectly. `ui-journeys.mjs` owns it instead: with the count in, it taps
*Add a spend* on that screen, types a figure on the pad, names who paid, and
asserts the spend lands on the bill. Same shape as `/share`, for the same reason.

**`/spend` is two steps as of 6 September, and the pad sits under the figure.**
It was one screen — figure, note, eight chips naming everybody at the table,
keypad — which put the pad 343 points below the amount it types. On the
reference phone you could see the figure or the whole pad and never both; on a
360 × 640 Android the pad was off the bottom of the sheet when it opened, so the
host typed the amount blind. B45 has the measurements. The pad moved up under
the figure, where /log, /entry and /share all keep theirs, and *Covered by*
became a step of the same sheet behind a row that states who is covering it —
`Nobody yet`, `The piggy bank`, a name, or names joined with ` · `. One sheet,
one close, content replaced rather than pushed: `09-navigation.md`, and the
shape `new-night.tsx` already had. Content went 685 → 543 and the reference
phone now draws the whole sheet without scrolling.

**This deviates from L2's board, which draws the chips on the one screen**, and
the deviation is deliberate: the board draws a screen, not a phone, and the
chips are what pushed the pad off it. `pad-below-the-fold` in `ui-audit.mjs`
holds the rule the deviation exists for, on all six devices. `ui-journeys.mjs`
walks the step — open the row, name them, Done — and measures the second step as
a stop of its own, which is why the Night column above is ticked for this route.

Deselecting the last fronter now leaves the spend on `Nobody yet` rather than on
an empty list of players: with the chips a step away, an empty list is a Save
that will not go and a screen that no longer says why.

**The keypad is on BOTH states.** It used to be drawn only when
adding, so L3 — whose first row the spec calls *Amount* — showed a figure with
no way to change it, and a spend logged at $1,200 instead of $120 could only be
voided. That is B24, and it was hiding a second fault: the sheet can mount before
the night store answers, so the edit state opened on $0 with the note and the
fronters blank. The state is seeded once per spend, by id, when the night
arrives. The three note prefills above the field — *Food*, *Drinks*, *Venue* —
are gone: they were the only row of chips under a big money figure, which on
`/log`, `/entry` and `/share` is the preset row, and they read as three preset
amounts. The keypad on every amount screen is held by the audit's `KEYPAD` list.

**`/log` and `/share`** — the preset row is the board's own chip (one object:
figure over caption, raised surface, fill swap on choose), not `Button
variant="preset"` with the caption printed underneath. That is deliberate and B3
in `docs/bugs.md` says why: `Button` pads 24 a side and a third of a sheet has
not got it to give. It is ONE component now —
`apps/mobile/src/components/Preset.tsx` — because for a week it was two, one of
them fixed and one of them not, which is B14.

**`/player`** — the summary card is two stat pairs and a note while somebody is
seated, and three figures side by side once they are counted. The three-up state
is the only place in the app where three figures share a row, and it carries two
deliberate deviations from T4, both from B19 and both written where they are
made: the row is `space-between` with a floor of 8 rather than a fixed 22 and
`margin-left: auto`, and the three-up figure is 28 where the board draws 30 —
two points that buy fourteen of width, which is what a night in the millions
needs at the reader's text cap. The two-up figure is still the board's 32.
Opened bare the route says "Nobody by that name tonight", so it is in the
audit's `PARAMS` map on the seeded night's cashed-out player, and the journey
cashes Petr out mid-night to reach the same card with the night's own figures on
it.

**`/player` is now two screens in one, and the second is new.** While a night
is being played it is T2/T4 exactly as before. Once the night is settled it is
the record of one person's night: the same card and the
same entries, plus what they fronted for the table and an AFTER DEDUCTIONS block
carrying the working — the bill, what came back, the piggy bank, and the
position they add up to. Nothing on it is a control. The footer is one *Close*,
and the entry rows stop being doors into `/entry`, because `settle()` recomputes
from the ledger every time it is read and a correction made here would move a
figure five people have already been paid on. ⚠ **Nothing opens it once the night is
closed.** E6's rows stopped being doors when the whole formula went onto the row,
and the route in was that door — so the settled card is built, tested and
currently unreachable. It is the same hole `Full ledger` is, and the same answer
would fill both. **Open.**

**Every movement of that person's money is a row, including the one that is not
in the ledger.** ENTRIES was the ledger's own rows and nothing else, so the only
person whose chips leaving the table appeared on their card was one who cashed
out mid-game — the end-of-night count is `night.finalCounts`, a map E2 fills in,
and everybody counted at the close had a column that added up to their buy-ins
alone under a card reading COUNTED $2,480. That is B26. The count is a row now,
last, at the night's end time — `endedAt`, falling back to the last entry's
stamp, which is E6's own rule in `metaLine` so that the row and the card it
opens cannot date the same night differently. It is the one row on this list
that is not a door: there is no entry behind it to correct, and a count is
changed on E2. `ui-journeys.mjs` holds it as "the counted stack is a row".

**`/share`** — nothing draws this sheet on any board, and it is nothing without
its arguments: opened bare it renders a titled sheet with no body, which is what
the rule pass measured for seventeen runs while the bug in B14 sat on it. The
audit's `PARAMS` map now opens it with the seeded night's bill on it, and
`ui-journeys.mjs` reaches it the way a host does — by tapping a charge on
Deductions — which is the only path that has a real night behind it.

**`/settled` and `/payments` are `R1 · Results` and `R2 · Who pays whom`** —
5 September, off `design_handoff_rebuy_and_results/`, Part 2, whose board is
`Game Results Breakdown.dc.html`. It supersedes `design/handoff-four-screens/`
on these two screens and nowhere else; everything that cut says about E2, E3 and
E4 still stands.

*The reversal, stated plainly.* The four-screens cut's central rule was
**deductions are not folded into any player's balance**, and `NightResult.tsx`
argued it at length: the row was what somebody did at the table, the deductions
were a block of their own, and the arithmetic joining them was behind *Full
ledger*. The owner's reason was good and is unchanged — a bill split flat across
eight people takes $54 off six losers for something that has nothing to do with
poker. **R1 folds them back in and prints the working under the name.** Its
answer to the same objection is that nobody ever minded the subtraction, they
minded it being done on their behalf without being shown:

    FINAL                          after deductions and compensations
    Petr                                                       +$315
    150 − 54 − 23 + 242 paid

`AT THE TABLE` is the old game-results list, neutral, closing on
`$5,000 in, $5,000 out · $0`. `DEDUCTIONS` is the old block with every bill open
on the face of its slab — who fronted it and for how much — and its total on the
section label. `FINAL` is new, and it is the answer to **finding 7** of
`docs/game-outcomes-cjm.md`, *"a settled night no longer shows anybody their
net"*, which is now **done**.

*Colour is reserved for the FINAL block.* Table figures are neutral so nobody
reads them as the answer. The deduction slabs are the one tinted thing on the
screen and they carry an unsigned total, so B23 and `tinted-result-row` are
untouched: no signed figure in this app sits on a fill.

*The caption terms are the engine's.* `resultFormula` gained a `caption` field
beside its `terms` — the same decomposition with a bill's two halves kept apart,
because `terms` nets Petr's `−54` and `+242` into a `food +$188` nobody at that
table did. It is a field on that function rather than a sixth view model: a
second entry point would be a fourth place to decide which credits are a float.
`Σ caption === Σ terms === net`, asserted in `rev15-night.test.ts` and in
`packages/core/src/results-r1.test.ts`, which holds the handoff's own eight-player
worked example — the finals that sum to −184 — to the dollar. **That night is the
spec's test case and not the app's seed**: the app is still seeded with the
canonical night.

*One new night-level view model, `resultTotals`.* Both closing rows are sums
across a column, which is exactly what `CLAUDE.md` forbids a screen to do, and
every other view model in `working.ts` is a list of players. `paymentProgress`
is the same story for R2's header, which did three reductions inline.

⚠ *Deviations, recorded rather than argued away.*

* **`Share` is not built.** R1's header draws `Back to Sessions · Share`.
  `09-navigation.md` is FINAL on chrome — a pushed screen has *nothing at all*
  in the top-right — and it is a behaviour rule, which the spec wins. `Screen`'s
  `trailing` slot forbids a control by name. Sharing a settled night has no door
  drawn anywhere else in the app. **Open**, and it is the same hole it was
  before: the rev-18 frame drew `Share` there too and it has never been built.
* **`#E8E9EC` is not a token.** The board's neutral money sits between `text`
  and `muted`; `tokens.ts` is app-wide and `CLAUDE.md` says an app-wide change
  runs in a session with nothing else in flight. The table figures are drawn in
  `text` meanwhile, which keeps the rule that matters — nothing in that block is
  green or red — and loses half a step of de-emphasis. Same for the settled
  slab's `rgba(255,255,255,.05)`, drawn as `drawerFill`.
* **No arrow glyph on `Who pays whom`.** `Button` takes a label and nothing
  else, and it is app-wide. The word is the board's.
* **`Petr paid`, not `Petr paid the delivery`.** A rule's credits are one figure
  per person however many trips to the shop made them up; the engine has nowhere
  to keep which errand it was. The drawn sentence with the half we do not know
  removed, rather than invented.
* **R2's header figure abbreviates past $100,000.** The meta line is one line
  of Chrome A that does not wrap and is not capped against the reader's text
  setting; at 360 and 120% text a nine-digit table drew
  `0 of 6 settled · $239,003,550 still to move` at 373 points on a 360-point
  phone, and `ui-journeys.mjs` caught it. `$239.0M` fits, the exact figure is on
  every row below, and nothing a real home game plays for is touched.
* **R2's progress bar is under the lists, not under the meta line.** The meta
  line is a string on Chrome A's title row and nothing may be drawn between it
  and the body. Moving it up means changing `Screen` — app-wide again — or this
  screen drawing its own header, which is what Chrome A exists to stop.
* **The prize-pool card is gone.** `In play · Entries · Deductions` in a card
  above the rows is the four-screens layout and R1 draws no such card. The money
  it stated is on the table block's closing row in the board's own words
  (`$5,000 in, $5,000 out`) and the deductions total is on its section label;
  what is genuinely lost is the entry count, which lived on Count up. ⚠ This
  takes `In play` off one of the three screens the 5 September wording decision
  put it on — Tonight, Count up and `/watch` still say it — because the newer
  board draws no figure for it to label.
  ⚠⚠ **And on 6 September the entry count went from Count up too**, so it is
  now on no screen at all. `design/handoff-count-up-header/`'s S111 is explicit
  — "buy-in and rebuy counts are not shown anywhere in the block", player count
  only — and its argument is that the number of times money crossed the table
  is not what the block compares. It is the last figure standing where it fell:
  `balanceCheck` still returns `entries`, `/ledger` still lists every one of
  them, and nothing tallies them for a reader. **A line to ask for**, not a
  regression to fix by putting it back.

*What the single footer button did to two routes, since neither may be silently
orphaned.* `/payments` **is** the footer: `Who pays whom →` is the one control
R1 draws, and the `Who has paid` chip is gone because the door is now drawn.
`/ledger` **is a chip under the blocks**: R1 does not draw it, `/settled` was its
only door in the app, and it is not redundant with the caption — the caption is
one truncating line and `7e` is four columns at full width with the rounding
step in one of its own, off the same `resultColumns`. `/nudge` is the same case
one screen along: R2's footer is `Mark the rest settled` / `Mark all settled`,
so the nudge is a chip above it. **All three chips are deviations and all three
are doors nothing else in the app opens.** Delete each the day a board draws it
somewhere else.

*R2, and what it keeps.* Settling and paying are still separate — nothing on
that screen touches the night's result, and no figure in the app reads `paidAt`.
The whole waiting row is still the tick (the board draws the affordance as a
22px empty circle on the right; the tap is not confined to it), and the way back
off a mis-tap is now `Undo`, the one live target in a settled slab that is
deliberately 39 tall — under a tap target — with its own hit area padded back
out to 44. The piggy bank is a recipient like any person and its name is drawn
in bone; which recipients those are is `paymentProgress`'s answer, off the same
membership test that keeps a collector's float off anybody's result (B27).

*What went red and was updated, with the reason on the line.* `ui-journeys.mjs`
asserted `Game results` and **no** formula under a name — the four-screens rule —
and now asserts R1's three blocks, a caption with no currency symbol in it, the
total on the section label, and the bill's payers on the slab. Its `Who has paid`
leg is `Who pays whom`, and its one-touch-on-one-touch-off leg (B21) is the same
behaviour on `Undo`. `ui-shots.mjs` follows the same rename. No check was
loosened: every one of them asserts what it asserted before, on the words the new
board draws.

⚠ *And one trap in `ui-journeys.mjs` worth knowing before writing another leg.*
A backslash class inside `:text-matches("…")` does not survive: the selector's
own parser eats it, so `^\S+ paid$` reaches the regex engine as `^S+ paid$` and
matches nothing. Write `[^ ]+`. It went red once here and would have gone GREEN
silently on any leg that asserts a count of zero.

⚠ *`ui-audit.mjs` and `ui-journeys.mjs` read `UI_CHECK_BASE`, not
`UI_CHECK_PORT`.* `ui-gate.sh` serves on `UI_CHECK_PORT` and `ui-currency.mjs`
honours it, so `UI_CHECK_PORT=4341 npm run check:ui` builds, serves on 4341, and
then two of the three passes fail to connect to 4321. Set both, or leave the
port alone. Not fixed here — it is harness plumbing outside this batch's files.
**Open.**

## The group's own money

Every amount in the app is written in the currency the group keeps its book in.
It is picked when the group is made, changed from the **Currency** row in the
game's own settings, and read back on Settings. Until 31 August exactly two
screens looked at the answer and the other thirty-one drew dollars — B32.

**The app imports its formatters from `src/lib/money.ts`, never from core.**
Every formatter in `packages/core` has taken a currency symbol since it was
written and defaults to `$` when nobody passes one, which is what let this
happen: 141 call sites, none of them passing anything. The app's own module
binds all of them to the club's symbol and **has no default**, so a new call
site is right by construction rather than by remembering. `roundingChoices`,
`roundingRowLabel`, `roundingRowValue`, `roundingSentence`, `ruleDetail`,
`stakesLabel` and the rest go the same way — the step and the stakes are amounts
too.

Core stays pure: the Supabase edge functions import it, and there one process
settles other people's books, so a module-level "current currency" would be a
fact about whichever night was touched last.

**Two escapes, both named rather than optional.** `formatUnmarked` and its
siblings draw a figure with no symbol at all. They began as E3's preview grid
and E4's net chips, both narrow columns that name their currency once at the
head instead of six times down a 46-point cell, and since 19 September they are
how every working in the app is drawn — see the section below. They are
separate names on purpose: an override argument would put the default back.

**A wider symbol abbreviates earlier — B33.** Every width in this app was
measured against a one-character `$`, and `CHF` is three. Each extra glyph moves
the abbreviation threshold down a decade, and at three glyphs the figure drops
its decimal as well (`CHF5k`, not `CHF4.5k`). One rule in one place; twenty
thresholds stay where the boards put them.

`npm run check:ui` walks the money screens a third time with the book kept in
CHF (`ui-currency.mjs`). It is looser than the journeys by one rule, with the
reason at the top of the file: **a clip is a fault and a wrap is not**. At 360
`in CHF500 · out CHF0` took two lines, both figures under a thousand so nothing
could shorten them, and cutting one would be B12. ⚠ **That particular line no
longer carries the symbols** — it is E4's sub-line and the rule below took them
off it, which is six glyphs of the wrap gone. The rule it illustrates stands,
and the pass is still where a three-letter book gets measured.

## A working is unmarked and its answer is not

The owner's rule of 19 September, and it is app-wide rather than one screen's.

    Dana                                     +$1,519      ← the answer, marked
    +1,620   [ 🍴 −54  🍸 −24  ⊗ −23 ]                     ← the working, not

**A TERM is one step of a sum whose answer is drawn beside it**, and it carries
no currency mark. **A TOTAL is read on its own**, out of the sum that produced
it, and it does: the net beside a name, a block's own head, a rule's take, an
amount somebody is to hand over. **A figure in a SENTENCE keeps its mark too**,
because prose has no column to state the currency at the head of.

*Why.* The working is where a currency is repeated most and needed least: six
marks down one line are six copies of a fact the answer beside them already
states, in the place on the screen with the least room for them. It is also
what makes the row read as arithmetic — `−500 + 2,120 − 54 − 24 − 23 = +$1,519`
— which is the thing a person checks their own figure with.

| Screen | The working, unmarked | The answer, marked |
|---|---|---|
| `/settled`, `/watch` | the whole annotation line: the poker result, both stacks, every spend, a repayment, the step | the net beside the name |
| `ScoreBreakdown.tsx` ⚠ | the night row's pairs, and the rolled-up spend figure | the night's net |
| `ScoreBreakdown.tsx` ⚠ | `5,500 in, 5,500 out` on its At-table closing row | the `$0` beside it |
| `/deductions` | the formula line's terms, and `5% of 2,120` on a working row | the net; the charge on the right of the row |
| `/settle-up`, E5 *It doesn't add up* | `in 500 · out 2,120` under each name | the row's result |
| `/settle-up`, E4 | the net chips | each transfer |
| `/session` | `23:15 · out 2,120` on a settled slab | the row's result; what each player is in for; the cards at the top |
| `/count-up` | — | every figure: the gap, the two sums, the row facts, the results |
| `/player` | — | every figure: the card, the receipt, *After deductions* and its total |

⚠ **`ScoreBreakdown.tsx` IS DRAWN BY NO SCREEN TODAY**, and it was swept with
the rest for when it is. Three comments in this repo and one in `myStats.ts`
say `/stats` and `/games` draw the night row with it; both import `GameRow` and
`NightsChart` and neither imports this file at all. Found on 19 September by
going to screenshot the change and finding no screen to photograph. Its figures
are right by the rule above and the contract test holds them there, but nothing
renders them — **open**: either a screen picks it up or it goes, and until one
of those happens every note pointing at it is describing a drawing nobody sees.

### The two screens the rule is off, and why

**E2 Count up and the player card mark every figure** — 20 September, the
owner's call, photographed on a phone. Both are workings by the definition
above and both were drawn as such for a day: E2's two sums under the gap that
is their difference, and `In for` less `Counted` coming to `Night`.

**What that missed is the SIZE.** The rule earns its keep on an annotation
line — five or six terms at 12.5 points under a name, where the marks are
repetition and the row beside them states the currency once. These two screens
state their figures at 22 and 28 points, at the top of the screen, with one or
two to a block: at that size a bare `15,400` or `8.5k` reads as a quantity of
something rather than as money, and there is no crowding for the rule to
relieve. A figure a person reads first is a figure that says what it is.

**It is per screen and not per figure**, which is the other half of the call: a
sheet that marked its headline three figures and left its receipt rows bare
would be drawn two ways at once. So the player card's *After deductions* block
carries the mark on every row as well, though it is a working with its answer
under it by every other test in this section.

**And it settles a disagreement the rule had made.** E2's block and the settled
night's `CHIPS` block state the same two figures about the same night, one
screen apart; for a day one drew them unmarked and the other marked, on an
argument about which block's subject was the difference. They agree now.

`moneyScreens.contract.test.ts` holds the exemption as an ABSENCE — neither
file may call an unmarked formatter at all — because the drift to guard against
is the next sweep pulling them back in on the strength of the rule alone.

**Unmarked figures keep the threshold they were measured at.** `fitFor` takes a
decade off per glyph of symbol (B33 above); an unmarked figure has no glyph to
make room for, so `formatToFitUnmarked` and its signed twin use `exactBelow`
itself and skip `tight()`. A working line is therefore the one place in the app
where a Swiss club and an American one read the same digits at the same width.

*What holds it.* `moneyScreens.contract.test.ts` names every working above and
the answer it comes to, and goes red if either half changes — it is in the fast
check because this is a rule about every money screen, and those come undone a
file at a time. `ui-journeys.mjs` asserts it of the rendered settled row in both
directions, on both views: no term carries a mark and the net does. Asserting
only the absence would pass on a screen that had lost its currency altogether,
which is the failure this rule could actually cause.

## Rounding, and the one setting that means two things

`design/handoff-E2/docs/E2-rounding.md`, cut 31 August. **The step is set at the
count and governs the night**: stacks snap to it as they are entered, the nets
are computed from the rounded stacks, the transfers derive from the rounded
nets, and the difference goes to the piggy bank — the only place the addendum
allows it to go.

**It is the setting this app already had, doing one more thing.** `RoundingMode`
has been on the night since rev 18, snapshotted like the rules, and until now it
reached exactly one place: how coarsely a RULE DIVIDES, so a bill share came out
at $60 rather than $56. The `/rounding` sheet said so at length, under a heading
reading *What it does not touch* — "nothing anybody counted… a chip count is a
chip count, and rounding a result would be inventing or destroying money".

That objection was right and the addendum answers it rather than ignoring it:
the money invented or destroyed is `Σ rounded − Σ raw`, it is computed **once**
instead of six times, and it is given a name and somewhere to go. Six nets
rounded independently sum to something the table has not got; three stacks
rounded and one remainder named do not.

**One setting, not two.** A table settling in fifties wants both effects, and
two controls both called Rounding meaning different things is exactly how an
interface starts disagreeing with itself. So the step is one value, read two
ways — `stacks.ts` for the counts, `granularityOf` for the divisions — and the
sheet is one sheet with several doors into it.

**Where it is, and who owns it.**

| Screen | What it does |
|---|---|
| **E2 Count up** | Owns it. The bar sits under the balance block, above the list, in every state including before the first stack is counted. |
| **E4 Settle up** | Shows it above the transfers, valued `+$16 → piggy`. Changing it here recomputes the list underneath. |
| **E6 Settled** | Shows it under the rule-outcome block, and only when the night actually rounded. Read-only: rule 8 locks the step once the night is closed. |
| **Money rules / club rules** | The existing `RoundingRow` — a captioned rule row with a sentence — reaching the same sheet. The club scope is the default a night copies when it opens. |

`RoundingBar` is the addendum's row and `RoundingRow` is the money-rules entry;
both read their words from `ruleText.ts`, so the several places that name the
step cannot drift apart.

**One sheet, two sets of sub-lines** — frames `5b`/`5d` against `4b`/`4d`, and
the difference is which question the step is being asked. E2 is entering stacks,
so a step is worth knowing as the worst distortion it puts on ONE stack: *No
stack moves by more than $3*. E4 has counted them and is looking at a list of
payments, so a step is worth knowing as what it costs the tin and how many
payments it leaves: *+$16 to the piggy bank · seven transfers*, and `Off` states
the tin's whole total instead because there is no remainder to name. The
paragraph at the top of the sheet swaps with them; both strings are the board's.

The route says which: `/rounding?scope=night&from=settle`. **It is four whole
re-settles, one per step, and that is deliberate** — the remainder and the number
of transfers are both downstream of every rounded stack, every rule and the
matching that pairs debtors with creditors, so working either out on the screen
would be a second implementation of `settle()` with nothing checking it. Locked
by `rev15-night.test.ts`, "E4 — the rounding sheet states what a step would
cost".

**The steps changed with the meaning.** Dollar · 10s · 100s · 1k became
**Off · $10 · $50 · $100**, which are the four the addendum names and the four a
room actually counts in. `thousands` and `cents` are still in `RoundingMode` and
still resolve — an old night settled at either re-derives to the figures it
closed with, which is the whole reason the mode is snapshotted — they are simply
no longer offered.

**Two things the addendum does not cover, and what this build does.**

* **No piggy bank, no snapping.** The remainder has exactly one permitted
  destination and a group without a piggy-bank rule has not got it. Settling
  anyway would hand the table money nobody put in, so their stacks settle as
  counted and the step goes on doing what it always did to the rules.
  `SettlementResult.rounding.on` is what says which happened. **Open**, in the
  sense that no frame draws the sheet in that state.
* **Set before the count as well as at it.** The doc says E2 owns it; the game's
  own settings have reached it since 30 August, because a group playing for
  thousands played the first hand on whole dollars. The addendum's own open
  item 1 asks whether the group's rules carry a default step rather than
  forbidding one, so both doors stay.

⚠ **One string is not drawn**: the closed-night sheet's second line, *"This
night is closed. What it settled at is part of the record now."* Rule 8 names
the state and no frame shows it; written to the grammar of the body copy above
it and flagged in `rounding.tsx` rather than passed off as decided copy.

## The settled night, and which board it is drawn from

**The frame is the rev-18 E6 frame, and that is a reversal worth stating
plainly.** `13-after-the-night.md` says of it, in bold, *"Do not build this
layout"* — superseded by `1C` from `design/Player History.dc.html`, which is not
in this repo — and `design/handoff-E6/`, cut 30 August, then drew its own
replacement: one compact `PRIZE POOL` line with a status pill on it, the player
rows under it, and a deductions block with a `TOTAL` row at the foot. That is
what shipped, and it is what the owner replaced on 1 September, pointing at the
rev-18 frame instead.

So the layout on screen now is the frame in
`docs/screen-specs/Screens - After the night.md` § E6 — the pixel source, every
dimension inline — and it is the layout every one of those documents supersedes.
**It is the owner's call and it is deliberate; it is not a session losing track
of which cut wins.** What it carries forward is what the frame does better: the
three figures across the top read as one sentence about the night, and the
rule-outcome rows say where the money went, which the handoff-E6 block never did.

**Every decision the later cuts made is still in force.** The frame is the
layout and nothing else:

* `PRIZEPOOL` / `ENTRIES` / `DEDUCTIONS`, not the frame's `THROUGH THE TABLE`
  and `OFF THE TABLE` — `E6-results-columns.md` renamed them and the summary
  uses the new words.
* **Hairline rows, no fill, in both themes.** The frame washes every row green
  or red; B23 is what that cost, and `ui-audit.mjs`'s `tinted-result-row` holds
  it. The colour is on the figure and nowhere else. This is the one place the
  frame is overruled on colour rather than followed.
* **`Piggy bank`, never `Kitty`.** The frame draws `Kitty · held by the group`.
  `kitty` is the stored value of the destination and no reader ever sees it —
  `destinationWord` in core owns the spelling.
* **The row states the whole night**, not `in $500 · out $2,120`. See below.
* **No status pill.** `handoff-E6`: a confirmed result states no status of its
  own. The word `settled` is the last term of the meta line, which is where the
  frame puts it too.

**`Full ledger` has somewhere to go now, and the footer is the frame's again.**
It draws a pair of outlined buttons at the foot, `Full ledger` and `Close`. That
left slot held `Who has paid` until 1 September, with a note saying why — there
was no full ledger in this app — and saying what would replace it: *put `Full
ledger` there the day there is a ledger to open*. `02-E6-results-row.md`, cut 1
September, is that day. It keeps the four-column table `7e` "as the full-screen
variant behind the *Full ledger* button, where columns are worth the width", and
`/ledger` is that screen — the same four terms this row says as a sentence, said
as a table, off the same `resultColumns`.

**`Who has paid` went back to being a chip** in the flexible space above the
footer, which is where it was before it borrowed the slot. The deviation it
represents is unchanged and still the one to answer first: E6 says payments live
on E7 "reached from elsewhere", elsewhere is not drawn, and `/settled` is the
only route into `/payments` in the app.

**What `Full ledger` is still NOT** is the entry list — which rebuy, which
spend, at what time. No board draws one, and `/ledger` does not pretend to be
it.

**And the top-right corner stays empty.** The frame draws a home glyph and
`Share` in it, and the E4 frame draws a home glyph and `Edit`. `09-navigation.md`
is FINAL on chrome and wins over anything drawn: a pushed screen has a round
back button on its title line and *nothing at all* in the top-right. `Share` on
a settled night has no destination either — `/share` is one person's share of one
rule, and the watcher link lives in Settings — so this is not a control being
withheld, it is a control with nowhere to point.

## Settings, and the four questions it asked as one

**`/settings` — 20 September, B90 and B91, and there is no cut for any of it.**
Settings is drawn by no handoff, which this file has recorded by having nothing
to say about it. The owner asked what the sign-in statuses on the screen mean.
Answering took four paragraphs, and that was the finding.

*What it was asking.* Four independent questions, drawn as though they were one.
Whether this build has a server at all (`configured`). Whether there is a
session on this phone (`session !== null`). Whether the server still accepts it
(`checkConnection`, only when tapped, landing as a note below a list of
controls). And whether the book has actually reached the server (`backupLine`,
under a heading that said *This night* while counting the whole app's queue).
Each was correct about its own axis. A host had to join them up — and in one
state they contradicted outright, because an empty queue read as **Backed up**
on a phone that had no account and had never sent a byte.

*What was built.* Two pure functions and no new controls.
`src/lib/who.ts` replaces `session !== null` everywhere it meant "signed in":
three answers, `nobody · anonymous · person`, because a watch link and a claimed
seat both leave a real anonymous session behind. `src/lib/accountLine.ts` is the
status, computed from every fact at once and rendered as the first row of the
Account section, with the sentence under it and the queue's error under that.

### Three strings decided here against no doc at all

1. **The watcher sentence.** *"This phone holds a watch link or a claimed seat,
   not an account — it can read somebody else's night, and it cannot keep your
   own. Sign in to put your nights on the server."* There was no copy for this
   state because nothing in the app believed the state existed: a watcher was
   told **Signed in as unknown** and handed the host's controls. It is the
   longest of the three and the first thing to look at.
2. **`Saved on this phone`, without a count.** The counted form is
   `docs/storage-and-sync.md`'s own. A phone that cannot send does not gain a
   queue depth by being asked, and `Saved on this phone · 0 waiting` reads as a
   failure to send nothing.
3. **The section heading `This phone`, which was `This night`.** One word.
   Moving the status row into Account left that heading over two controls that
   copy and restore every night on the handset — it was already wrong for the
   row it lost, which B84 flagged and `docs/storage-and-sync.md` carried as
   open. This closes that flag rather than adding one.

### What is deliberately unchanged

*No new control.* `connection.ts`'s verdict on a refused sign-in told the host
to *"Forget the sign-in below"*, and there has never been such a row — only
`Sign out`, which is what clears it. The sentence now names that row, and the
verdict is the status line rather than a note three rows down, so it is read in
the right place. ⚠ Whether a refused sign-in deserves a control of ITS OWN is
still open: `Sign out` calls the server with a token the server has already
rejected, and it is this session's reading of supabase-js — not something
tested here — that it clears the local session anyway.

*`anonymousSignIns` is still computed and still shown nowhere.*
`checkConnection` reads whether the project will issue anonymous sessions, and
with that toggle off **every watch link and every invite code the host hands out
fails**, for everyone, silently. The app knows and says nothing. Open, and the
most valuable thing left on this screen.

*The two directions are still two buttons with no direction in their labels.*
`Sync now` and `Fetch my nights` run opposite ways, which the code argues for
correctly; neither says which way, and neither reports when it last ran.

## The currency, changed from Settings — 14 December

`/currency` is a sheet (it ends with a Save) opened from the Currency row on
Settings, for the admin only; a member still reads the row as a fact. It is
`setClubCurrency`, the same write O1's currency step makes, so a group that
played under the wrong symbol no longer has to open a game to correct it.

**Retrospective, and nothing converts.** The currency is on the group only and
every figure is drawn through `lib/money.ts` at call time, so every night —
settled and live — reads back under the new symbol at the same number. That is
what the owner asked for (Kaklebi, USD → GEL, set on the live book the same
day).

**The currency now comes down on a pull** (`importRoster`) — the one setting
that does, unless this phone has its own settings change still queued. Before
this a member's phone kept the symbol it was made with forever.

⚠ COPY NOT DRAWN: the title *Currency*, the group name as sub, *Save*, and the
note *Every night in this group, past ones included, is shown in the new
currency. Nothing is converted — the numbers stay the same.* Not yet seen on a
phone.

## The end time, and the one edit a settled night allows

**`/end-time`, `/count-up` and `/settled` — 20 September, B87, and there is no
cut for any of it.** The owner asked to be able to put the game's end time in by
hand, because a night whose totals do not add up is finished the next day. What
the reading found was worse than a missing feature: the end time every night
recorded was the moment the host tapped Settle, because the function that stamps
the honest one had never been called by anything but a test. The bug entry has
the mechanism.

*What was built.* End game stamps the end of the night, which is what
`setStatus('counting')` was always for. A new sheet, `/end-time`, types a
correction as a day and a four-digit clock. It is opened from a `TermBar` row on
E2 Count up and from the same row at the foot of `/settled`.

### Five things decided here against no doc at all

1. **The sheet is not drawn by any handoff, and neither is its copy.** Every
   string in `end-time.tsx` was written for it. `CLAUDE.md` says a missing
   string is flagged rather than invented, and this is the flag: the sub-line,
   the two refusals, the chip captions `THE NIGHT` and `LATER`, and the label
   `Ended · 03:12` are all this session's words and are the first thing to look
   at. Nothing else in the change depends on them.

2. **It is a day AND a clock, not a clock.** The whole case is a night that
   crossed midnight and was settled after a sleep, so `03:12` does not say
   which `03:12`, and the two readings are twenty-four hours apart on the figure
   that dates the night in Sessions, on the home card and in the book. The day
   control offers the night's own date, the morning after, and today — plus
   whatever day the night is already stamped with, so a control can always
   express the value it is showing.

3. **The row is on E2 under the rounding bar, not in the header block.**
   `design/handoff-count-up-header/` retired the two-column card for the signed
   gap, the percentage and the two sums, with no eyebrow and no verdict strip.
   Putting a clock in it would be putting back a term that cut removed, on the
   one block whose whole argument is that nothing in it can truncate. Under the
   bar it reads as what it is: a term of the night, beside the other one.

4. **On `/settled` it is a row of its own and NOT the meta line**, although the
   meta line is where the figure is shown. That row is the one place in the app
   where text and a control compete for a width, it has been cut for truncation
   twice — B81 and B82 — and the chevron that makes a row a door would come out
   of the same 145 points. A row at the foot, beside the locked rounding bar,
   costs the line nothing.

5. **`TermBar` is a second component and not a change to `RoundingBar`.** It is
   the same geometry deliberately — same 45, same hairlines, same 22pt edge — so
   the two rows stack without a seam. It was not folded into `RoundingBar`
   because that component is drawn by three screens and this change is about
   none of them, and B14's lesson cuts both ways: one component makes the next
   fix reach every caller, and a shared file edited for a reason that is not its
   own makes it reach callers that never asked.
   **Open:** fold `RoundingBar` into `TermBar` next time that file is opened for
   its own reasons, and the two rows stop being able to drift.

### The one thing here that is genuinely new behaviour

**A settled night can be edited.** Nothing else in this app changes a closed
record, and the argument for it is narrow enough to be worth stating: an end
time is not a figure. Nothing recomputes from it, no figure on `/settled` moves
with it, and the server's guard against editing a settled night is on the
`settlement` table rather than on the `session` column. `08_end_time.sql`
asserts that rather than assuming it, along with the other three rules the
correction rests on — that the column may move on a settled night, may not be
set on a live one, and may not be cleared.

The rounding bar directly above it stays locked, and the contrast is the point:
every figure on that screen was derived at the step, and none of them was
derived at the clock.

## Sessions and My stats — the book

`design/handoff-sessions-stats/Artboards - Sessions and Stats.dc.html`, frames
`1a`, `2a`, `3a`, cut 9 September. The two screens a player reads between
nights, and the row every list of games in the app now draws.

    Tue 4 August                                          −$493  ›
    👥 8 players   🕐 3h 40m

**One row, three lists.** `GameRow` is Sessions, `Last games` on My stats, and
anywhere else a night appears as a line. The only differences are a size — 56
rather than 60 on `Last games`, *"because this list is a sample, not the
destination"* — and the group name, which `Last games` prints first because it
spans clubs and Sessions does not.

**No rules between rows.** Separation is the row height alone, the same
decision the session-views cut made one screen further on, and for the same
stated reason. Only two things per row are at full brightness: the date and the
figure.

### Sessions

Was `My games`. The 40-point period total at the top of it and its three period
tabs are **gone** — both were a second copy of what My stats already draws, and
two screens each carrying their own total is exactly the drift this batch keeps
finding. The screen is the list, top to bottom, with the group dropdown on the
meta line. **The count is gone from it** — it read `8 nights · newest first`
until the owner ruled on 4 November that it said what the list already shows.
The row stays for the control, with nothing on its left.

**The meta line has a floor under it and the text-only one does not** — 14
points, `chrome.metaPadBottom`, on `Screen`'s `metaRow` alone. A line of
13-point text needs none: the first element of the body brings its own margin
and the two together are the gap the boards draw. A line with a 34-point
dropdown on it ends at the button's edge, so the first row of the list landed
on `All groups` here and on `Final, detailed` on the past session — B68,
reported off a phone on 9 September. Fourteen is
`design/handoff-session-views/`'s own `8 22 14`, taken over the sessions-stats
cut's 12 because the taller row is the one being spaced. `meta-row-floor` in
`ui-audit.mjs` is the audit's first assertion about a GAP rather than a
collision, and it measures the row's content rather than its box, because
padding lives inside the box.

**Tapping anywhere outside the group menu closes it**, and that is the
control's own doing rather than this screen's — `Dropdown` hangs a backdrop off
its anchor, so the same gesture works on Sessions, on My stats, on the past
session and on `/watch`. The screen's only part in it is the `zIndex` on the
chrome slot the control sits in, without which the body paints over the
backdrop and over the menu's own rows. B77, and
`Dropdown.dismiss.test.ts` holds both halves in `npm run check`.

**And a gap of 8 between the line and the control, not the title row's 12** —
B82. This row is the only place in the app where text and a control compete
for one width, and at 120% text `9 nights · newest first` was two points over.
No board draws anything between the two, so the gap is the one dimension there
that can be spent. `meta-line-truncated` watches the result, in both screen
passes: `ui-audit.mjs` for the routes it can open cold, and `ui-journeys.mjs`
for the settled night, which only exists once a night has been played.

### My stats

Three blocks: the figure card, the graph, `Last games`.

* **The figure card** carries the period's net over `6 games · 25 h`, the
  period tabs inside it, and two stat pairs under a divider. The tabs live in
  the card because the figure is what they change.
* **The group is a dropdown and the period is tabs**, which is the cut's own
  split: a three-way with short labels a reader flips between is tabs, and a
  list that grows with every club joined is a dropdown. A chip row for the group
  costs a 54-point band.
* **Both are persisted and shared with Sessions** — `bookStore`. Scoping the
  book to one club scopes the book, not the screen.

### The graph, and the rule behind it

`nightsChart.ts` was a round-number ladder — the scale rounded UP to a figure a
person could read off an axis. There is no axis now, so rounding only ever
shortened every bar. The rule is the handoff's:

    peak = max(|result|)      k = 38px ÷ peak
    height = clamp(round(|result| × k), 3, 38)

The floor went 2 → 3, because 3 is what survives a phone's own rounding onto
its pixel grid. **The handoff's worked window is asserted row by row** in
`nightsChart.test.ts`: it is the one place the rule is written as numbers
rather than as a formula, so a change to the band, the floor or the rounding
shows up as a row that no longer matches the document.

**The break-even night** is the one new hue in this app, and it earns the
exception the top of `tokens.ts` refuses everybody else. A night at exactly zero
has no height to derive: green would call it a win, red a loss, and nothing
would lose it from a graph of eight. It gets 2px of `#E8B84B` above the baseline
and 2px below, it keeps full colour while another night is tapped — 4px of mark
cannot survive being dimmed to 34%. **It does not label itself** — a
departure from the cut, which drew `$0` over it as the only column whose height
says nothing. The owner ruled on 4 November that it reads like every other
night: no figure on the graph until a column is tapped, and then in the readout
(B103).

**The readout** is one state with one timer counting from the last tap: figure,
bar, white date label and brightened baseline slice arrive together over 120ms,
hold 2750ms, and leave together over 400ms. A change of group or period clears
it at once — the chart takes a `cleared` prop for exactly that, because those
two things happen on the screen and not in the card.

### Decided against the handoff rather than by it

* **The eyebrow is the stretch and nothing else** — `August`, `2026`,
  `Since Aug 2026`. The handoff draws `This month · August`, and the owner took
  `This month` off on 15 September: the tabs say it already, `Month` is lit
  directly above the words, and a card whose every figure belongs to the period
  does not need to be told twice which period it is. **`All time` gained what
  the other two always had** — the stretch it covers. For a book that is the
  month it opens in, so the card reads `Since Aug 2026` over the total, from the
  earliest night in the SCOPED history: a reader narrowed to one club is
  told when that club's first night was, because the figure beside it is scoped
  the same way. `myStats.sinceTitle` computes it and `myStats.test.ts` pins all
  three strings; on an empty book it falls back to `All time`, there being no
  first night to name. **The month is short there and long on the `Month` tab**,
  which is not an inconsistency but a measurement: the eyebrow shares its line
  with the three tabs and has 143 points on a 360 phone, where `Since September
  2026` needs more and wrapped the line on eight months of the twelve.
* **The group control is in `trailing` on My stats**, which `docs/09-navigation.md`
  leaves empty on a pushed screen. This is the one screen that fills it: the
  handoff draws it on the title row, this screen has no meta line, and a band of
  its own costs 54 points at the top of a screen three cards deep. **Open** — it
  is the second thing this batch has put in a corner doc 9 reserves, and the
  first (`Share` on the past session) was refused. The difference is that this
  one is a control with somewhere to point.
* **The period card's tint is a third exception to `tinted-result-row`** (B23).
  The rule is about a LIST of rows banded green and red, where the band
  re-states a ranking the figures already give. This is one card, one figure,
  and the win colour at 13% whether the month made money or lost it. A losing
  month on a green wash is the thing to look at if it is ever reopened.
* **`hoursPlayed` is the elapsed table time**, not a cards-down figure. The
  handoff flags that it wants the latter and that the app does not record it.
  **Open**, and it is the handoff's own open question rather than a departure.
* **~~The counts on the seeded history are invented.~~ The seeded history is
  gone — B79, 15 September.** `sampleHistory.ts` was eight nights in two clubs
  that nobody had played, and every figure on this screen was computed over them
  and the reader's own together. It was honest when written: the phone held one
  night, and a screen with one row on it is not a screen. It stopped being
  honest when `importNights` made the phone able to hold every night the server
  has, and nothing marked the moment. Both screens now read `useMyNights()` —
  every settled night on the device, resolved through the engine — and a phone
  that has played nothing draws the empty state it already had.
* **A row under `Last games` opens the night it names.** Recorded here as open
  until 15 September, on the grounds that the phone held one night and there was
  nowhere to route to. That was true when it was written and had stopped being
  true: a row now swaps the store's night by id and then pushes, which is `goTo`
  on home, in that order and for the same reason.
* **The group menu closes on a tap anywhere outside it** — 15 September, B77.
  Not a departure so much as a behaviour no cut states: the handoff draws the
  menu open and closed and says nothing about what dismisses it. `Dropdown`
  owns the backdrop, so the answer is the same on My stats, on Sessions and on
  the past session, where it used to be three different answers.
  ⚠ **Its journey check moved to the settled night** in the B79 merge: it was
  written against `stats-scope`, which only had a menu because the invented
  history put two clubs in the book. The rule it protects is `Dropdown`'s and
  every caller shares it; `session-view-control` is three options that are
  always there. See B77 and B79 in `docs/bugs.md`.

## The past session, read three ways

`design/handoff-session-views/Artboards - Session Views.dc.html`, frames
`10a`–`10d`, cut 9 September. It supersedes the 8 September score-breakdown cut
**on `/settled` and `/watch`, and nowhere else** — `/stats` and `/games` keep
the rolled-up night row below, which this cut does not speak about.

    1  Dana                                              +$1,519
       +1,620                        [ 🍴 −54  🍸 −24  ⊗ −23 ]

**One list, three views, and a control in the meta line.** The rank line never
moves between them; only the annotation under each name, the block under the
table and the footer button. That is the layout's whole claim and it is why the
view is a property of the row rather than three components.

| View | Right-hand figure | Annotation, left | Annotation, right | Block | Button |
|---|---|---|---|---|---|
| Final, detailed | settled net | the poker result and the step | every spend, itemised, in a tinted group | `DEDUCTIONS` | `Who pays whom` |
| Final, grouped | settled net | both stacks and the step | the marks, then one bone figure | `DEDUCTIONS` | `Who pays whom` |
| On table | cash-out less buy-in | both stacks | the words `before spends` | `CHIPS` | `See the final result` |

**Nothing on the annotation line carries a currency mark**, in any of the three
— the working is unmarked and the net beside the name is not. That is the app's
rule now rather than this screen's; see *A working is unmarked and its answer is
not* below.

**The view is persisted per user, not per session** — the handoff's own rule, in
`sessionViewStore.ts` beside the theme, read once at startup.

### What changed on the screen, and why each one is a decision

* **No rules between rows and no chevrons.** Separation is the 60-point row
  alone. The handoff is blunt about it — *"an earlier version fenced every row
  and read as noise"* — and that earlier version was ours, from 8 September.
* **A rank number** opens every row, 15 wide and dim, so the list reads as a
  ranking without the figures carrying that job as well. The order differs
  between Final and On table by design; the number follows the list.
* **The name is 17/400, not 16/600.** Only two things on a row are at full
  brightness — the name and the right-hand figure — and everything else is
  annotation. Weight separates the two lines, not colour.
* **A warmer bone.** `annotation` (`#8C8578`) and `annotationStroke`
  (`#6E6A62`), NOT `offTable` (`#D9D3C4`). Both mean money that left the table;
  on this screen the annotation line has to sit clearly under the name, and at
  `#D9D3C4` it competed with it. `offTable` keeps every other screen.
* **The row opens the player**, and the tinted group opens the deductions
  instead — the one thing on a row with more to say than a figure.
* **The menu is a menu.** It is anchored to the control, 226 wide, and
  everything behind it drops to 32% — the list and the block, not the chrome,
  because a dimmed control reads as disabled at the moment it is being used.
  Tapping the dimmed half closes it rather than acting.

### What came off the screen to make room

Eight players have to fit without scrolling — the handoff's own budget is *"with
8 players the list is exactly 480 and the screen has no slack"*.

* **The totals card** (`Money in play $5,000` with the amount left to move).
  Both figures survive: the money in is the `CHIPS` block's `In` row, and what
  is left to move is the whole subject of `/payments`, which the button opens.
* **The deductions ledger** became the block under the table — the same rows,
  one line each instead of three, under the list instead of over it.
* **The segmented control**, which held two of the three views and could not
  hold the third.
* **The meta line is the two wall-clock times and nothing else** —
  `20:05 → 06:38`. It has been cut twice. The control shares that line and
  leaves about 200 points for the text, so on 9 September the two times came
  off and it read `Settled · 3h 17m · 6 players`; at a ten-hour night with
  eight players that still ran past the control and lost the count mid-word
  (B81, off a phone on 15 September). **The second cut is the one that holds
  because it is about width rather than count**: every other term grows with
  the night's own figures — the elapsed at a hundred hours, the count at ten
  seats, a longer currency taking the rest — and two clocks are thirteen
  characters at every night the app can record. The span between the times is
  the elapsed, the list is the players, `/log` has every stamp; the status word
  was unreachable, since a night with no result gets the *Not settled* screen
  instead. `nightSpan` in `elapsed.ts` draws it, so this clock is the clock
  every other screen prints.

### Decided against the handoff rather than by it

* **Final, detailed prints the poker result, not the two stacks** —
  19 September, the owner's decision, and the only one of the three views it
  touches. The handoff draws `↓ −$500  ↑ +$2,120` under every name in all three;
  on this view that is the two numbers a reader has to subtract to reach a
  figure the row already prints, under three more figures that are the
  deductions coming off it. One term per step of the sum is what the sum reads
  as, so the line is `+1,620` and then what the evening took, and it comes to
  the net beside the name.

  **And it is drawn with no word in front of it**, which it carried for half a
  day: `game +$1,620` was the grammar `resultFormula` writes a night in, and on
  a formula line — E3's, the player card's — that word earns its place beside
  `food` and `piggy`. Here the other terms name themselves with a MARK rather
  than a word, and the poker is the one term that needs no telling apart: it is
  the first figure on every row, it is the only one there on a night that
  charged nothing, and the screen it is on is a list of poker results. A word in
  front of it was labelling the subject of the screen.

  **Nothing is lost, and that is the condition.** On table is the view with both
  stacks on it, one row each, and the `CHIPS` block totals them under the list —
  so a person checking what somebody put in has a view that answers it, which
  Final, grouped also still draws. The figure is `SettledRow.atTheTable`, the
  engine's `grossResult`, so it is the same figure On table ranks by and the
  screen adds nothing up. **Held by two legs of `ui-journeys.mjs` rather than
  one**: On table carries exactly two stacks and no `game` term, Final, detailed
  carries a `game` term and no stacks, and the `game` column sums to zero the
  way the On table column does.
* **`Share` is not drawn**, though `10a` puts it top-right and argues the slot
  is allowed because the screen is a destination rather than a wizard step.
  `docs/09-navigation.md` is FINAL on chrome — a pushed screen has nothing at
  all in that corner — and `CLAUDE.md` gives it the last word over anything
  drawn. It is also a control with nowhere to point: `/share` is one person's
  share of one rule, and the watcher link lives in Settings. **Open**, and it is
  the same open question it was under the rev-18 frame.
* **`held by the group`, not `jar collects`.** The handoff writes the second in
  the block's holder column. `Piggy bank, never Kitty` has been the rule since
  the money rules were written, `destinationWord` owns the spelling, and `jar`
  would be a fourth word for the same envelope on one screen.
  **Superseded 13 December, owner on a phone (B138):** the holder column is
  names only, for every kind — the bill's fronters, the piggy bank's or fee's
  collector — and empty where nobody holds it. No sentence in it at all; the
  rule's name on the left is the reason.
* **The block's first column is the rule's own name**, not a category. This
  app's rules are named by the group — `Kitchen & drinks`, `Group piggy bank` —
  where the handoff's night has generic Food / Drinks / Piggy. The name is
  read off the night's own snapshot, so a night settled under an older rule
  still names the rule it was settled with.
* **The annotation line wraps.** The handoff draws it on one line and at its
  own figures it is; a night in the hundreds of thousands puts `−$117,600` in
  the tinted group, and pushed right by `margin-left: auto` that ran past the
  page margin. `ui-journeys.mjs` plays the night at three scales and found it.
* **The rank uses `dim` (`#7F8187`), not the handoff's `#5E6067`.** `dim` was
  raised off that neighbourhood on purpose to clear the contrast floor.
* **⚠ The light theme's five new tokens are derived, not drawn.** The handoff
  draws dark only. See the note in `tokens.ts`. **Open** until a board draws
  this screen in light.

### What holds it

`ui-journeys.mjs` plays the night through and asserts, at three currency
scales: that the screen opens on Final detailed with a list under it, that the
control opens a menu carrying all three views, that picking one swaps the list,
that the On table column sums to zero, that the chips block states both sides
and what it leaves out, that the deductions block totals itself and names who
fronted each bill, that On table draws both stacks under every name, that a
Final row carries its poker term and no stacks and at least one row its spends,
that the poker column sums to zero, that every figure on the annotation line is
unmarked while the net beside it is not — on both views, that a fronted bill shows both
figures behind one mark, and that eight rows fit above the block, and that a tap outside the open menu closes it
without opening whatever was under the finger. `ui-audit.mjs` gains the tinted
group as a second named exception to `tinted-result-row`, for the same reason
the bone tray was.

**That last one is the app's only live check on the dismissal**, and it is on
this screen for a reason worth writing down: the view control carries three
items whatever is in the book, where the group control on Sessions and on My
stats draws as plain text until the reader has a night in it — and the journey's
night is the seeded demo one, which the book leaves out. So the group menus were
driven by hand in the built app on 16 September, on a real night played and
settled through the UI, and what is pinned in `npm run check` is the property
that made them work rather than the gesture itself.

## The row is glyphs now, and it is one row drawn in one file

`design/handoff-score-breakdown/Score Breakdown Icons.dc.html`, turn 6, cut
8 September. It speaks about the results ROW and the Final / At table toggle
over it, and about nothing else on any screen — everything else the 6 September
game-end cut and rev 18 say still stands.

    Dana                                                        +$1,519
    ↓ −$500   ↑ +$2,120  │  🍴 −$54   🍸 −$24   🐷 −$23

**What it replaced was words.** `in 1,500 out 2,000 bill 50 +100 back piggy 50`
said everything and took the whole row to say it, which is why `piggy bank` had
already been shortened to `piggy` on 8 September to stop the line wrapping at
eight players. A 15-point glyph and a signed figure is a quarter of the width of
a word and a bare number, so five pairs now fit one line at 360 where two words
and two figures did not.

**Every figure is signed, and that is the point rather than a detail.** The row
reads as arithmetic — `−$500 + $2,120 − $54 − $24 − $23 = +$1,519` — so a person
can check the figure beside their name without opening anything. The minus is
U+2212, everything is tabular, and absent pairs are dropped rather than zeroed:
somebody who was charged nothing shows no glyph, not a `$0`.

⚠ **`/settled` and `/watch` moved off this row on 9 September** — see the
section above. What follows describes the row `/stats` and `/games` still draw,
which the session-views cut does not speak about, and the history of how one
drawing replaced four.

**`ScoreBreakdown.tsx` was the only drawing of a finished night in the app**, and
that is the change that mattered more than the glyphs. Four screens drew one fact
in three shapes: `/settled` had the line of words, `/watch` had R1's three
stacked blocks, `/stats` and `/games` had a bare figure per night. They drift,
and they had — only `/settled` said what a night COST anybody. All four draw the
same component now, in one of its two layouts:

| Where | Layout | Why |
|---|---|---|
| `/settled`, `/watch` | `grouped` (`6a`/`6b`) | the room reads it together, so every deduction is on the face of the row |
| `/stats`, `/games` | `rolled` (`6c`) | months later, quiet by default — the spend glyphs and one bone total, tapped to itemise in place |

### What was decided against the handoff rather than by it

* **`bill → food` and `kitty → piggy`.** Not a new decision: `formulaWord` in
  `ruleText.ts` has spelled a bill "food" and the piggy bank "piggy" since the
  columns board, so the glyphs are those two words drawn.
* **The drinks glyph is implemented and unused.** The handoff's night spends on
  food and on drinks separately; this app has one `bill` destination and the
  seeded rule filling it is called *Kitchen & drinks*, so there is nothing for a
  second glyph to key off. It is in `Icon.tsx` because the approved set is the
  design record and because a night that grows a rule the app can tell apart has
  its glyph waiting. **Open:** if a group ever wants food and drinks as two
  rules, this is what draws them.
* **A host's fee and a next-pot rule print the word, not a glyph.** The handoff
  drew five glyphs and this app's rules reach two destinations it never drew.
  Dropping their figure is the one thing the row may not do — see B62, which is
  the bug that was — so they print `formulaWord`'s own `host` and `next pot`
  beside the figure. Flagged rather than passed off as decided design.
* **The step has no glyph and needs none.** It is drawn with the chips as a bare
  signed figure. No set draws it, and its sign is the only thing about it that
  is not fixed by its name.
* **`+$242` in the bone tray is BONE, like everything else in it** — and it was
  green for half a day, which was this file getting it wrong. The argument for
  the green was that it is the one figure in the tray that is money arriving, so
  a bone `+$242` beside a bone `−$54` might read as a second charge. The handoff
  answers that twice and both answers are better: **two colours only**, ink for
  the chips and bone for the spends, with no colour introduced for the feature;
  and **the sign is what says which way the money went**, which is the whole
  reason every figure on the row is signed. A `+` that needs a colour to be
  believed is a `+` that is not doing its job, and a coloured term competes with
  the one figure on the row that IS green or red. Caught by the owner on a
  screenshot, which is the second time this batch that a screenshot found what
  three passes of checks could not — none of them has an opinion about which
  figures may be coloured, only about what may sit behind them (B23).
* **The expanded row uses `raised`, not `#131317`.** The handoff's hex is not a
  token and `tokens.ts` is app-wide, which `CLAUDE.md` says belongs to a session
  running alone. `raised` is that colour's neighbour in both themes.
* **The active segment uses `raised` for the same reason** — the handoff draws
  `#2A2A31` and the token is `#26262B`.
* **The vertical rule uses `previewRule`** (.13) where the handoff draws .14.
  It is already the app's "one step stronger than a hairline".
* **One row open at a time is not enforced.** The handoff makes it the list's
  rule; the app has no list object here, so a row owns its own open state. Two
  open rows on a history list cost a reader nothing, where lifting the state
  would put an `expandedId` on five screens for it. **Open**, and cheap to fix
  the day a list wants it.
* **The chevron on a rolled-up row is the app's, not the handoff's.** The
  handoff draws it 13 x 13 on a 20 box with a 1.9 stroke in `#6C6E74`; the app
  has drawn every tappable row's chevron on an 8 x 13 box with a 2 stroke since
  Chrome A, and a row that ends in a different chevron from every other row in
  the app reads as a different kind of control. The COLOUR is a firmer no: the
  app's `dim` was raised off `#6C6E74`'s neighbourhood precisely to clear the
  contrast floor (it measured 3.54:1 on a card in the dark theme against a floor
  of 4.5), so drawing the handoff's hex would walk back an accessibility fix to
  match a board.
* **`At table` on the segment, `At the table` on the list's own heading.** The
  short form is the handoff's and has to fit a 34-point segment beside `Final`
  at every text size; the heading has a whole line. `ui-journeys.mjs` reads them
  as two separate assertions for exactly that reason.
* **The rows on `/stats` and `/games` navigate, and the rolled-up row only
  itemises in place where nothing else is asking for the tap.** They stopped
  navigating for half a day and that was B65 — the mistake was reading frame
  `6c` as a list of NIGHTS when it is a list of PLAYERS on one night. Its meta
  line says `8 players` and its back button says `Sessions`: it is the screen
  you reach FROM the list, not the list. A Sessions list whose rows open nothing
  is a dead end, which is exactly how it was reported.
* **~~Every row on those two lists still opens `/settled`, whichever night it
  is.~~ Closed 15 September, with B77.** The reasoning was that the phone holds
  ONE night and there is nowhere to route to; the phone has held many since
  `importNights`, and both screens were reading one of them. Each row now calls
  `openNightById` and then pushes — the swap first, the push second, exactly as
  `goTo` does it on home, or `/settled` paints the night you were looking at a
  moment ago.

### What was measured against the handoff, and what came back

Every type value on the row was read off the built screen rather than eyeballed
— `getComputedStyle` on `/settled` and `/stats`, at 393 — and the handoff's type
scale holds to the half-point:

| | handoff | measured |
|---|---|---|
| Name | 16/600 `#FFFFFF` | 16/600 `#FFFFFF` |
| Score | 17/700 `#6FCF97` / `#F0705C` | 17/700 `#6FCF97`, tabular |
| Figure | 12.5/600, tabular | 12.5/600, tabular |
| Segment, active / inactive | 13.5/700 / 13.5/600 | 13.5/700 / 13.5/600 |
| Reconciliation | 13/400 · 13/600 `#8B8D93` | 13/400 · 13/600 `#8B8D93` |
| Glyph, row / rolled-up spend | 15 / 14, stroke 1.7 | 15 / 14, stroke 1.7 |
| Tray | 3px 8px, radius 8, `rgba(217,211,196,.09)` | 3/8, 8, `rgba(217,211,196,.09)` |
| Gaps: inner / pair / glyph-to-figure | 6 / 11 / 4 | 6 / 11 / 4 |
| Track | padding 3, radius 11, `#16161A`, gap 3 | 3, 11, `#16161A`, 3 |

Three things did not, and all three are known:

* **The row is 59 points where the handoff says 58.** The head aligns the name
  and the score on their BASELINES at two different sizes, so the box is a point
  taller than either line. Fixing it means a fixed height on the head, which
  clips a name at 120% text — the point is not worth that.
* **The eyebrow is 11/700 and the note is 13/400**, where turn 5 draws 12/700
  and 12/400. Both are `/settled`'s own furniture from an earlier cut and are
  the app's section-label and footnote sizes everywhere; turn 6, which is the
  specification, draws no eyebrow at all. Changing them would make this one
  screen disagree with every other.
* **The screenshots are in Figtree and the phone is in SF Pro.** That is the
  handoff's own arrangement — `-apple-system` resolves to SF Pro on the device
  and to the web fallback in the preview — so a shot taken from the browser and
  the same screen on a phone are meant to differ slightly in letterform.

### And the row still has to fit eight players

The 8 September vertical pass got an eight-handed night onto the phone with the
head still on it, and the glyph row is taller than the line of words it
replaced — a glyph is 15 points where a term was a 12.5-point word. So every
line height on the row is written down rather than left to the platform's own
leading: 16 of padding, a 20-point head, 6 of gap and a 16-point line of pairs,
which is the handoff's 58. `ui-journeys.mjs` holds the list to eight rows above
the footer and reports the arithmetic when it fails, so any of those four
numbers growing is a red check rather than a phone.

At table is 7 rather than 8, which is the handoff's own difference and its own
reason: that tab closes on a reconciliation line — `$5,500 in, $5,500 out` /
`$0` — and the point of it is that the room reads the check without scrolling.
It is derived from the row having no spends on it rather than passed down as a
mode, because a row with no spends IS the At-table row.

### The bone tray, and the second exception to B23

The three spends sit in a tray washed `offTableWash`, which is a tint behind
signed figures — exactly what `ui-audit.mjs`'s `tinted-result-row` refuses. It
is an exception now, by name (`spend-tray`), in both themes, and the reasoning
is that B23 is about a whole player row banded green or red: seven rows in two
colours are a ranking the column of signed figures had already given. This is a
small object inside one row, in the colour money leaving the table has been
drawn in since long before the handoff, and it carries no verdict about how
anybody's night went. A wash anywhere else on a row is still a finding.

## The row: the whole night as a sentence

⚠ **This is `/deductions`'s row now, not `/settled`'s.** The settled night draws
the glyph row above; what follows describes the formula line, which is still
what the closing flow's preview prints and is still the same decomposition off
the same engine. Everything it says about which terms exist and what they sum to
holds for both.

    Dana                                                        +$1,543
    game +$1,620 · food −$54 · piggy −$23

`resultFormula` in `packages/core` is what decides the terms, their order and
their names. `game` is what happened at the table with no deductions in it, at
the step the night settled at; `food` is their share of the bill netted with
whatever they paid at the counter, which is the one thing the line nets and the
trade it makes; `piggy` is their contribution, never merged into food; and there
is a term per kind after that, so a host's fee or a next-pot rule has somewhere
to be named. The words are the columns board's — `formulaWord` in `ruleText.ts`
— and a bill reads `food` there because the head of a column names what the money
bought, not which rule took it. The rule's own name is printed in full in the
block below.

**`Σ terms === net === nightScore().score`, always.** That is the assertion the
line stands on, and it is asserted twice: in `rev15-night.test.ts` for every
player of the canonical night, and in `ui-journeys.mjs` against the figures
actually on the phone, which is where a term could be dropped or a line drawn
under the wrong name.

**A single term is not drawn at all.** A loser nothing was charged to has
`game −$500` and a `−$500` beside it, and the line would be explaining the
figure with the figure. The hole (`Unaccounted`) is the same case.

**Nothing is behind a tap, and two layouts went to make that true.**
`E6-row-formula.md` (31 Aug) put the terms in a receipt the row opened into;
`E6-results-columns.md` (31 Aug) put them in four columns on the row and said
the two were alternatives rather than layers; both are gone, and the line is
what replaced them. It is the columns decomposition — same figures, same order,
same engine — as a sentence, which is what lets it hold a night the columns
could not fit. `resultColumns` and `columnsFit` stay in core and are drawn by
`/ledger`.

⚠ `receiptRows` does NOT stay for the reason this paragraph used to give — it
said *"`receiptRows` is still what the player card draws"*, and the player card
draws `workingRows`. It, `resultRows`, `playerDeductions` and `ruleCollector`
are exported, tested and called from nowhere in the app. See finding 4 in
`docs/game-outcomes-cjm.md`. **Open:** delete them, or write down which screen
is waiting for them.

**What no layout here has ever carried:** which rebuy, which spend, at what
time. That is an entry list, no board draws one, and `/ledger` is not it —
`/ledger` is `7e`, the same four terms in columns. **Open.**

## A row prints a score, not a balance

B27, and it now holds on every screen that prints a result rather than a
balance. Whoever holds the piggy bank ends the night with the room's money in
their pocket, and `finalPosition` includes it, correctly: the transfers have to
hand it over. A results row asks a different question, and `nightScore` divides
the engine's figure rather than restating it — `score + held` is `finalPosition`
exactly.

Four screens print the score: E6's rows, the player card's "Their night", My
stats, and E3's preview. **E4's `Night's net` is the fourth, and it was still
printing the balance until 1 September** — see B34. E3 joined them when the
preview stopped doing its own arithmetic and read `resultColumns` instead, and
it says so more plainly since 4 September, drawing the same `resultFormula` line
E6 does. Three places keep the balance and it is the same decision, not an
oversight: E4's transfer list, E7's *Who has paid* and the transfers themselves
all answer *what is this person owed when the room breaks up*.

**Where the float is named instead:** in the rule-outcome block, on the line for
the deduction it came from.

    Kitchen & drinks → Lena, Marek                                 $170
    Group piggy bank · held by Radka                                $126

`ruleOutcomes` in core supplies the rule's own name, its total and who was
credited; the component writes the sentence. The arrow is a repayment — those
two fronted the food and are out of pocket until the table pays them — and
`held by` is a float, which is the room's money in somebody's pocket. A rule
nobody has been credited for reads `held by the group`, which is the frame's own
string.

**The lines sum to `DEDUCTIONS` in the summary above**, which is why there is no
`TOTAL` row: the total is already on the screen, at the top, as one of the three
things the night was. `totalOffTable` is that figure and the block adds up
nothing.

⚠ **`held by {name}` is not drawn on any board.** No board takes the float off
the row, so no board has had to name the holder. The frame draws
`Kitty · held by the group`, which is this sentence for a rule with no
collector. It is flagged in `NightResult.tsx` rather than passed off as decided
copy.

## What E6 asks for that this build still does not have

**The player's view of the screen.** The cut says so itself: the admin view is
decided, and whether a player sees their own row emphasised, and where their own
settlement sits, is not drawn. `/watch` renders the admin body, which is the
honest reading — every row the same weight — and it keeps its own read-only
band, which is not a status pill and not E6's to remove. Its meta line is rev
15's, "kept by Marek · 4h 36m · 6 players · settled", and names somebody a
watcher cannot ask.

**Whether the deductions block is tappable through to the individual entries.**
It is not: it is totals, and it stays totals.

**The way through to E7.** The handoff removes the *Who has paid* row and says
payments "live on E7, reached from elsewhere". Elsewhere does not exist:
`/settled` is the only route into `/payments` in the app, and `ui-journeys.mjs`
reaches that screen by tapping it. It is marked `DELIBERATE DEVIATION` in
`settled.tsx`. **This is the one to answer first.** It is back to being a chip
above the footer as of 1 September: `Full ledger` now exists and has taken the
footer slot the frame draws it in.

**One colour, off by three units.** E6 gives the bright red as `#A93A2A`; the
token is `#B03A28`, which every earlier bright board drew and which is used in
every screen in the app. Changing it is an app-wide edit to `tokens.ts`, which
`CLAUDE.md` says runs alone and with nothing else in flight. The difference is
not visible at any size and it is not worth a session's worth of merge risk.

**The deductions qualifier is gone with the block that carried it.** The
handoff-E6 block drew `collected on the side` over a list of totals. The frame's
block is the outcome rows above and each one names its own destination, so there
is nothing left for a qualifier to say.

One more, smaller: the board puts the meta line at the page's own 22, and Chrome
A indents it 68 so it sits under the title rather than under the back button.
The indent is `chrome.metaIndent` and belongs to every pushed screen, so this
screen keeps it.

## E4 Settle up, as frame `4a` draws it

`design/handoff-E2/boards/Result Formula Options.dc.html`, frames `4a`–`4d`, cut
31 August. The rounding row and its sheet are `E2-rounding.md`'s and were built
with it; what changed on 1 September is everything else the frame settles.

**The piggy bank is a payee like anyone else** — `13-after-the-night.md`,
verbatim, and `4a` draws exactly that: the last row of the same list, the same
hairline, the same ink, `Karel → Piggy bank`. It used to be an object: a bone
wash, rounded, inset from the list, because it is the one row where the money
leaves the table for good. That is true and it is not this screen's business —
a room reading the list is handing over cash in order, and a row drawn as a
panel reads as a row that works differently. The bone belongs to E6's outcome
block, which is where it now is.

**No `Night's net` here since 17 December (B148).** `4a` draws the nets as a
row of chips under the transfers. They were `resultFormula` — the same people,
order and figures as E3's `Everyone after deductions`, one screen earlier — so
the room read its result twice and the second time asked it nothing; with
`PAYMENTS_HIDDEN` they were most of this screen. The owner asked for the
duplication to go, and E3 keeps the nets. (They were scores and the transfers
balances, B34; that still holds, across two screens instead of one.) A
departure from the frame, decided by the owner, not by a cut.

**Share and Export are still absent.** `4a` draws them as a secondary pair under
`Close the session`. Neither has anywhere to go — `/share` is one person's share
of one rule, export is phase 4 in `05-build-order.md` — and two dead controls on
the last screen of the night, at the moment a host most needs to trust what they
are tapping, is worse than a footer with one button in it. **Open**, and it is
the same answer as `Full ledger` above: build the destination, then the button.

**The corner stays empty on this screen too.** `4a` draws a home glyph and
`Edit`; `09-navigation.md` wins. The step count `3 of 3` is text at the right of
the TITLE row, which is where the frame draws it and what `Screen`'s `trailing`
is for — text or a tag, never a control.

## The flow, photographed

`design/board-game-end-flow/` is the end-of-night flow as the app draws it
today: eleven artboards carrying `scripts/ui-shots.mjs`'s own PNGs — Tonight,
Count up in three states, the off-balance branch, Deductions, Settle up, the
settled night, the full ledger, Who pays whom, three of them in the bright
theme, and what the pictures turned up. Cut 6 September.

It is a record, not a cut, and it is the one board here that cannot drift into
being wrong on its own: every figure on it came off the engine through the built
app, so a figure that looks wrong there is wrong in the app. It goes **stale**
instead, the moment a screen changes — re-run `npm run ui` and `ui-shots.mjs`,
copy the PNGs over the `shot-*.png` beside it, and it is current again.

Its findings 1 and 3 are open questions rather than settled ones:

- **R1's meta line renders in a 12px box against a 17px line**, `overflow:
  hidden`, so `players · settled` loses every descender — in both themes.
  `/payments` draws the identical component at its full 17, so this is R1's
  head being squeezed by a long body rather than the component. **B100, fixed
  24 October**: a `Text` shrinks on the web and the meta line was one in a
  column with a shrinking scroller; `flexShrink: 0` in `Screen.tsx`, and
  `ui-audit.mjs` "head-clipped" holds it on every route.
- **The wizard's `1 of 3 · 2 of 3 · 3 of 3`** (Count up, Deductions, Settle up)
  and the 1 September cut's three screens (Count up, Settle up, the settled
  night) are two different threes. Nothing reconciles them.

## Plans and codes — six strings no board draws (25 September)

`0018_accounts.sql` made a plan the thing that lets an account start a group
(`docs/accounts-roadmap.md`, Stage 1), and three screens had to say so before
any board did. **Every string below is mine, flagged in the code as COPY NOT
DRAWN, and wants review.** None of them is load-bearing in the way a money
figure is; all of them are what a friend reads on their first minute.

`/sign-in`, the state the closed-test sheet drew as a dead end — an address
with no account:

1. *"That address has no account yet. If somebody gave you a code, type it
   here: it opens an account for this address and emails it a link."*
2. The field: label **Code**, placeholder `FRIDAY`, hint *"As you were given
   it. Capitals or not, it does not matter."*
3. The primary: **Open an account** (`Opening…`, `Open an account in 12s`).
4. A wrong code: *"That code does not open anything. Check it with whoever gave
   it to you."* (`planWords.ts`, `CODE_OPENS_NOTHING`).

`/settings`, Account:

5. A **Plan** row: `Free`, `Full · founder`, `Full · until 25 Sept 2027`,
   `Regular · until 25 Nov 2026` (`planLine`, tested in `planWords.test.ts`).
   Drawn only when signed in and the server answered — never a guess. **It
   says the tier, not the plan** (owner, 27 October) — and since 0022 the
   plan IS the tier; before it, pro and club both read
   Full, so a founder reads the same word every other screen uses for them,
   and no phone prints a server word.

The sync error, wherever a failed sync is shown:

6. *"This account has no plan, and starting a group on the server needs one.
   The night is safe on this phone and goes up once there is a plan."*
7. *"Kaklebi is hosted by someone else, so this phone can’t add a game to it.
   The game is safe on this phone."* — B140: a night opened on a member's
   phone in the host's group, which `ensureBook` will no longer make a second
   group for. The real answer is O1 not offering it there; until a board says
   how, this is what Settings shows.

## Restore from a backup, into the group (13 December, B143)

**Restore from a backup, into the group.** A host pasting a member's backup
gets the night in the group (B143). The count line is unchanged (*"1 night
restored."*). One new sentence, ⚠ **COPY NOT DRAWN**, after it when a night
for a hosted group could not go in: *"{n} could not go into {group}: a night
has to be finished and add up first."* It names the two common refusals; the
other two (a night naming somebody it does not list, two players under one
name) fall under it too. No board draws Restore at all.

What is **not** here and is waiting on a board: Settings → Admin (grant, make a
code, list them — the SQL editor does it until then), a place to redeem a code
once signed in, and the app lock the owner asked for (Face ID / fingerprint /
passcode over the app, not a password on the account).

## The odds calculator — a tool no board drew (24 October)

`/odds`, pushed from Settings under *Rules & rulings*. It is the classic web
hold'em calculator rebuilt inside the app with the same arithmetic behind it:
the five board cards, then the seats — three to begin with, *Add a player* for
each one more up to nine — then a row of dead cards, and the deck to deal from;
**win and tie per hand, over every board that can still come**. Nothing is sampled — a heads-up hand before the flop is the full
1,712,304 boards — so the same cards always give the same figures.

The arithmetic is `packages/core/src/odds/` and is held by `evaluate.test.ts`
and `odds.test.ts`: the hand ranking on every category, the kicker rules, the
wheel; and the odds on spots a person can count by hand — eighteen outs of
forty-four on the turn, a dead card making it seventeen of forty-three, a board
that plays for everyone splitting the pot. Aces against kings before the flop
is the one published figure asserted (82.4 / 17.1 / 0.5), and it is also the
clock: the worst case runs in under half a second in node. **How long it takes
on a phone in Expo Go has not been measured.** The screen slices the work and
counts it down on the meta line so nothing freezes, but the number of seconds
a reader waits on a real device is open.

**Every string on it is mine and wants review** — COPY NOT DRAWN in the file:
*Odds calculator*, *Players*, *Player 1*…*Player 9*, *Win*, *Tie*, *Board*,
*Dead cards*, *New hand* (now the restart icon's name), and the status line's
five states (*Texas hold’em · deal two hands*, *Player 3 needs a second card*,
*Calculating · 34%*, *1,712,304 boards dealt · exact*, and the engine's *Not
enough cards left in the deck to finish the board.*), which `src/lib/oddsStatus.ts`
writes down in the order they win.

**4 November (the owner): the seats are *Me* and *Opponent*, and New hand goes
back to two.** The first seat is *Me*; heads-up the other is *Opponent*; from
three seats the others are *Opponent 1*, *Opponent 2*… — so the second seat's
name changes when a third is added. `src/lib/seatName.ts` is the one place it is
decided; the label, each place's spoken name, the chevron's *Outs for…* /
*Hand for…*, and the status sentence (*My hand needs a second card*) all read it,
and so do the `odds-*-cases.ts` that deal by those names. *New hand* now clears
back to two seats rather than keeping the count. The *You* tag that sat beside the
first seat while the pot odds card showed is dropped (the owner, same day): the
seat is called *Me*, and `ui-odds.mjs` holds that the tag is never on screen. The run-out
(`/run-out`, reachable only by its link) still says *Player N*.

**4 November (the owner): the pot odds keypad goes away once both amounts are
in.** A figure being typed has no last digit, so the moment is *Done*: on an
amount while the other is still blank it moves the keypad to the other one; with
both in it puts the keypad away. Tapping either amount brings it back on that one.
`ui-odds.mjs` holds it on every pot table with both amounts typed.

**And the field being typed stays in sight above the keypad** (the owner, same
day). It did not: measured with *Pot* open, the field sat 16 points under the top
row of keys on a 393 × 852 phone, and on a 320 × 568 one the keypad reached up
past the line under the title. Two halves: under 700 points tall the keys are 44
rather than 58 (`Keypad`'s `compact`, used by this screen only — every money
screen keeps the full keys), and each time the keypad comes up or moves to the
other amount the field is scrolled into what is visible (`Screen`'s `scrollRef`).
`ui-odds.mjs` now measures the field against the top key and the head on every
pot table, at 393 and at 320; it measured clipped text before, never overlap,
which is how this got through.

**4 November (the owner): the deck is a keyboard, and two seats to begin
with.** The deck is up while there is a blank to fill and goes away by itself
when the last hole card or board card goes in — not after each card, and not
after a dead card. *Done* on a 36-pt strip above it, a swipe down on that strip
(or a slide that lets go below the deck), and a tap on the screen off any control
each send it away; tapping an empty place brings it back, outlined. Away means
no footer at all, so the screen has the room; nothing is outlined. A dealt card
tapped goes back and brings the deck up on the place it left, to deal the
card that replaces it (the owner, 4 November, revising *keep as is*). The strip
has no grabber, deliberately: a grabber says sheet (`09-navigation.md`) and this
is a push. ⚠ NOT DRAWN: the strip and its *Done*. `ui-odds.mjs` holds all of it
(*the deck as a keyboard*); its other passes add seats from two. **Not yet seen
on a phone** — the swipe in particular has only been driven with a mouse.

**29 October (the owner): the line under the title never changes** — it is
*Texas Hold’em card and chip odds* (`ODDS_SUBTITLE`) in every state, because it
turning into the status once cards were in made the screen read as a different
screen. The five states above are no longer drawn anywhere: they sit in a
one-point, invisible `#odds-status` that a screen reader hears as it changes
and that `ui-odds.mjs` waits on and checks, as it used to check the meta line.
⚠ So a half-dealt hand, a table the engine refuses and the count while it runs
now show on screen only as figures that have not arrived. `ui-odds.mjs` holds
the line under the title to the one string on every table it deals.

*How the arithmetic is held, 24 October.* `npm run check` runs the engine
against a slow second ranker on random tables of two to nine players, against
every one of the 2,598,960 five-card hands, and through the symmetries that
cannot change an answer: renaming the suits, reordering the seats, the board
and a hand's two cards, mirrored hands. Those tests were shown to go red
against eight bugs planted in the engine one at a time. `npm run odds:verify`
is the slow half and is run before a merge that touches the engine: all
133,784,560 seven-card hands against the published category counts, and ranked
a second time by the slow reference, one-to-one and in the same order — 4,824
distinct strengths on both sides — and the pre-flop answer over every board.
One three-handed pre-flop table has also been ranked a second time board by
board (1,370,754 of them) and matched; `odds:verify -- --reference` re-runs it.
*Found by reading it, fixed, each with a failing test first:* too few cards left
for the board (reachable by dealing dead cards without limit) made the walk
never end, a hand of other than two cards was scored with a hole in it, a slice
of nothing made no progress, and equity added in floating point drifted 1.4e-11
over a million three-way ties.

*The screen is held to the engine too (`ui-odds.mjs`, in `check:ui`).* Thirty-six
random tables are played through the built screen with real taps — seats with
gaps between them, a board dealt out of order and in places, dead cards, a card
put in the wrong place and taken back, a seat left short of a card — and every
percentage and the status line are compared with what the engine gives for the
table those taps made. Shown to go red against four bugs planted in the screen
one at a time: results read by position instead of by seat, dead cards left out,
a take-back that leaves a ghost on the board, a half-dealt seat dropped. Planting
the last of them found B101. **Not held:** the loading bar's look while it fills
(only that the line settles), a single painted frame, and any real phone — the
whole of this is the web build in a desktop browser.

*Where it departs from the original, and why:*

1. **The next place is outlined in the text colour, not red.** The original
   highlights it in red; in this app red is money lost and nothing else.
   **The cards themselves are the one exception, on the owner's instruction
   (24 October): ivory stock, black ink, red ink for hearts and diamonds, in
   both themes.** Ivory rather than white so a card on the light theme's white
   ground is still a card and not a hole; the three values are the only
   colours in the app that are not tokens, and `PlayingCard.tsx` says so at its head
   (it moved there from `odds.tsx` on 25 October with the player cards).
   Red ink on ivory measures 5.6:1, which clears the floor at the deck's 12
   points.
2. **The deal moves on by itself the way a dealer's would.** Second hole card,
   then every seat on show in turn, then the board, then dead. A seat the
   reader has not added is not dealt to; adding it is how they say it is in
   the hand. The original shows nine seats always; the owner asked for three
   and one more per tap, and for the board above the seats, both 24 October.
3. **Equity is computed and not shown.** The engine returns `win`, `tie` and
   `equity` (a win is 1, an n-way tie 1/n); the screen shows the original's two
   figures, which is what it is a rebuild of.
4. **One row per seat, not a two-up grid.** The grid was built first and cut
   the figures to `82….` at 393 — beside two cards, a figure and its label need
   110 points and half the phone less the cards has 64. The route pass did not
   see it (B12's check reads amount fields, not these), the screenshot did, so
   the seats are the hairline list every other screen uses and the figure has
   the row's width at every text size. Driven in a browser: aces against kings
   reads 82.36 / 0.54 / 17.09 after about a second, a flop re-deals 990 boards
   and taking a board card back re-deals 15,180.
5. **It surfaced B100 and B101, and then B102.** The meta line under the title
   was being squeezed on every long pushed screen; a result outlived the table
   it was counted for; and a seat given its first card kept the last result up
   for one frame because the key leaves a half-dealt seat out of it.
6. **No Help panel, no instructions line, no New hand button under the deck.**
   Decided by the owner, 24 October. With the hint gone nothing says that
   tapping a dealt card takes it back; that is open.

*Decided on 24 October, built the same day (from the canvas in the handoff):*

- **New hand is a 34 pt round icon at the right end of the status line**, the
  back button's fill, named *New hand* for the screen reader, with a 50 pt hit
  area. It is **not** in the top-right corner: `docs/09-navigation.md` keeps that
  corner empty on a pushed screen because a control there reads as a sheet's
  close. `Screen`'s `metaTrailing` is the place the app already puts a control on
  that line (Sessions' group scope, the past session's view), and it carries its
  own floor (B68, B82): the text shrinks, the icon does not. The glyph is the new
  `restart` in `Icon.tsx`.
  **27 November (B115): it no longer uses the ordinary trailing row.** That row wraps
  (B112) and carries a floor (B68), so at larger text the icon became a third
  header line. It now uses `metaTrailingInline`: the subtitle shrinks to
  fit and the icon is centred on a slot one meta line tall, overhanging it —
  the header is the same height with the icon as without.
- **The line's logic is one function with the states in the order they win:**
  a half-dealt seat, a result for this exact table, counting, two hands the
  engine will not take, then the invitation. `oddsStatus.test.ts` holds each
  state and the precedence, including B102.
- **Pressing a card shows it large** (option D on the canvas, chosen over four
  others): a 58 × 80 pt copy above the finger with a stem and a shadow, the
  pressed cell ringed in the text colour, gone on release; a tap is still one
  tap. The deck's cells are 25 × 40 pt, below the 44 × 44 a thumb can be sure
  of, and this is the change that leaves the layout alone. It stays 8 pt inside
  the screen on the A and 2 columns and takes no touches.
- **Slide to pick, as on a keyboard** (the owner, 27 October). The finger can
  go down on one card and slide across the deck; the ring and the copy follow
  the card under it, and letting go deals that card. Letting go more than 6 pt
  off the deck, or over a card already dealt, deals nothing — the old "slide off
  to cancel". Each cell is its own responder, so the first cell keeps the
  gesture; it fixes where the deck sits on the page, and every move after is
  placed against the 13 × 4 grid in arithmetic (`cardUnder` in `odds.tsx`).
  Screen readers activate a cell with `onAccessibilityTap`.
- **`ui-odds.mjs` holds it:** the copy appears on press with the card's rank,
  above the cell, taking no touches; releasing deals the card and removes it; a
  slide from 7♣ to 9♥ moves the copy over 9♥ and deals 9♥, not 7♣; the two edge
  columns stay on screen; a press that slides off the deck and lets go deals
  nothing. **Not seen on a phone** — in particular, whether a slide reads the
  right card at the deck's edges on a real thumb.
- **Open, flagged on the canvas:** beside the icon the status line has about 270
  pt at 402 wide, so *Not enough cards left in the deck to finish the board.* is
  cut with an ellipsis. It needs shorter copy or a second line. The share
  feature and four other ways of entering a card are drawn on the canvas and not
  built.


*Pot odds — decided and built 24 October as an experiment, **made permanent on 25
October** (canvas boards `Pot-closed` and `Pot-open`; the owner: "not an experiment
anymore, use it on odds calc screens in all states where it applies"). There is **no
setting** — the switch and `potOddsStore.ts` are gone — and no *Experiment* label.
On the **flop and the turn**, while an exact result is on screen and Player 1 is in
the hand, one section sits under the players: *POT ODDS*, closed as a single row
(*Pot odds* / *Type the pot and what you must call*), opened in place — it is a place
you stay, not a sheet — to the fields *Pot* and *To call*, the figures *Needs* and
*You have*, a bar with a break-even marker, and one line of money. **Not before the
flop** (the figures are the same but nobody is deciding yet) **and not on the river**
(the board is complete, so the figure is 0 or 100), not with Player 1 out, not with
no result. **Player 1 is "you"** and wears a *You* tag on the players list while the
card is showing. `PotOddsCard.tsx` lays it out; **every figure comes
from `potOdds()` in `packages/core/src/odds/potOdds.ts`** — needs = call ÷ (pot +
call), has = Player 1's equity, returns = has × (pot + call) − call — all in
integers (equity is recovered as a whole number of the engine's 1/2520 units and
refused if it is not one; the one product that can pass 2^53 is a BigInt), held by
`potOdds.test.ts` including the canvas's own example. Typing a field puts the
amount keypad in the deck's place with a *Done*; one footer, one job. It never says
call, fold or should, and leaves out side pots (the formula line says so).
`ui-odds.mjs` holds, for every table in `odds-pot-cases.ts`, that the card and the
*You* tag are on the screen exactly where the rule above says and nowhere else —
absent before the flop, on two cards of board, on the river, with one hand alone and
with Player 1 out — and that Settings has no pot odds switch; it deals the tables
that show it, types the amounts on the real keypad and holds Needs, You have, the
money line and the formula to the function, and that every line fits at 393 and 320
wide, with the keypad up and down.

*Where the app departs from the board, and why:*

1. **No cents.** The board draws `$75.00`, `$25.00` and `+$15.91`; the app has none
   (`money.ts`: whole units, `Money` refuses a fraction). The fields read `$75`,
   `$25` and the money line `+$16` — rounded **half away from zero**, so a gain and
   a loss of the same size round the same way (half up on a negative would not).
   Needs and You have keep their two decimals: they are shares, not money.
2. **Amber for the break-even marker and its label** is the app's "waiting" colour.
   Kept because the owner chose the board; it is the one use of it on this screen.
3. **The money line is in the money colours, and the loss case is not drawn.** A
   negative reads `returns −$35` in the loss colour, a zero `$0` in the text colour.
   The board draws only the gain.
4. **⚠ COPY NOT DRAWN:** *Done* on the
   keypad, the *—* that *Needs* shows before a call is typed (and the money line,
   formula and marker are then not shown), and the *You* tag on the players list —
   the board tags only the card. The status line is unchanged.
5. **Typing hides what is under the keypad.** The card is above the pad and the
   money line scrolls under it while an amount is typed; *Done* returns the deck and
   the whole card. Not seen on a phone.

*The player card layout — layout G, decided 25 October (canvas red note "main-layout";
boards `Turn-outs`, `Outs-G`, `Result`, `Light`, `Flop-3way`, `Main`, `Calculating`,
`Half-dealt`, `PotOdds`), and built the same day.* **Every player on the odds screen is a
card:** the `surface` token, radius 14, 10 / 12 of padding, 8 apart — the hand, the name
with its word, and *Win* and *Tie* — in every state: empty seat, a seat short of a card,
calculating, a result, dark and light. The pot odds card sits under the player cards and
above *Add a player*, as on the board. Three things came with it.

1. **The colour rule — decided 24 October, NOT built until now.** A hand's *Win* figure
   and the word beside its name take a colour by its lead over the best OTHER hand,
   in equity points (wins plus a share of every tie): 8 or more ahead is green *Favourite*, 8 or
   more behind is red *Underdog*, anywhere within 8 is amber *Too close* — for every hand in the
   band, so heads-up level is both. The colour deepens from pale at 8 points to full at 70
   (`t = min(1, (lead − 8) / 62)`). **On the river the words are *Winner* and *Beaten*.**
   *Tie* stays neutral. The arithmetic is `standings()` in `packages/core/src/odds/standing.ts`;
   the ink is `oddsTone()` / `oddsTones()` in `src/lib/oddsTone.ts`; both are tested, including the
   82.63 / 17.36, the 50.08 / 49.92, the 42.86 / 47.62 / 9.52 and the river 100 / 0 of the brief.
   Dark: green hsl(142, 38→66%, 64→58%), red hsl(6, 45→80%, 68→62%), amber the theme's `amber`.
   Light: green hsl(142, 55→65%, **33**→27%) — 33 and not the canvas's 36, its own build note, so the
   palest clears 4.5 : 1 — red hsl(6, 55→75%, 46→38%), amber the theme's light `amber`.
   **This is an exception to the app's rule that red and green mean money and nothing else**,
   and `tokens.ts` says so where the money colours are declared. It is the only place it holds,
   and **the colour is never alone: the word is always beside it**, which is what a reader who
   cannot tell the two apart reads.
2. **The outs control, for a hand that is chasing, with one card to come.** On a table with
   exactly four cards of board and a result on screen, a hand whose word is *Underdog* or *Too
   close* — and which has at least one card that wins it — carries a round chevron at the
   right end of its card (`aria-label` **Outs for Player N**, `aria-expanded`). A hand that is
   ahead has none: it is waiting for blanks. **Closed**, the card names the kinds its outs
   make — *Flush*, *Straight*, *One pair* — as quiet chips, strongest first, **with no number
   anywhere**. **Open**, the names give way to a table: the kind and *9 cards* / *1 card* on
   the left, the cards fanned on the right, corner index showing, nine to a line at most and
   more on a second line split evenly (ten is 5 + 5), fewer to a line on a phone too narrow
   for nine. Several players can be open. All pairs are one group. The groups are
   `outsToCome()` and `groupOuts()` in `packages/core/src/odds/outs.ts`, which rank every unseen
   card with the engine's own evaluator: a seat's wins are its win count in `odds()` and its
   splits its tie count, held on 150 random tables and card by card against the slow reference
   ranker. A card that splits the pot is never an out.
3. **The cards moved.** `Pip`, the card stock and ink and the suit glyphs left `odds.tsx` for
   `components/PlayingCard.tsx`, which also draws the fanned card.

*Where the app departs from the board, and why:*

1. **A straight flush is a flush, unless only a straight flush wins** (the owner, 25 October).
   For A♥K♥ on Q♥ J♥ 3♠ 7♣ the board draws *Flush 9*, and the ten of hearts is among the nine
   although it makes the royal: a plain ace-high flush would have beaten the pair of deuces just
   the same, so the card is a heart like the other eight. Only where a flush would not have won —
   T♥J♥ against nines full on 9♥ 8♥ 9♣ 8♣, where the seven and the queen of hearts are the only
   outs — does the group read *Straight flush*, because then the combination is what the hand
   needs. Nothing else collapses. `outsToCome` decides it with the engine's own packing
   (`flushValue` against every other seat's `evaluate`); `outs.test.ts` holds both tables and
   `odds-outs-cases.ts` plays both through the screen.
2. **The card is `surface`, not the board's `#121216`.** The boards draw the card a hair darker
   than the app's surface token (`#16161A` dark; the light is the same `#F4F4F6`). A token, not a raw hex.
3. **Hands are cards in a list that is not a hairline list any more:** the hairline between seats is
   gone; the card is the separation.
4. **THE FLOP IS NOT BUILT.** With two cards to come no single card wins a hand, and the board
   draws no flop outs, so there are none: the control appears on the turn only (four cards of
   board). The canvas says "flop and turn"; the flop waits for a design.
5. **⚠ NOT DRAWN, so mine:** the chevron's label *Outs for Player N* and its expanded state; the
   rows' own labels (*Flush, 8 cards*); *card* / *cards*; a chasing hand that **no card wins** (drawing
   dead, or only splits) has **no control** — there is nothing to open; cards that split the pot are
   computed and returned by the engine and **not shown anywhere**; and a **chopped pot on the river**
   reads *Too close* for both hands, because the rule says a lead inside 8 points is — which is an
   odd word for a split, and wants a decision (*Split*?) rather than mine.
6. **A seat open and then changed.** Opened outs are kept per seat for as long as the table is
   one the control applies to; *New hand* closes them all. Dealing another card closes nothing,
   but the control is gone the moment it no longer applies.

`ui-odds.mjs` holds, for every table in `odds-outs-cases.ts` (twelve, at 393 dark and 320 light):
the word on every seat in the hand and none outside it; the control on exactly the hands that
should have it — not the favourite, not on the flop, before it, or on the river, not with one
hand alone, not for a hand no card wins; closed, the kinds and not one digit; open, each row's
count (as announced AND as seen) and its cards in core's order; the control's expanded state; and
every line of every seat card inside its box and the screen, closed and open. `--outs` runs only that part.

*The river — decided 26 October (canvas board `River`, the handoff's picture 21, and the
minimal river frame), built the same day.* Once the fifth board card is down nothing is left to
count, and every player card in the hand says so three ways:

1. **Whole numbers.** `Win 100%`, `Tie 0%`; on a chop `Win 0%`, `Tie 100%`; a three-way chop
   `33%`. Every other street keeps its two decimals. One function in `odds.tsx` (`pct`) prints
   both forms, keyed on the board being complete, so they cannot drift apart; `odds-ui-cases.ts`
   prints its expectations the same way.
2. **The hand, named**, 15/500 in the text colour under the figures: *Pair of kings*, *Two pair,
   aces and kings*, *Three of a kind, sevens*, *Straight, nine to king* (the wheel: *ace to
   five*), *Flush, ace high*, *Full house, kings full of sevens*, *Four of a kind, sevens*,
   *Straight flush, five to nine*, *Royal flush*, *High card, ace*. **A kicker is named only when
   it decided**: the same hand of the same ranks on both sides and a kicker that differs, measured
   against the best OTHER hand the way the word is — *Pair of aces · king kicker* against *Pair of
   aces · queen kicker*; the pair of kings against the pair of deuces names none. A straight, a
   flush, a full house and a straight flush have no kickers: two that differ are different hands.
3. **The five cards behind the chevron.** The chevron is on **every** hand on the river — every
   hand has a hand to show — labelled *Hand for Player N* (never *Outs for*), and opens, in place,
   the five cards that make the hand at 27 × 38 (`HandCard`, against the places' 36 × 50), the
   making cards first and the kickers in descending order: `K♣ K♥ A♥ Q♥ J♥`. No outs chips and no
   outs table on the river; pot odds does not show there either.

All three read the engine's own value: `nameHand()`, `bestFive()`, `decidingKicker()` and
`riverHands()` in `packages/core/src/odds/hand.ts` work off `evaluate()`'s packing and the seven
cards, there is no second ranker, and `hand.test.ts` holds every category, the kicker case, the
wheel, the royal, a chop, the canonical river, and that the five re-evaluate to the seven's value
on 2,000 random hands.

*Where the app departs from the board, and why:*

1. **⚠ *Deuces*, not *twos*.** The brief for the build preferred *twos*; `showdown.ts` already
   names ranks for the run-out's foot (*a pair of kings beats a pair of deuces*, which is the
   canvas's own wording) and one app should not say both, so the river's names share its
   `RANK_PLURAL`. One array to change if the owner wants *twos*.
2. **A chop reads *Too close* on both cards.** The colour rule says a lead inside 8 points is,
   and 50 / 50 is; it is an odd word for a split and wants one of its own (*Split*?). Not mine
   to invent; flagged on the canvas and in the handoff.
3. **⚠ NOT DRAWN, so mine:** the chevron's label *Hand for Player N* and its expanded state;
   the kicker suffix's form (` · king kicker`, the owner's example); the five cards' spoken names
   (`K♣`, as the fanned cards). The board draws the name, the five and the whole numbers.
4. **Three or more hands:** each hand is measured against the best other, so two losers with the
   same pair name their kickers against the winner, not against each other.

`ui-odds.mjs` holds, for every table in `odds-river-cases.ts` (four rivers and a turn, at 393 dark
and 320 light): the figures as printed — whole on the river, two decimals on the turn — the word,
the hand's name with the kicker only where it decided, the chevron on every hand on the river as
*Hand for* and on no favourite on the turn as *Outs for*, no outs chips on the river, the five
cards in core's order once opened and gone once closed, the control's expanded state, and every
line of every seat card inside its box and the screen. `--river` runs only that part.

*Open:* how it reads at 120% text, which the rule pass measures only on the
stops a night produces; and the Expo Go timing above. *Where it lives* was
answered on 25 October — the home grid's Poker tools tile, and still Settings;
the section below.

### The run-out — board 19, "How it ran out", built 25 October

`/run-out`, a **push** from the odds calculator (Chrome A, back → Odds
calculator): the same hands on every street as one picture. The owner's
question that day was which format to share a hand's flop-turn-river in; the
answer built is the one-card summary the canvas already settled (§ 8 of
`design/handoff-odds-calculator/decided-2026-10-25.md`, picture 19), as a
screen first — the shape the PNG and any later video are rendered from, and
the thing a screenshot shares today. **Reworked on the owner's instruction, 26
October: one board, not one per street.** The hands, then the five places once
with *Flop · Turn · River* named under the cards they are (the turn is the flop
and one card, the river one more), then the figures as a grid — a column per
street, *Pre-flop · Flop · Turn · River*, always four, and a row per hand
(`P1`, `P2`…), every figure signed and in its own street's odds colour — and a
box at the foot: *Player 1 won on the river · A pair of kings beats a pair of
deuces* on a complete board, else what the last street leaves open (*990 boards
still to come*, *44 cards could still come*).

**The arithmetic is core's and every street is exact, pre-flop included.**
`packages/core/src/odds/runout.ts` counts each street as the table stood —
the board cut to that street, the later board cards back in the deck, the dead
cards still dead — through the same `OddsEnumeration`, river first so the three
cheap streets land at once while the pre-flop column (up to 1.7 million
boards) fills a bar. `showdown.ts` names the hands off the engine's own packed
value, so the sentence cannot disagree with the 100 %. `runout.test.ts` holds
each street to `odds()` on that street's table, the order and the progress;
`showdown.test.ts` every category's name and the split; `src/lib/runOut.test.ts`
the one-decimal figures, the lines, the verdict and the link.

**⚠ *Run it out* is gone from the calculator (the owner, hidden 27 October,
removed 29 October)** — the button and its `RUN_IT_OUT` flag are deleted from
`odds.tsx`, so nothing on the calculator reaches this screen; it is reachable by
its link only, and `ui-odds.mjs` goes there by the link the button carried and
holds that the button is absent. What follows describes it as it was:

**Reached by *Run it out*** under the board on `/odds`, there from the third
board card while two hands are in and the engine will take the table — before
the flop there is one street and nothing to run. The table travels in the URL
(`?h=AhKh,2c2d&b=QhJh3s7cKc&d=`): twenty cards at most and no figures, which is
also what a shared link will carry when § 7 resumes, and the engine recounts
them on the far phone. The bare route refuses with a sentence.

*Held by `ui-odds.mjs` (`--run-out` runs only this), in `check:ui`:* seven
tables dealt with taps on the calculator; the button on exactly the tables that
have a flop; on the picture one board with as many cards as were dealt, and
every cell of the grid against core for that street's table, with its sign (the
turn with a dead card, the flop stopped short, three- and four-handed, a
split); each row's spoken label, which carries the standing word the picture
leaves off; the foot's two lines;
every line inside the screen at 393 dark and 320 light; a back button to the
calculator; and the bare route drawing nothing. Shown to go red against a
headline read from the wrong seat (28 failures). `ui-audit.mjs` opens the route
with the canvas's hand. **Not held:** the bar while the pre-flop column counts,
and any real phone.

*Where the app departs from the board, and why:*

1. **No brand line, no *ALL IN* tag.** In the app the pushed title row is the
   brand line; both belong to the exported picture and go on when it is drawn
   at 1080 × 1350.
2. **One board, and a grid of equal figures, not Player 1 large over `P2
   49.9` small.** The owner, 26 October: the board is drawn once with the
   streets marked on it, and every hand's figure is the same size, signed, in
   its own colour — a grid that reads the same way along every row, which is
   what three or four hands need. The board's unsigned small figures are gone.
3. **No word beside a colour.** Board 19 draws none — the words are in the box
   at the foot — so this is the one place the app departs from § 5's "never
   colour alone", on the board's own call. Each row's accessibility label
   carries the words (*Player 1: Pre-flop 49.8%, too close; Flop 64.7%,
   favourite; …*). **Open:** whether a sighted colour-blind reader needs them
   drawn.
4. **Ties are not on the picture.** The board prints win figures only;
   `49.8 / 49.6` leaves the split unsaid. The calculator's own screen still
   shows *Tie*.
5. **The board's figures were illustrative.** It draws `50.1 / 49.9` pre-flop
   for A♥K♥ against 2♣2♦; the engine says `49.8 / 49.6`, and that is what the
   screen prints. Exact beats drawn.
6. **⚠ NOT DRAWN, so mine:** a street the board has not reached (`—` in its
   cells, its places on the board dashed); a street still counting (the
   calculator's bar in each of its cells); the row labels `P1`, `P2`; the
   street names under the board; three or more hands (a wrapping row, no
   *against*, a row each); a **split pot** (*Player 1
   and Player 2 split it on the river* over *Both hold an ace-high straight*, or
   over what the split beat); every hand name but *a pair of kings* / *a pair of
   deuces* (`showdown.ts` lists them); *Counting every street exactly* while
   the bar fills; *Deal two hands on the odds calculator first.* on the bare
   route; and the button's label *Run it out*, which is the canvas's own name
   for the replay on a button it did not draw.
7. **The chopped river still reads *Too close*** in the spoken label — the
   known open point (handoff § 11.8), now with a word in the foot that says
   *split*.

*Open:* the PNG through the share sheet (§ 7 — the component takes a `width`
for it); the four-street replay with the pills and the one bar (boards 15–18),
which this screen does not draw; the pre-flop count's time on a real phone.

## The home grid, and Poker tools (25 October)

The club home's three destination rows are a two-by-two grid of tiles, and
the fourth tile is new: **Poker tools**, a pushed screen holding the odds
calculator and the rules library. Both were reachable only from Settings
before, and Settings keeps its two rows. Decided by the owner on the canvas
*Odds and rules, where they live* (private to the owner's account; its boards
are the record), after seven layouts for the home screen and three for the
screen behind the tile.

**What the canvas decided, in order:**

1. The icon set — the calculator's fanned pair with a percent pip (decided a
   day earlier on *Poker calculator · ways in*, look 3), a card whose pip is a
   question mark for Rules & rulings, a card with a spade pip where one tile
   stands for both. All three new to `Icon.tsx`; the house `rules` glyph stays
   Money rules in the drawer. **26 October: the home tile draws the question
   card, not the spade** — the owner, from a screenshot of the 25 October
   build. The spade card stays in `Icon.tsx`, unused.
2. The grid (board N6) over the rows, after a first round in which a 26-point
   glyph beside the 24-point row name was turned down ("I don't like how the
   icons interact with the titles"). The tile puts the glyph top-left in the
   40-point round the role line's icon was decided at, and the name at the
   foot, so the two never share a line.
3. The order: The group · Sessions · My stats · Poker tools. The name *Poker
   tools* replaced *The game*.
4. The invite button in the dock is icon-only ("use only an icon in all
   versions"), against the club-home handoff's "never icon-only". The label is
   the accessibility name; `filled` while the club is fresh is kept.
5. The tile's glyph sits in the 40 round at 21 ("use proper size for icon"),
   not bare at 26.
6. The screen behind the tile is board P2: the same two tiles, pushed, Chrome
   A, back to the club. Boards P3 and P4 (the title to the right of the icon,
   full and half width) and the colour boards C1–C3 and the switch were drawn
   after the build was asked for and are **not built**: the tiles are neutral,
   and the title sits at the foot.

**What the app does that no board says:**

- **`/tools` is one push below the club**, so the calculator and the library
  are each the second push, the limit (`09-navigation.md` § Depth). A
  situation then opens as a sheet, as from Settings. The back button's label
  reads *Back to Poker tools* when a tool opened from here and *Back to
  Settings* from Settings, by a `from` param; nothing else on either screen
  moves.
- **Three glyphs the canvas drew for the other tiles** — two figures (the
  existing `people`), a calendar, three bars — are the first icons the home
  destinations have had. No handoff draws them.
- **The tile's geometry is in `home.tile*`** (124 tall, 16 padding, radius 16,
  10 between, 40 round) and its type in `type.tileName` / `type.tileSub`
  (20/800 and 13/500), measured off the board. `/tools` draws the same tile at
  the same numbers from its own component, on purpose: a shared tile would be
  a shared file (`CLAUDE.md`).
- **Height:** two tiles and a gap were 258 points where the three rows were
  222; since 27 October, with the sub-lines gone from home (the owner's call —
  the name alone under the round, 12 apart, `home.tileHeightBare` = 108), they
  are 226, four more than the rows. `ui-audit.mjs` holds `/` at 393
  and 360 in both themes; the card list still scrolls on its own.
- **A fresh club's waiting tiles** (Sessions, My stats) are drawn in
  `disabled`, as the rows were, and do not navigate.

- **The tile names do not grow with the phone's text size** (27 November,
  B114): *Poker tools* came back off a phone as *Poker to…* with the text
  turned up. The name is `unscaledLabel` and `adjustsFontSizeToFit` (0.8) as
  the backstop; the sub-line still scales. `ui-audit.mjs`'s WHOLE pass holds
  every `data-whole` name to its box at its cap.

**⚠ COPY NOT DRAWN by any handoff, and marked UNSURE on the canvas:** *Poker
tools* (the tile and the title), the tile's sub-line *poker calculator, rules &
rulings*, the Poker tools meta line *nothing here touches the ledger*, and the
two sub-lines on `/tools` — *hand and pot odds* (the owner's retype of 25 October) and *look
up a ruling* (the owner's pick of 4 November, one line, over the canvas's *what happened,
and what the rule says*, which wrapped to two). **The two tile names on `/tools` are *Calculator*
and *Rulings*, by the owner on 26 October**, from a screenshot of the 25 October
build: the canvas's *Poker calculator* and *Rules & rulings* both cut to
*Poker calcu…* and *Rules & ruli…* at 20/800 in a half-width tile on a 393
phone. The home tile's sub-line kept the long names until 27 October, when
home's sub-lines went altogether (above); the screens behind
keep their titles. The calculator's own screen was still titled
*Odds calculator* when this was built; it is *Poker calculator* since 26
October, with the Settings row and `ui-odds.mjs` renamed in the same commit
(the section below).

**Held by:** `ui-audit.mjs` (`/` and `/tools` on the route list, both themes,
393 and 360), `ui-journeys.mjs` (reaches My stats and Sessions from home by
tapping their names, which the tiles still carry). `ui-frames.mjs` holds the
chrome of `/` against *H3 Home · live*; the body is not among its checks, so
the grid against the frame's rows is a difference it does not report. The
canvas boards are the drawing the grid is held to.

## Game boosters (9 November)

A third tile on Poker tools, **Boosters**, by the owner's request: house rules
a table can add for more action. Two sections, side games first (the owner's
order): **Side games** — the stand-up game, the button game, the 7-2 game; and
**Bigger pots** — the bomb pot, the double-board bomb pot, the straddle and the
table ante. The owner dropped the kill pot and the high-hand bonus from the
first draft. Listed first, by name with one line each, on **`/boosters`** (a push,
back → Poker tools), and each described on **`/booster`** (a sheet, like
`/situation`): what it is, how it works in numbered steps, *Agree before you
start* in a card, variations where there are any, *Worth knowing*, and a line
at the foot that it is all played in chips, so nothing needs recording.

- **No canvas, board or handoff draws any of it.** The layout borrows `/rules`
  (section labels, hairline rows) and `/situation` (a read-only sheet). The
  tile's icon is a drawn flame (`flame`), in the line and colour of the
  other two — it was the 🔥 emoji for an hour, and the owner turned it down:
  one tile in colour among greyscale ones. The same day the card outlines went from all three tiles on
  `/tools` and the tools sheet: the calculator is a percent sign (`percent`).
  The rulings were a bare question mark for an hour and are the question card
  again, by the owner's call, and the glyph itself leans 12° to the right —
  so home's Poker tools tile and Tonight's tools icon lean with it. Home's Poker tools tile and Tonight's tools icon
  draw the question card too.
- **The third tile starts a second row** of the two-up grid, half width, the
  other half empty, so no tile narrows below the width the names were measured
  at. Club → Poker tools → Game boosters is the second push, the limit; a
  booster is a sheet for that reason.
- **The content is data in `packages/core/src/boosters.ts`**, shape held by
  `boosters.test.ts`. Nothing in the app runs, counts or records a booster.

**⚠ COPY NOT DRAWN, all of it UNSURE:** the tile (*Boosters*, *bomb pots and
more*), the title *Game boosters*, the meta line *house rules for more action*,
the section labels *Bigger pots* and *Side games*, the sheet's labels *How it
works*, *Choose your version*, *Agree before you start*, *Variations*, *Worth knowing*, the money note,
and every booster's text. **The stand-up and button games have no one standard
rulebook**, so since 9 November each carries its common versions side by side
under a fifth label, *Choose your version* — a question in bold, and its named
answers (the owner: *leave both options for players to choose from*). The
stand-up game: *Pay everyone* or *Lose the stake*, and *Really stand* or *Mark
it*. The button game: how many buttons a player can hold, when the round ends
(*Buttons run out* — one fewer than there are players, the owner's group's supply — *First to three*, *Three in a row*, each saying how many buttons it needs), *Flat* or *Per button*,
and what a chopped pot earns — *Earns no button* is the owner's own group's
rule. **Not yet seen on a phone.**

**Held by:** `ui-audit.mjs` (`/tools`, `/boosters` and `/booster?id=button-game` on
the route list, both themes, 393 and 360; `/booster` on the sheet pass across
the six devices).

## Tonight's two tools, and the calculator's name (26 October)

> **Superseded on Tonight, 9 November (the owner):** with Boosters as a third
> tool the two icons on the role line are ONE — the question card the home
> grid's Poker tools tile draws — opening **`/pick-tool`**, a sheet with the
> same three tiles `/tools` draws (`ToolTiles`, shared by both). It is a sheet
> and not `/tools` because club → Tonight is already one push: `/tools` would
> be the second and every tool behind it a third (`09-navigation.md` § Depth).
> A tile closes the sheet first — a sheet never pushes — and then pushes the
> tool from Tonight with `from=tonight`, so back is Tonight, exactly where the
> two icons used to put it. The same on `/watch` while the night runs. What
> follows still holds for where the tools sit and why.

The role line under *Tonight* — *You’re recording · started 20:05*, *Watching ·
Lena is recording* — ends in **two round icons on every phone**: Rules
(the card with a question mark) and the Poker calculator (the fanned pair with
the percent pip), 40 round with the glyph at 21, the back button's fill, Rules
first. Both are pushes with *Back to Tonight*. `/watch` reading a live night
draws the same two; once the night has ended its line carries the view
control instead, as before. Decided by the owner on the canvas *Poker
calculator · ways in* (private to the owner's account; its boards are the
record), 25–26 October, in this order:

1. The icon over the alternatives: an outline row above the dock in the
   late-changes *Review* row's shape, and a row in the Table admin drawer.
   Both are still drawn on the canvas; neither is built.
2. The glyph: look 3 of six, the fanned pair with a percent pip (the
   calculator's glyph everywhere since). Then the size: 40, over the 34 the
   calculator's own *New hand* icon uses ("40–42 pt look better").
3. **The recording phone gets it in the same spot as a watcher** ("put it on
   same spot as on viewers' interface") — not the drawer, whose every control
   records money (`docs/08`) and which a watcher has not got.
4. Rules joins it, as a card with a question mark — the glyph the home grid
   had decided for Rules & rulings the day before.

**What the app does that no board says:**

- **`Screen` draws `metaNode` and `metaTrailing` together now.** The role
  line is an element (the first word and the time never truncate, the name
  does), and the icons are the control; the row takes the floor a meta line
  with a control takes (B68), so the On-the-table card sits 6 points lower
  than it did and everything below it with it. The head dims with the drawer,
  icons included.
- **The role line gives up about 100 points** at 393 wide. *Watching · passed
  to Aleksandra at 23:10* measured about 244 of 272 at 360 before; with the
  icons it has about 180, and the name truncates. The first word and the time
  still never do. ⚠ Against `design/handoff-game-admin/`, which draws the
  line without a control.
- **The calculator's dealt cards survive leaving.** A host who steps back to
  Tonight to record a rebuy and returns finds the table they set: the last
  table and the active place live in memory for as long as the app runs
  (`kept` in `odds.tsx`), never in the ledger and never on disk. *New hand*
  clears it. The checks load `/odds` fresh per table and never see one carried
  over.
- **The name is *Poker calculator* everywhere it is written**: the screen's
  title, the Settings row, the back button from the run-out, the role line's
  icon and the Poker tools tile (which already had it). The handoff folder
  keeps its dated name. `ui-odds.mjs` finds the Settings row and the run-out's
  back button by the new name.
- **Depth.** Club → Tonight → a tool is a third push, which `09-navigation.md`
  calls a smell. Count up is already one from Tonight, so the precedent stood;
  the alternative — the calculator as a sheet over Tonight — would put the
  deck's press-and-slide under swipe-down and give one screen two chromes.

**⚠ COPY NOT DRAWN:** the two icons' spoken names, *Rules* and *Poker
calculator*. The canvas's home row and its sub-line (*win and tie per hand,
any table*) are superseded by the home grid's Poker tools tile, decided a day
later on *Odds and rules, where they live*, and are not built.

**Held by:** `ui-audit.mjs` (`/session` and `/watch` on the route list, both
themes, 393 and 360, with B100's whole-head check), `ui-odds.mjs` (the
Settings row and the run-out's back button by name). `ui-frames.mjs` holds
`/session`'s chrome against *T1 Tonight · resting*, which has no icons on the
line; the difference is this section.

## Account and names — the board drawn here, approved 9 November

`design/handoff-account-and-names/` — drawn in this repository from
`docs/design-request-account-deletion.md` Part 2 and **approved by the owner on
9 November** ("approved, build it"). Three parts, one board: A · deleting an
account (S1–S8), B · your name at first sign-in (N1–N5), C · renaming your own
seat (R1–R3). The six open questions are answered at the top of the board.

| Screen | Route | Board | Server |
|---|---|---|---|
| S1 the row | `/settings`, own group at the foot | S1 | — |
| S2–S8 the sheet | `/delete-account` (Chrome B) | S2–S8 | `account_deletion_plan`, `delete_my_account` (0024, 0029, 0030) |
| N1–N3 the name step | `/your-name`, pushed by `/auth-callback` when the account has none | N1–N3 | `my_name`, `set_my_name` (0029); a group needs one (0030) |
| N5 the name row | `/settings` → Name | N5 | as above |
| R1 your seat's name | `/seat-name?id=`, from Settings → You on a claimed seat | R1 | `rename_my_seat` (0030) |
| R2 the roster line | `/players`, admin's phone | R2 | `player.admin_name`, read apart from the roster in `pull.ts` (B97) |
| R3 use their name again | `/member`, admin's phone | R3 | `use_admin_name` (0030) |

**Strings marked UNSURE on the board, shipped as drawn:** the note under
Delete account; "Groups you run" / "Your seats elsewhere"; the deleted and the
closed-at-0 lines; the hold's sub-line *Hold 1.5s · deletes now, no undo*;
"Remove access"; *It started at 20:05.* and *Nothing has been deleted.*; S7's
two lines; S8's *Try again*; *Closing this signs the phone out again.*; R1's
title and footnote; R2's *named themselves · you added Petr*; R3's *Use Petr
again*.

**Where the build departs from the board, and why:**

1. **S7 keeps a close.** `Sheet` always draws one, and Chrome B says it must;
   while deleting it does nothing. The board drew S7 without one.
2. **Reading the plan is not drawn.** The sheet is empty until the server
   answers — a second or less on a signal.
3. **A failure to read the plan is S8's words with a plain *Try again* button,
   not the hold.** Nothing has been shown, so nothing may be held: a hold there
   would delete without the person having seen what. The board's S8 — the hold
   — is the failure of the delete itself.
4. **N4 is not built,** as the board says: the name is asked in one place,
   after the link, for an invite and a code alike.
5. **The phone after a delete is a fresh install,** sample night and all — the
   wipe empties every table and AsyncStorage and reloads. What a fresh install
   should show is A7 in `app-store-launch.md`, a separate question.
6. **R1 is reached only by a claimed seat** (an anonymous phone that redeemed a
   code). On the admin's phone *You* still opens the member sheet, where the
   admin renames their own seat as before.

**Not yet seen on a phone.** `check:ui` walks the routes; nobody has deleted
an account on a real phone. The first real delete should be a throwaway
account, not the owner's.

## The full board, in code — parts 0 and 1 (24 November)

The new look (`design/explorations/full-board/`, approved 22–23 November) is
going into the app in parts, fewest open questions first. The order, what each
part holds and what it waits on is `design/explorations/full-board/plan.mjs`,
shown on the board as **Building it**, where every built screen sits beside its
drawing with its own review key (`built-<id>`).

**Part 0, the look underneath** — every screen wears it now:

- `tokens.ts`: the kit's palette in both themes, plus `top`, `bar`, `lift` and
  the rest of the frame (`look`, `type.look*`). `loss` is the kit's grey, as the
  board draws it; My stats' red is open (plan, *Across parts*).
- Libre Franklin and Inter ship in `assets/fonts/` (OFL). Every `Text` and
  `TextInput` comes from `components/Text.tsx`, which resolves a weight to the
  loaded face (`design/fonts.ts`). This reverses "no web font ships".
- `Screen`: the ink top, a bare back chevron, the sheet rising 26 into it. The
  head no longer scrolls on any screen (`headScroll` is kept, ignored).
- `Sheet`: 24 corners, title 700 24, a 32 close, `onBack` for a later step.
- `Bar`, and a `bar` prop on both chromes: the primary action as the footer.
- `Card`, `CardRow`, `SectionLabel`, `Chip`; `Keypad` as a hairline grid;
  `Preset` outlined; `Spot` draws the icon board's drawings
  (`src/art/spots.ts`, generated by `full-board/export-art.mjs`).

**Deviations, on purpose:** `dim` keeps the app's readable value (the kit's
#9AA2B1 is 2.5:1 on white); a screen not yet in its part keeps its primary as a
filled button in the content until its part moves it to the bar.

**Part 1, approved with nothing open** — `/bill`, `/boosters`, `/booster`,
`/pick`, `/log`, `/your-name`, built and photographed beside their drawings
(`scripts/ui-look.mjs`). Not yet seen on a phone.

## The full board, in code — parts 2 and 3 (27 November)

**Part 2, the night** — Home, Tonight (the pot on the ink, the shares bar, the
hold bar), the player card, entry, seating, tools, the spends, rounding, end
time, the money and bill rules, handing over and passing the game, sign-in,
invite, claim, groups. **Part 3, the end and the rest** — Count up, Deductions,
Settle up, Who pays whom, the settled night in its three views, My stats, the
calculator (`/odds`, `/run-out`), and **Your plan** (`/plan`, `/plan-change`).
Every one of them photographed beside its drawing; none yet seen on a phone,
and from now on the phone is a TestFlight build, not Expo Go.

**Not built, on instruction:** *which hand wins* and the side-pot calculator.

**Your plan sells nothing yet.** Owner, 27 November: screens now, store later.
Every store call goes through `src/lib/purchases.ts`, which answers "no store";
the screens print no price (prices are only ever the store's own strings) and
their bars stay faint. Wiring it is that one file, once the RevenueCat project
and the App Store Connect subscriptions exist.

**Owner, 27 November — confirmed:** the rank number is dropped on settled
rows; the settle status pill is neutral grey; *Nudge the table* hides once
every transfer is paid. The playing card face stays white in both themes (seen in both, same day).

**Decided while building, not by a drawing** (each to confirm on the board):
the app keeps its own
strings *Invite a player*, *QR code*, *Offline* where the board's differ; the
odds red in dark is 68 − 4d
(it was 4.47:1 on the lifted card). Amber and the losses colour on My stats
are still the owner's to answer.

**Fixed on the way, each now red in `check:ui` if it comes back:** the ink top
swallowed taps on the sheet's first 26 points (pointer events, `ui-odds`); the
bar's narrow half collapsed to a zero basis on the web and left *Fix* off the
edge (`label-out-of-its-control`); the audit measured at a NaN scale because
its fake viewport has no width (`scale.ts` falls back).

## Sign-in and opening an account — every case (30 November)

Owner, 30 November: *work through the whole sign-in and registration process
for all cases; users see only the texts necessary and never get confused about
what to do.* Four decisions of theirs, the same day:

- **Anyone may open an account with an email alone**, and starts on **Free**.
  A **promo code** (the owner's word for it) makes it Full. Before, an address
  with no account met "Got a code? Type it here." and nothing else.
- **A promo code on an existing account** is typed on **Your plan → Have a
  promo code?** (`/promo-code`).
- **Another account's unsent nights are asked about, not sent** — `queueOwner.ts`
  and `/other-account`.
- The sign-in code is a **promo code**; the seat one stays an **invite code**.

| # | Who | What they see now |
|---|---|---|
| 1 | Has an account, any phone | Settings → **Sign in** → Email → **Email me a link** → *Check your email · We sent a link to … · Open it on this phone.* → tap the link → *Signed in* → home. |
| 2 | New, with a promo code | Sign in → Email → **Email me a link** → **Create an account** · *There's no account for … yet.* · Promo code (optional) → **Create account** → Check your email → link → *Your name* → home, on Full. |
| 3 | New, no code | The same, leaving the code empty → Free. |
| 4 | Typo in the address | Step 3 shows the address back — *There's no account for … yet* — with **Use a different email**. |
| 5 | Left before opening the link | Settings: *Waiting for you · Open the link we sent to … to finish.* and **Send the link again**, which opens the sheet on *Check your email* for that address. Sending again never asks for the code twice. |
| 6 | Claimed a seat / watching, no account | Settings: *You have no account on this phone yet. Sign in to keep your seat if you change phones.* Opening an account from here keeps the seat (the anonymous account becomes theirs). |
| 7 | Has an account, given a code later | Your plan → **Have a promo code?** → **Use code**. |
| 8 | Link expired, used, or opened elsewhere | *This link doesn't work any more · Each link works once, and not for long.* → **Send a new link**. |
| 9 | No signal / too many emails | *No answer from the server, so no email has gone out…* / *Too soon after the last one…* — the bar counts down. |
| 10 | Another account's nights on the phone | After sign-in: **Nights from another account** — *Add them to my account* or *Keep them on this phone* (nothing is sent until that account signs in here again). Settings says *Not sent* until answered. |
| 11 | Signing out | This phone only (it signed the account out everywhere before). |
| 12 | Watch link with no signal | *No connection · Open the link again when you have signal.* (it said the link wasn't live). |

**Gone from every screen a person reads:** the redirect address and the
Supabase dashboard path under it (development builds only now — reversing
B86, test in `authLink.test.ts`), *IF THE BUTTON DOES NOTHING* and its paragraph,
and Supabase's own sentences — every failure goes through `explainSignInError`
(`signInLink.ts`, tested), which ends in *Something went wrong. Try again in a
minute.* rather than the server's words.

**⚠ Draft copy, the owner's to confirm** — every sentence in the table is new
or reworded on 30 November, none is from a board. Two things this repo cannot
see: the wording of Supabase's own *confirm your email* mail for a new account
(set in the dashboard, Authentication → Emails), and whether that mail reads
well beside *We sent a link to …*.

**Not seen on a phone yet.** The web build cannot open a `pokerclub://` link,
so the last step of every case — the link landing — is held only by the unit
tests and the live redirect check of 29 November.

## Invite codes are four characters (owner, 13 December)

*"Change the inv code format to 4 symbols and the entry fields accordingly."*
`0036_four_character_invites.sql` issues a seat's code as four characters from
0007's alphabet (a code issued before it is still ten and still works). The
screens follow, with the length read from `src/lib/inviteCode.ts`:

- **X2d `/claim`, typing** — one field of four, not two of five. The line
  under the title reads *"Four characters, from the invite."* (was *"Ten
  characters, …"*). ⚠ The owner's words changed, so the string did; no board
  draws four.
- **`/groups`, last page** — the same single field.
- **C3 `/invite`** — four tiles in one group, larger than the board's (it drew
  six at 32 points); an older ten-character code keeps its two groups. The
  reset sheet's two lines read *"A new four-character code takes its place…"*.

The trade is written in 0036's header: four characters can be guessed, given
time — `0037_four_tries.sql` now caps attempts at four per account (below).

## A member's home in the host's group — B134 (13 December)

On 12 December Vahicka, who had claimed a seat in Kaklebi, saw *Start a
session* on his home and opened the night there; it reached nobody. Home
decided "member" from the roster, and a claimed phone's roster never says it.
The club now carries the server's fact (`book.host_user_id` against the
account, stamped by every pull — `src/lib/hostedBy.ts`), and with it home is
the approved board **`home-member`**: *Hosted by Andro*, no start card, and a
running night as *Tonight · you're in for …*. The game reaches a member by
being passed (game-admin cut, *Who can take a game*).

Decided against the docs, and open:

- ⚠ **The cut and the server disagree on who may open a night.** The game-admin
  cut's table says a Full member can *take* a game, "open one, or be passed
  one". The server lets only the book's host open a session in it
  (`session_host_insert`, `is_book_host`), and the owner's expectation on
  13 December is that the host opens and passes. The app follows the server
  and the owner: no start card in a group another account hosts, on any tier.
  If a Full member is ever to open the host's night, that is a server change
  first.
- ⚠ **No words are drawn for refusing O1** in a group another account hosts.
  Home's start card is the only way to O1 and it is gone; a phone that reaches
  `/new-night` anyway gets the sheet closed, saying nothing, rather than an
  invented sentence.
- ⚠ **No line is drawn telling a member that the host opens the night and
  passes it.** `home-member` draws none, so none is shown. If the owner wants
  one under the header with no game running, it needs writing.
- **A member's own group** is made the way any group is: Settings → Your groups →
  New group. Its home is that member's, with its start card. Nothing on the
  host's group's home offers it, and no board draws it there.
- ⚠ **The host's name** comes from the server (`account_deletion_plan().seats`,
  `name_in_book`: the host's seat, else their profile name). Without it the
  eyebrow reads *Hosted by —*, as it always could; no string is drawn for a
  host whose name is not known.
- Not yet seen on a phone. Vahicka's phone takes it at its next pull (on open,
  at most every ten minutes); until that pull the card can still show, and
  B140 is the floor under it on the server.

## Four tries at a code (owner, 13 December)

*"Lets limit the number of code entry attempts to 4 and build the relevant
interface for all states in code entry."* `0037_four_tries.sql` counts wrong
codes on the server, per account: four in a row lock checking for an hour, a
match clears the count, and a claim spends only a code its caller has just
checked (so `redeem` is no longer a second, uncounted oracle). Checking now
needs a session, so `/claim` signs in anonymously first, as a claim always did.
Every way in — a link, X2d, `/groups` — goes through `/claim`, so the states are
all there:

| State | What it shows |
|---|---|
| X2d typing, before any miss | unchanged — nothing mentions a limit |
| X2c dead, after a miss | the dead copy, then *"3 tries left."* / *"1 try left."* |
| X2d typing, after a miss | the same line under the alphabet footnote |
| **Locked** (new) | title *"Too many tries"*; *"4 codes in a row didn’t match, so checking is paused until 21:40."*; *"Ask whoever invited you to read the code out again."*; *Type a code instead*, faint until the hour is up |
| A phone already locked | opens `/claim` on Locked, not on the field |

⚠ **Every string in the table above is NOT DRAWN** — no board has a tries
state. They are written in the voice of X2c, name no code, group or host (the
lock is a fact about the phone, not about any code), and want sign-off.
⚠ An old build calling the old way is refused (anon can no longer check), so
codes go only to phones on this build or later.

## The game end, v3 (owner, 18 December) — `GAME_END_V3`

Built for that night's game from `design/explorations/game-end-audit/` (the
board's "Proposed v3"). One switch in `src/lib/hidden.ts`; false puts the
17 December flow back, and `scripts/ui-journeys.mjs` walks whichever it says.

- **Count up → Deductions → the settled night.** Deductions' bar is
  *Close the session*, Settle up's own words and `closeNight` call; steps read
  *1 of 2* / *2 of 2*. `/settle-up` stays for E5 and for the transfer list.
  ⚠ Settle up's sentence *"The piggy bank is set aside for the group."* has no
  home under v3 (G4); the rule block names who holds it.
- **The scores on Deductions are `SessionRow` over `settledRows`** — the settled
  night's row, so a fronter reads `−160 +1,400` here as there, never `+1,240`.
  Shown only when something comes off; otherwise *Nothing comes off tonight*
  heads the screen (its existing line, moved up).
- **The game figure keeps the chips-out mark on Deductions** (owner's board
  comment), as Deductions drew it before. Not on `/settled`, which never had
  it: at 360 its 16 points wrap the widest rows and the settled list's
  eight-row budget in `ui-journeys.mjs` drops to seven.
- **Each rule opens as THE BILL does** — `SectionLabel` with its figure, then the
  share rows' pencil (owner's board comment: the name wrapped beside the pill).
  The pencil keeps the pill's spoken label, which the night pass reads.
- **The destinations line ("$X back to …") is gone** — every figure in it is a
  block's total, one card down.
- Open: G1 (B150), G2 (an unpaid bill reads as the holder's), G3 (SpendList's
  empty line still says "worked out at settle-up"), G4 above, G5–G7 (B151).
  **Not yet seen on a phone.**

### The total in play (owner, 20 December)

Option B on the board's *The total in play* artboard, without the buy-in count
("they don't make much sense"): a `SectionLabel` **IN PLAY** with
`balanceCheck().boughtIn` at its right — the figure Count up's *Balanced … in
play* and the CHIPS block read — heading Deductions and the settled night's two
Final views, and `/watch` through `NightResult`. Not on On table, whose CHIPS
block states it. Behind `GAME_END_V3`. The settled list's eight-row budget in
`ui-journeys.mjs` still passes with it. **Not yet seen on a phone.**

### The total in play moves to the header (owner, 21 December)

The owner on the 20 December label: *"I didn't like the way it looked."* Ten
placements were drawn over the real screen (five in the body, five in the
header) and **H1** was picked: on `/settled` the meta line reads `08:56 → 12:12
· $5,000 in play`, the figure in the head face at 700, and the `IN PLAY` label
over the list is gone. On all three views, On table included.

**The view control is on the title row** (*"I'd like filter to go up"*), in
`Screen`'s `trailing` as `/stats` has its dropdown; the 9 September cut had it on
the meta line. **The views are named `Full`, `Grouped`, `On table`** (owner, the
same day; they were `Final, detailed` / `Final, grouped`), on `/watch` too, since
the names are one function. With the short names the date ends 39 points clear
of the control at 320 wide; under larger text it wraps rather than collides.

**`/watch` and Deductions the same** (owner: *"do the same on watch and
deductions"*), through one component, `InPlayMeta`. A watched night that has
ended reads `3h 17m · $5,000 in play` (the player count and `settled` were cut
from that line on the owner's word: the three did not fit) with its control on
the title row; Deductions has no other meta words and reads `$5,000 in play`
under its title. The `IN PLAY` label is gone from all three.

The line is two texts, so where it is ever too long it is the lead that is cut
and never the total. `/watch`'s title is the short date now, as `/settled`'s.

*Open.* **None of the three seen on a phone.** `/watch` was photographed once
in the browser with the seeded night fed to it by hand; a real watched night
has not been seen.

## GR5 · *Can open games* (B154, 20 December)

COPY NOT DRAWN. The row's label is the owner's own words ("can open games"),
and no design cut has the row. It is a switch under *Pays into the piggy bank*,
drawn only on the host's phone and never on the host's own row. A member it is
on for sees *Start a session* on Home; nothing on their phone names the mark.

## GR5 · Standing (B158, 20 December)

Read-only on a group the server holds, showing the drawn values (Admin, Member,
Name only). On a group that has never met the server it is still the *this is
me* control, and its first tap now reads "Tap again: <name> is you on this
phone" — COPY NOT DRAWN, mine, for review. "this is me" / "this is you" were
already invented, flagged in `member.tsx`.

## O5 · the group's piggy bank rule (B161, 21 December)

*Who pays in* is rev 18's own phrase for GR8. The line under it — "Filled names
pay into the piggy bank when they win. Tap a name to leave them out of it." — is
COPY NOT DRAWN, mine, for review. Filled means pays in; L6's tonight sheet keeps
its own reading (filled = off for tonight).

## Tonight · the queue has stopped (B163, 21 December)

A row above the dock on the phone recording the game, in N12's shape (count
pill, a line, one word at the right), shown once anything this phone has
recorded for the night has gone unsent for two minutes. Above N12's row when
both show. N11's `N waiting` in the dock is unchanged.

**⚠ COPY NOT DRAWN — a draft, for the owner:**

| Where | String |
| --- | --- |
| the line | `changes not sent since 20:41` (`change` for one; the time dropped where it is not known) |
| the word at the right | `Details` — opens Settings, where the account line gives the reason |

Watched by: `unsent.test.ts` (when it shows and what it says),
`outboxStore.unsent.test.ts`. **Not held by `check:ui`** — no check can make a
queue two minutes old on a signed-in phone — **and not seen on a phone.**

Decided here, not by a doc: it does not show on a phone with no account (that
is *Saved on this phone*, which Settings says), and the count includes what the
queue could never send (B162).
