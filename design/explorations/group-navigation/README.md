# Group navigation: design first, 20 December 2026

**Not a handoff, and not in the app.** The owner's request of 20 December:

> lets work on the design of the group navigation inside the app. i want to to
> have the players management, roles and accesses mgt, game rules and settings,
> think of more features that we could take there from other parts of the app
> or what we've been missing

It builds on `../group-menu/` (15 December: the group opens a list of
sections) and keeps the owner's decisions in `../entry-groups-roles/README.md`
(4 and 6 December: one admin, two rights with exceptions, one invite link,
archive not delete) and `docs/ux-account-groups-settings.md` (group settings
live in the group). Drawn in the approved look (`../full-board/kit.mjs`).
**No app code has changed.**

```bash
node design/explorations/group-navigation/build.mjs            # index.html
node design/explorations/group-navigation/build.mjs --canvas <dir>   # + one .dc.html a phone
```

Published for review as the claude.ai canvas `BVk8QvxwiLa2Fro8iY8okW` (private
to the owner).

**Phones 8 to 10 are superseded** by `../roles-and-access/` (the same day),
which takes that part further and changes two things: each right is one
control with three positions, and a person can only be given more.

**Phone 15 is superseded** by `../next-game/` (the same day).

**Phones 4 to 7 are superseded** by `../players/` (the same day).

## What the draft decides

- **Everything about a group is behind Home's *The group*:** fifteen things
  under four labels on one page (Play, People, New nights start with, This
  group). The map at the top of the board says where each is today.
- **No hub screens.** `09-navigation.md` allows two pushes below Home and the
  group is the first, so every door opens its screen directly.
- **Players** (4 to 7): last played on every row, what somebody is as one word
  at the right, and three things the roster could not do: answer a request to
  join, join two names that are one player, rest a player without removing them.
- **Roles and access** (8 to 10): the 4 December model drawn for the first
  time. Two switches for the group, three positions per person, the result read
  back in words, and one sheet with who can do what. *Can be passed a game*
  (GR4's second view) moves here.
- **The game** (11 to 14): the last-game layer made visible on Standard buy-in,
  Usual table, the group's Money rules one push nearer, Boosters we play.
- **New** (15 to 18): Next game with answers, Activity, Export, and Details
  with archiving.

## Open

- Whether the front page is too long at fifteen rows.
- Sessions here as well as on Home (carried from 15 December).
- Whether a host can add a new name at the table.
- Who sees Activity.
- Next game is the one large feature: a date on the group and an answer per
  member on the server.
- Join two names is drawn one way, with no undo.
- **Every string is a draft** except the app's own row names; the board's Open
  section lists them. None is from a handoff.
- The figures are a sample; nothing is read off the engine.
- Not drawn: seasons, a one-night guest, a food rota, pay details per player.
