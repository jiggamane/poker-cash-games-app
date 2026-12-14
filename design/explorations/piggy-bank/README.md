# Piggy bank: design first, 14 December 2026

**Not a handoff, and not in the app.** The owner's request of 14 December:

> lets work on the interface of the piggy bank section and also add additional
> info as to who contributed how much, suggest other metrics too. deisgn board
> only first

Today the piggy bank is one sheet of rules (`apps/mobile/app/piggy-bank-rules.tsx`,
L6): the rate, who collects, who is off tonight. No screen shows what is in it,
though `docs/01-product-logic.md` has always said it carries over with a balance.

Drawn in the approved look (`../full-board/kit.mjs`). **No app code has changed.**

## Files

- `build.mjs`: writes `index.html`. Every figure is added up from `BOOK` at the
  top of the file, so the phones agree with each other. With `--canvas <dir>` it
  also writes one `.dc.html` artboard per phone, for the review canvas.

```bash
node design/explorations/piggy-bank/build.mjs
```

Published for review as the claude.ai canvas `RsMCtAMxEdQew3G2dXPNc7` (private
to the owner).

## What the draft decides

- **The piggy bank is a pushed screen**, a place with no bar. Its rules stay on
  today's sheet.
- **The balance is the headline**, on the ink, with who holds it.
- **Who put in, largest first**: total, share of everything that came from
  wins, nights paid in, average. Two drawings: a bar per person (screen 1) or
  one bar and a table (screen 3). A name opens that player's nights (screen 4).
- **The balance is not what the holder has.** A transfer to the piggy bank
  nobody marked paid is in the balance and stated apart, with who owes it.
- **Night by night** (screen 2): each night's take, rounding, a count written
  off, a spend the piggy bank covered, and the balance it left.
- **No figure for tonight.** The sheet during a game gains one row, what was in
  before tonight. `11-bill-and-piggy-bank.md`'s rule stands.

## The eight suggested figures (screen 5)

M1 average a night · M2 biggest night · M3 who put in most · M4 share of all
winnings · M5 where it came from (wins, rounding, write-offs) · M6 paid out ·
M7 how often someone sat out · M8 the pot four nights on at this pace.

## Open

- Option A or B for the list, and which of M1 to M8.
- Where the screen opens from: a main-menu tile, a row on The group, the
  `Group piggy bank` line on a settled night, or the row on tonight's sheet.
- Who can see it: every member (drawn), or the admin and the holder.
- Money leaves the piggy bank only as a spend on a night's bill today. A
  withdrawal between nights has no entry to write and is not drawn.
- **Every word on the new screens is new**; the board's Open section lists
  them. None is from a handoff.
- **The figures are a sample.** Only Fri 20 Nov ($126) is the seeded night.
- **Not checked against the engine:** that every figure here can be read off
  settled nights (each winner's piggy bank term, spends covered by the piggy
  bank, the rounding remainder, a write-off, a transfer marked paid). That is
  the first thing to settle before a screen is written; the sums belong in
  `packages/core`, with tests.
