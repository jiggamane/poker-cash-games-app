# Demo night: three concepts, 15 December 2026

**Not a handoff, and not in the app.** The owner's request of 15 December:

> i feel like we need to add an option to open a demo night - the one that
> won't be saved in the group but will allow users to see how the app works and
> to try it before the game. will also help me test it without leaving records.
> lets start with design and several concepts

Drawn in the approved look (`../full-board/kit.mjs`). **No app code has changed.**

## Why this is not a new idea, only a new place for one

The app already has a demo night: `data/sampleNight.ts`, laid down silently on
a fresh install and presented as the owner's own live game. `docs/first-run.md`
traces what that costs (H1 never appears, a permanent demo club), and B141 is
its cast leaking onto real rosters. Each concept here is an explicit, marked
night the reader chose to open, and any of them should replace the silent seed.

## The concepts

| | For | Whose data | The mark | The end |
|---|---|---|---|---|
| **A · Demo table** | someone who has not hosted yet | six made-up players, three hours in | a band on the ink, with Leave | Leave the demo, or Start it over |
| **B · Practice night** | the host, testing | the real group and rules; never written to the book or sent | an outlined Practice pill, and the role line | Throw it away |
| **C · Guided night** | a first-time host who wants to be shown | A's table | a coach card over the bar, four tasks | Start a real session |

## Files

- `build.mjs`: writes `index.html`, every phone light above dark. With
  `--canvas <dir>` it also writes one `.dc.html` artboard per phone.

## Every new word is a draft

Copy is final in this app and none of these strings is. Each screen in
`build.mjs` lists its new words in `flags`; they are on the canvas under each
phone.

## Open

1. Does a practice night reach the other phones? Drawn as no, which means
   passing the game and `/watch` cannot be practised.
2. Does it spend a Regular's host night? Drawn as no.
3. A's cast is the canonical night's. Whether the demo plays from the start or
   opens three hours in, as drawn, is undecided.
4. Not checked against a real phone or against `check:ui`: this is a board.
