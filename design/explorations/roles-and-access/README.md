# Roles and access: design first, 20 December 2026

**Not a handoff, and not in the app.** The owner picked this as the first part
of `../group-navigation/` to take further, the same day. It replaces that
board's phones 8 to 10.

The model is the owner's of 4 December (`../entry-groups-roles/README.md`):
one admin, and two things a member may be allowed, for the group and per
person: host a night without the admin, and read nights they did not play.
Drawn in the approved look (`../full-board/kit.mjs`). **No app code has changed.**

```bash
node design/explorations/roles-and-access/build.mjs            # index.html
node design/explorations/roles-and-access/build.mjs --canvas <dir>   # + one .dc.html a phone
```

Published for review as the claude.ai canvas `7ZacqJAX29DAgYG1MBzMH4` (private
to the owner).

## What the draft decides

- **Each right is one control with three positions** (5, 9): Nobody / Some /
  Everyone, and Who played / Some / Everyone. The group's setting and its
  exceptions are one sheet; the page (1, 2) shows the result as a value.
- **A person can only be given more.** The group navigation board's "own
  nights only" for one person is withdrawn.
- **The right and the means together:** under each name, whether they could
  open a night today. No plan is ever named.
- **Hosts read everything**, as a locked tick.
- **Both sides of hosting** (6 to 8): the member's Start card, the admin's
  card saying a night was opened, and the member who has the right and no host
  night left.
- **Limited to their own nights** (10, 11): a night they cannot read does not
  exist for them (owner, 20 December). No dated row, no count, no card for a
  running night they are not seated in.
- **A member reads the page too** (3), and *Who can do what* (4) is the same
  sheet for everyone.
- **Hand over** (14, 15) needs a plan and is held; **taking a dark group over**
  (16) is the other way a group changes hands.

## Open

- Leaderboards for someone limited to their own nights.
- Whether the old admin keeps hosting after handing over.
- *Take this night*, the admin taking a night a member opened: no sheet drawn.
- Whether a name a host adds at the table needs the admin's nod.
- **None of it exists on the server:** one host per group, no record of a
  right, and the admin cannot move (`book.host_user_id`).
- **Every string is a draft** except the roster's *Can take a game* and *Name
  only*. None is from a handoff.
