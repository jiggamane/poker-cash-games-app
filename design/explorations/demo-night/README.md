# Demo night: design first, 15 December 2026

**Not a handoff, and not in the app.** A demo night is a night that is not
saved to the group: to try the app before a game, and for the owner to test
without leaving records. Three concepts, each as three phones (the way in, the
night running, the end), drawn in the approved look (`../full-board/kit.mjs`).
**No app code has changed.**

```bash
node design/explorations/demo-night/build.mjs                    # index.html
node design/explorations/demo-night/build.mjs --canvas <dir>     # + one artboard a phone, light and dark
node design/explorations/full-board/preview.mjs design/explorations/demo-night/build.mjs <out.png>   # fit check
```

Published for review as the claude.ai canvas `2NXyd5bea6twDDHxDQTfYZ` (private
to the owner).

## The three

- **A · A door on the main menu.** A dashed row under Start a session opens a
  practice table already playing, with the sample cast. The title, Demo night,
  is the marker. Settled, it has one action and that clears the table.
- **B · A switch on New session.** Your own players and rules. The night is
  drawn in pencil (hatched ink, dashed cards). At the end: throw it away, or
  save it to the group.
- **C · A guided night.** A sheet promises four steps; a coach card floats over
  the real screens; the end hands over to the real Start a session.

## Open

- One concept or two: B serves the owner's testing, A or C the visitor.
- Whether a demo can ever be kept (only B offers it).
- Membership: drawn as needing no plan and spending no host night.
- A demo lives on one phone: no watch link, no passing, no late changes.
- **Every word that names the demo is draft copy**, flagged under each phone.
- Figures are the seeded canonical night's, copied from the full board. The kit
  is not edited; the three parts it lacks (the dashed door, the pencil night,
  the coach card) are in `OWN` in `build.mjs`.
