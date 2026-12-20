# Players: design first, 20 December 2026

**Not a handoff, and not in the app.** The owner picked this as the third part
of `../group-navigation/` to take further, the same day. It replaces that
board's phones 4 to 7. Access on a player's sheet is `../roles-and-access/`;
the invite follows the one-link decision of 6 December
(`../entry-groups-roles/README.md`, § 3.6a and 3.6b).

Today: `/players` (GR4), `/member` (GR5), `/invite` (C3, one code a seat).
Drawn in the approved look (`../full-board/kit.mjs`). **No app code has changed.**

```bash
node design/explorations/players/build.mjs            # index.html
node design/explorations/players/build.mjs --canvas <dir>   # + one .dc.html a phone
```

Published for review as the claude.ai canvas `ERwJ9Kxpjymwjpu5YTGMp3` (private
to the owner).

## What the draft decides

- **One list, no pending section** (1, 2): a request to join is a card above
  it. Every row says when the person last played; the word at the right is
  what they are. A member sees who runs it and who can host, nothing else.
- **Adding looks for the same person first** (3, 4), then offers the invite once.
- **One player** (6 to 9): in the app, name only, yourself, and another player
  read by a member. *Leave this group* is on your own row.
- **One link** (10 to 13): the group's link and QR first, people not in the
  app under it; what the link opens (names only); waiting; the admin's answer.
- **A new phone is one step** (14): a new link to the same seat.
- **Rest before remove** (16, 17): Rest keeps everything and stops offering
  the seat. Remove is held and says what stays.
- **Same person as** (15) is recorded, so it can be undone.
- **A member reads only what they may:** another player's figures are counted
  over the nights the reader can open (owner, 20 December).

## Open

- What a removed player's phone keeps; removal revokes nothing today (B57).
- Leaving with money outstanding: payments are hidden, so no condition is drawn.
- A list of removed players, to bring somebody back.
- A long list (search, order) past twenty players.
- Whether a rested player wakes when seated, or only by hand.
- The landing page has to be a web page; the app's links are `pokerclub://`.
- Whether a declined phone can ask again.
- **Every string is a draft** except Players, Add a player, Name, Pays into
  the piggy bank, Their nights, Remove from the group and Name only.
