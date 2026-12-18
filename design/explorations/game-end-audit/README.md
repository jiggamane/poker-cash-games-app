# Game end audit: the last two real nights, 18 December 2026

**A review, not a handoff. No app code changed.** The owner's request:

> use the results of the last game or the one before and apply those to the
> final steps of the game and put them on the board. run a ux audit and figure
> out which actions and data we show repeatedly on game end and optimise the
> experience

Review canvas: claude.ai artifact `914f91cb-a579-49dd-ba82-0665e2322176`
(private to the owner). `build.mjs` writes it.

## The two nights

Read from the live project (`eciozeeqywpgqlxqmprl`) on 18 December: the only two
settled sessions there. `nights.json` is them as stored.

| | 15 December (last) | 12 December (before) |
|---|---|---|
| In play | ₾53,000, 8 players, 50 buy-ins | $39,000, 6 players, 44 buy-ins |
| Rules | none | Kitchen & drinks by size of win, piggy bank 10%, rounding to $10 |
| Off the table | ₾0 (a ₾1,200 food spend, no rule shares it) | $3,710 |
| Transfers | 7 | 5 |

`nights.ts` re-settles both through `packages/core`: both reproduce the
server's frozen transfers and off-table total exactly.

## How the photographs were made

`seed-swap.mjs <night>` points the web build's demo seed at one real night
(temporarily rewriting `sampleNight.ts`, `clubStore.ts`'s currency and the
night's rounding; `git checkout apps/mobile` after). `shoot.mjs <night>` then
walks the built app from Tonight through Count up (typing the real counts),
Deductions, Settle up, Close the session and the three settled views, saving a
PNG and the screen's text per frame into `shots/`. The voided expense on
15 December is left out of the seed (it has no corrects column); the resolved
ledger is the same.

## What was found (full text on the canvas)

1. **Settle up has nothing left on it.** With `PAYMENTS_HIDDEN`, E4 is a
   rounding row and the same *Change a rule and look again* as E3.
2. **The same results, four screens running**: Count up, Deductions' preview,
   the settled night, *On table*. On 15 December nothing came off, so all eight
   figures are identical on all of them, and twice per row on the settled night.
3. **The rounding row is on every screen**: E2, E3, E4 and all three settled
   views. On 12 December it moved nobody.
4. **Deductions states each rule total three times** (card, *$1,400 back to
   Vahicka · $2,310 back to Vahicka*, THE BILL).
5. **Two ways to each rule, on two screens** (September audit finding 11, still open).
6. **Vahicka's breakdown differs between two consecutive screens**: Deductions'
   preview `+1,240 −260`, the settled night `−160 +1,400 −260`.
7. **₾1,200 of food nobody is paid back for.** No bill rule on 15 December, so
   Vahicka is not repaid (by design: *Whoever paid, paid*), and no screen says so;
   the settled night does not mention the spend at all.
8. Small: a spend with no note uses its amount as its name; *Rounding · off ·
   to the dollar* on a lari night; *See the final result* footer on one view of three.

## Proposed

Count up → Deductions → settled. Deductions' bar closes the night; rules come
before the result, each total once, the spend inside the card it pays for; one
way to a rule; one decomposition (`resultFormula().caption`) on both screens;
rounding on Count up and the settled night only; a spend no rule shares is
said out loud with one tap to share it. **Every new word on the proposed phones
is a draft** and listed under its phone.

## Open

- Whether the per-player transfers come back (`PAYMENTS_HIDDEN`) decides whether
  Settle up ever has a job again. Drawn as: if they do, they belong to the
  settled night's *Who pays whom*.
- Hiding the rounding row when it moved nobody contradicts `NightResult.tsx`'s
  documented intent (*says `off` rather than vanishing*); the proposal keeps it
  on the record and drops it only in between.
- Not seen on a phone: web build at 393 × 852.

## v2, after the owner's comments (18 December)

> when we finish count up, we need to show the standing … then at the next
> screen, once we enter the deductions, if they were not yet there, then after
> adding them, we need to make sure we show the final scores with the
> deductions in them and in the UI that we currently use in the app … whoever
> fronts this bill is shown the plus and the minus figures for that bill …
> differentiate whether we've already had or not the bills and the deductions

Three artboards above the v1 ones (`ProposalV2-*`):

- **The rule.** Count up ends on the standings. Deductions asks one thing: is
  anything to deduct on the night (a spend, or an active money rule)? Yes: it
  opens on the final scores with the rules below. No: it says so and offers
  *Add a spend* and *Add a rule*; once something is added it is the same screen
  as Yes. *Close the session* from either.
- **Path A, recorded during the game** (12 December as it happened).
- **Path B, nothing recorded** (15 December): nothing at all; a spend with no
  rule (what really happened); and after adding the group's usual two rules.
  That last state is `dec15-added` in `nights.json`, settled by the engine. It
  is never on the server.

The final scores use `ScoreBreakdown`'s tray: the `food` and `piggy` glyphs
from `Icon.tsx` on `offTable` / `offTableWash`. The fronter's fork and knife
reads both figures, never netted: Vahicka `−160 +1,400` (12 Dec), `−260
+1,200` (15 Dec, added). The row's figure is `resultFormula().net`, not
`finalPosition`, which also counts the piggy bank its holder only keeps
(v1's drawn phone printed +$5,890 for Vahicka for exactly that reason; fixed).

## v3 — photographed, and every case checked (18 December)

The owner asked that nothing on the proposal be new UI, the score list least of
all. So v3 is not drawn: `prototype.py` changes Deductions in the working tree
only (score list = `SessionRow` over `settledRows()`, the settled night's own
row; the bar closes the night with Settle up's `closeNight`), `shoot.mjs --v3`
photographs it on four nights, and `git checkout apps/mobile` puts the app back.
`dec15-bare` in `nights.json` is a what-if: 15 December with no spend.

`cases.ts` runs 17 variations of 12 December through `settle()` and reads them
back with `settledRows()` (→ `cases.json`). Gaps, on the board's Cases artboard:

- **G1** a spend with no bill rule (15 Dec as played): the money vanishes, nobody
  repays the fronter, and Deductions says "Nothing comes off tonight".
- **G2** a bill `coveredBy: 'unpaid'`: the bill rule's holder reads `+1,400 back`
  exactly like a fronter.
- **G3** SpendList's empty line still says "worked out at settle-up".
- **G4** Settle up's "The piggy bank is set aside for the group." has no home.
- **G5** a rule with *Collected by* left unset: the editor says "held by the
  group", the engine refuses ("names a collector () who is not in the player list").
- **G6** every bill rule made in the app: the editor hides *Collected by* for
  bills and `draftRule` starts it `''`, so the night refuses — path B exactly.
- **G7** a non-player collector chosen after the night opened: only `openNight`
  adds such a person to `night.players`, so the engine does not know them.
  G5–G7 are engine + code reading, not yet clicked through on a phone.
