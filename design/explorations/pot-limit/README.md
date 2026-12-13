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

## What the draft decides

- **The answer is on the ink**: the most the next player can bet or raise to,
  the largest thing on the screen, moving with every action.
- **The hand is the input**: the pot before the action, typed once, then
  actions as rows with the running pot.
- **Call is one tap**; raise is one tap at Min, ½ pot or Pot, or Other for a
  typed amount held to the least and the most.
- **No seats and no folds.** A player is known by what they have in this
  round; the app asks only when somebody could act again.
- **Next round, Undo, New hand.**
- **The rule under the hand**: the sum in the rule's order, then only the
  sentences this hand uses. Read on 13 December in Robert's Rules of Poker,
  the TDA rules and the BARGE rulebook § 1.3.

## Open, for the owner

1. Where it lives (drawn as a fourth Poker tools tile, drawing borrowed).
2. The small blind before the flop: as it lies (3½×) or as a full blind (4×).
3. Chips for "already has in", or seats.
4. Which sizes are shortcuts.
5. Part-pot rounding: down to a unit, or to the smallest chip.
6. Stacks and all-ins are not modelled.
7. **Every string is new** and listed under its phone.
