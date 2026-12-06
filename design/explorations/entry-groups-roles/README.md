# Getting in, groups and roles — UX research

**Not a handoff and not the app.** Owner, 4 December: navigation between groups,
the different user types (plan, admin, watcher) and every way a person gets
into the app, as one piece of research with options compared.

`index.html` is the whole of it, one self-contained page: the four axes a
"user type" is made of, the capability matrix as the server enforces it, sixteen
arrivals, and the options for the front door, the new host's paywall, the
sign-in mechanism, invites, group navigation and showing role and plan — each
compared, with one recommended. Section 6 runs the Home priority table against
any state you pick.

It builds on `docs/ux-account-groups-settings.md` (1 December) and
`../groups-on-home/` (2 December) and keeps the owner's decisions from both.
It **departs from two things**, and says so on the page: the title selector past
three groups (it recommends no current group at any count), and "Free never
runs a game" for a new host's first night (Q1 — the owner's to decide).

Wireframes are grey on purpose. Every string in them is a draft unless quoted
from `design/handoff-game-admin/`. Section 8 lists the seven decisions it needs.

**Choosing on the page (4 December, later).** Each comparison is followed by a
*Your choice* box — eighteen questions — and section 9 reads the picks back as
one model, flags the ones that pull against each other, and lists what the set
needs built. On the published artifact the choices are saved with the page
(document `model/choices`); opened from this folder they stay in the browser.
The file here is the record of the options, not of what was picked.

**Decided on the page, owner, 4 December:** no watchers from outside the group.
Members see the group's games unless that is switched off; an outsider sees no
money, scores or movements. The page is rewritten to match (the share-link
watcher is gone from the axes, the matrix and the arrivals), and two questions
replace the old watcher one: what an outsider's link opens, and who holds the
switch. Not built: `/watch` by share link, `0005`'s share grants and *Share this
night* are all still in the app.

**Added 4 December, § 5.4:** whether a group needs a paid account behind it —
the admin's, any member's, Full only, or a plan on the group — and what a lapse
does. Recommends the admin holding a plan with Regular enough, a paying member
able to step in, and a lapse stopping new games and nothing else. Two more
questions (twenty-one in all).

**Decided on the page, owner, 4 December:** a group is archived, never deleted
for everyone; each member then removes it for themselves. The delete question
is replaced by two: what still works in an archived group, and how far one
member's delete reaches (twenty-two questions in all). Not built.

**Decided, owner, 4 December (evening), and recorded on the page:** a group's
admin holds at least Regular, with a warned period before the group goes dark
(new § 6, six details to choose); the admin sets two rights for members, for
all and per person — hosting without approval, and seeing games they did not
play (new § 7); an archived group is fully readable and unchangeable, and a
member deletes it for their own account on every device; payments and their
tracking are hidden from the app for now. Sections renumbered: lab 8, dead ends
9, decisions 10, model 11. Twenty-eight questions; the decided ones lead the
model in § 11.

**Decided on the page, owner, 4 December:** going dark stops new games and
nothing else; members keep seeing the scores regardless of plans. That question
leaves the list (twenty-seven remain).

**The owner's notes on five choices, applied 4 December:** asking a blank
arrival what they are here for (§ 3.2a, reopening "no choice on the first
screen"); showing the app through explained placeholders with no invented
scores, in place of the demo group or slides (§ 3.2b); one link for every
invite, with a seat that has history waiting for the admin or travelling
pre-approved (§ 3.6a); Apple and Google on top of the email code; and where
Start goes with two groups, drawn. Twenty-nine questions.

**Status on the page, 4 December:** a board at the top, *Where this stands*,
sorts every question into needs you / picked, not final / final. A pick becomes
final only when the owner ticks *Final* on it; the owner's own decisions are
final already. The old § 10 decisions table is gone in favour of the board.

## 6 December — picks and notes applied; the page folds what is final

Read from the page's database: 8 questions final (blank, groups, invite, links,
outsider, past3, paywall P3, signin), 4 picked and not final (door, demo, nudge,
start), the rest open.

- **A final question shrinks to the line chosen and the comparison above it is
  folded away** behind *Show it*, so settled parts are not re-read. Open
  questions gained *Take the recommendation*.
- **Every note is answered under the note itself** (`REPLY` in the script, keyed
  to the note's opening words; a note changed or added since reads *Not read
  yet*, and the board counts those).
- **New, from the note on groups: 4.2 Inside a group** — what a group holds and
  who sees it, three layouts for its page (H1 long page, H2 segments, H3 front
  page with doors, recommended), the People list with roles. Three questions:
  `gpage`, `gpeople`, `gmember`.
- **New, from the note on `newname`: 3.6b** — each option followed on both
  phones, with the duplicate-name and forwarded-link cases. The recommendation
  stays *wait*: its queue is the one the final one-link choice already needs.
- The six findings and the first recommended direction are background now,
  folded in the Summary.

32 questions. Wireframe strings are drafts, as before.

Later on 6 December: 11 final. `start` moved to *sheet* (a sheet asks which
game) and was marked final, so G3's rule 4 is rewritten; `roles` R4 and
`planvis` narrow are final.
