# Group menu and leaderboards: design first, 15 December 2026

**Not a handoff, and not in the app.** The owner's request of 15 December:

> lets design the leaderboards section of the group menu *we will have the group
> open not just the list of players but rather a list of sections where players
> is one of them, include more of the group's settings there and design it too

Today Home's tile *The group* opens `/players`, and the group's settings (name,
currency, standard buy-in, money rules, hand over admin) sit in the app's
`/settings` beside the account. `docs/leaderboards-and-prizes.md` is the menu
of rankings this draws from; it draws that doc's § 5 items 1 to 3 and nothing
about prizes or the pot.

Drawn in the approved look (`../full-board/kit.mjs`). **No app code has changed.**

## Files

- `build.mjs`: writes `index.html`. Every figure is added up from `BOOK` at the
  top of the file. With `--canvas <dir>` it also writes one `.dc.html` artboard
  per phone, for the review canvas.

```bash
node design/explorations/group-menu/build.mjs
```

Published for review as the claude.ai canvas `3zzp1Qz7AA1mhwfW7X7zzP` (private
to the owner).

## What the draft decides

- **The group opens a menu, not the roster** (screens 1 to 3): Players,
  Leaderboards, Piggy bank, Sessions, each with a one-line status, then the
  group's settings as rows on the same screen. A member reads it as values.
- **The group's settings leave the app's Settings** (screen 9 is what stays:
  the account and this phone).
- **Leaderboards is a pushed screen with one table** (4): best net first for
  the year, nights, wins and losses, the move since the last night, your row
  tinted. Four segments re-sort it: Net, A night, Wins, Nights.
- **Showing up and Records** further down (5): a dot a night with hours, and
  four single-night bests.
- **One player** (6): a sheet with their nights and where they finished, and
  *Finished ahead of you* over shared nights. Never *beat*.
- **Nothing ranks losing unless the group asks** (8): Rebuys, Biggest loss and
  Slowest to pay are switches, all off, on the one new settings sheet.

## Open

- Net or game result as the default ranking (`leaderboards-and-prizes.md` § 4.1).
- Whether Sessions belongs here as well as on Home.
- The period control: drawn as a `2026` dropdown; the book as the season needs
  closing the book, which is not built.
- *Counts from 3 nights* is a number picked for the drawing.
- Who sees the leaderboards, and on which tier (§ 4.7).
- *Leave this group* and *Your groups* on this screen are suggestions.
- The Piggy bank row assumes the 14 December board (`../piggy-bank/`) goes ahead.
- **Every word marked new is new**; the board's Open section lists them. None
  is from a handoff.
- **The figures are a sample**: six made-up nights that sum to zero. Only the
  three winners on Fri 20 Nov are the seeded night's.
- **Not checked against the engine:** that the table, the dots and the records
  are each one read over settled nights in `packages/core`. `myStats.ts` holds
  the per-person version; the group-wide one is not written.
