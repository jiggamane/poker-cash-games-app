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

## 17 December: the walk-through is playable

Owner's comment on the canvas, on C's coach card: *"lets make these more
graphic and interactive"*. C's middle artboard is now a prototype of all four
steps: each coach card carries one of the approved drawings, the control it
names pulses, and tapping it moves the figures and brings the next step. Its
night is a short one of its own (no bill, no piggy bank) so the sums close:
$5,500 in, 3,550 cashed out, 1,950 counted, five transfers. `index.html` shows
the four steps side by side as stills.

## 17 December: where the offer lives

Owner's second comment, on A's dashed card on Home: *"lets have this option once
the user opens the first session (and after the first successful recorded
session we hide the demo option somewhere deeper in app, provide options)"*.
The card moved off Home to the head of the first New session sheet. Three places
for it after the first recorded session are drawn beside row A: a tile in Poker
tools, a row in Settings, a quiet line in New session. Undecided.

Third comment, on option 3: *"this layout but try more buttyon styles for
demo"*. Four more drawings of that one control, same sheet: outlined button,
dashed pill, lifted row with the drawing, and a split bar.

**Decided, 17 December (owner, in chat: "Dashed pill"):** after the first
recorded session the demo's control is a dashed pill under the seating in New
session. The other drawings stay on the board as the record of what was
weighed.

**Decided, 17 December (owner, in chat):** *"demo + guide but the guide should
point at where to click and show step by step advice on how to work with this
screen"*. A and C are one thing now. Row A's middle artboard is the demo table
with its band and a guide that points: a bubble with an arrow at one control at
a time, seven steps over Tonight, Count up and Who pays whom. Row C is the
earlier coach-card version, kept as the record.

## 18 December: the guide, second round

Asked for another design round with no brief, so this one fixes what the first
left weak. A real spotlight: a scrim covers the screen and the one thing being
explained is lifted above it. A control that must be tapped carries a tap
ripple as well as its ring. Table admin opens, and its drawer is a step of its
own with Cash out a player lit. The bubble is a white card with an ink keyline,
so it reads as the guide and not as part of the ink bar. Eight steps, and each
is also a still in the canvas's last row so a comment can name the step.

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
