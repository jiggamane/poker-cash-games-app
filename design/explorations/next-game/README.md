# Next game: design first, 20 December 2026

**Not a handoff, and not in the app.** The owner picked this as the second part
of `../group-navigation/` to take further, the same day. It replaces that
board's phone 15. Who may set a game follows `../roles-and-access/`.

Nothing in the app knows about a night before it opens; scheduling is item 6
of `docs/competitive-research.md` § 8.1 and was not planned. Drawn in the
approved look (`../full-board/kit.mjs`). **No app code has changed.**

```bash
node design/explorations/next-game/build.mjs            # index.html
node design/explorations/next-game/build.mjs --canvas <dir>   # + one .dc.html a phone
```

Published for review as the claude.ai canvas `Kei7GeruTyPBFPiWzS3PeE` (private
to the owner).

## What the draft decides

- **One game at a time** (owner, 20 December): a group has a next game or it
  has none. No list of dates, no calendar.
- **The question is a card on Home with the answers on it** (5, 6): In, Maybe,
  Can't. One tap, changeable until the table opens.
- **Setting a game is offered, not typed** (1): the group's usual nights, time
  and the places played before, as chips.
- **The app tells nobody by itself** (2): one fixed message through the
  phone's share sheet, as Nudge does. Everyone in the app sees the card.
- **People without the app are answered for** (3, 4) by whoever set the game.
- **The admin, and anyone who can host, can set it.** No third right.
- **Everyone in the group reads who is coming**, including a member limited to
  their own past nights: an answer holds no money.
- **Four states, one card** (9 to 12): full with a waiting place, too few the
  day before, moved (a new day clears the answers), called off.
- **The day** (13 to 16): Start carries the count, New session opens with the
  people who said In seated, and the next usual night is offered once the
  night is settled.

## Open

- Whether a place belongs in the app at all.
- A reminder that reaches only those with no answer needs notifications.
- The link in the message: the app's links open nothing without the app today.
- Too few: whose number (4 is drawn). Seats: on the game or on the group.
- Bringing somebody (plus one), and the one-night guest.
- Whether the admin is told when a host sets a game.
- Server: one row a group and one answer a member. Independent of the rights.
- **Every string is a draft** except Start a session, New session and the
  Home tiles. None is from a handoff.
