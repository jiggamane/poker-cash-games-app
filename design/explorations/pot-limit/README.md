# Pot limit: design first, 13 December 2026

**Not a handoff, and not in the app.** The owner's request of 13 December: a
pot calculator for pot-limit games, drawn in the approved look
(`../full-board/`) for approval before any app screen is written.

> the hand action entry should be super easy and fast. the options to put in
> are the players' actions and the money before action. players actions can be
> call or raise, there should be shortcuts to choose, the call is a one tap
> entry. the main value that should be highlighted is the max (pot) bet size
> for player in a given position (table action)

A first version was built as a screen the same day (four typed amounts, commit
`8833496` on `claude/jolly-carson-jeoy5f`) and taken back out when the owner
asked for the board first. Its arithmetic stayed: `packages/core/src/potLimit.ts`.

## Files

- `engine.ts`: `packages/core`'s `potLimit()` and the composition the screen
  needs, a hand as a list of actions (`table()`, `next()`). **This is what
  moves into `packages/core`, with tests, once approved.**
- `draw.mjs`: the screen as a function of a hand (`potScreen`) and one tap on
  it (`step`). No imports, so the page inlines it.
- `build.mjs`: writes `index.html`: a live phone, ten drawn states made by
  playing taps through `step`, then what is decided and what is open.

```bash
npm ci   # once: esbuild comes from the root lockfile
node design/explorations/pot-limit/build.mjs
```

## Second take, the same day

The owner on the first board: *"too technical and too complicated … There can
be one or multiple players with their actions before the situation that we're
putting in. And this needs to be available for entry quite easily."* The board
was redrawn around that sentence, and the first take is in git history
(`8786cc2`).

## What the draft decides

- **Three things on the screen**: the answer (*You can raise to*), the pot,
  and the players who acted before you, numbered in order.
- **Adding a player**: Call is one tap; Raise or Bet is a tap and then a
  shortcut (2×, 3×, Pot) or a typed amount. The × takes the last one off.
- **The reason is two lines** of small text under the players: the rule in a
  sentence, and the sum with this hand's numbers.
- **"Do you already have chips in this round?"** appears only when an earlier
  bet or a blind could be yours.
- Gone from the first take: the action log's running pot, Min, Next round,
  the numbered steps.

## Open, for the owner

1. The name is **Pot bet calculator** (owner, 13 December); the tile reads
   *Pot bet* over *calculator* because a half-width tile cuts the full name.
2. The small blind before the flop: as posted (3½×) or as a full blind (4×).
3. **Every string is new.**
4. Stacks, all-ins and the smallest raise are not in it.
