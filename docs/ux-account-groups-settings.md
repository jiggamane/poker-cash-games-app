# Getting in, moving between groups, and Settings: research and plan

Written 1 December, in answer to the owner: *"I'm confused by sign in, sign out,
registration, group navigation (list of groups, entering a group, deleting a
group) and settings: too many rows, many not obvious even to me, and too much
text in sign-in and similar steps. Approach it as one problem."*

**Nothing below is built.** Part 1 is what the app does today, read off the
code (`apps/mobile/app`, `src/lib`) and the web build on `fed20c1`. Part 2 is
what is wrong, as five root causes rather than forty symptoms. Part 3 is the
target. Part 4 is the order of work, split so parallel sessions never share a
file (`CLAUDE.md` § *Two sessions must not open the same file*). Part 5 lists
the decisions only the owner can take.

It builds on the full board (`design/explorations/full-board/`, look approved
22 November, Settings cut on 26 November) and does not reopen it. Where this
plan goes further than the board, it says so.

---

## Part 1 · What the app does today

### 1.1 Getting in: sign in, register, sign out

| Fact | Where |
| --- | --- |
| **Nothing asks you to sign in, ever.** No screen outside Settings mentions an account. A fresh phone opens inside the seeded demo group ("The Thursday game", a live card), as if it were yours. | `_layout.tsx:292-313`, `nightStore.ts:464` |
| **Sign in is the 24th row of Settings**, under *This phone* and *Account*, below the fold. | `settings.tsx:511` |
| Sign in and register are **one sheet with three states**: *Sign in* (15 words) → *Create an account* if the address is unknown (30 words, optional promo code) → *Check your email* (21 words). The full board trims all three (owner, 24 November: *"all of the sign-in screens need much fewer text"*). That trim is drawn and not built. | `sign-in.tsx:143-221` |
| A new account takes **about 6 taps, 2 fields and a switch to the mail app**: Settings → scroll → Sign in → email → link → Create account → mail → link → *Signed in* → Home → *Your name* sheet → Save. | — |
| **A returning user on a new phone gets an empty phone.** `pullBooks` runs only after a claim and from the *Fetch my nights* row, so their groups never arrive unless they find that row. | `claim.tsx:107`, `settings.tsx:176` |
| **Sign out** is one tap, in place, with no confirmation and no feedback. The book stays on the phone and is then held for that account, which later triggers *Nights from another account*. | `settings.tsx:495` |
| If the link is opened on another device, **that device gets signed in**, and this phone waits on *Check your email* for ever. | `authLink.ts:34-57` |
| *Your name* is required: closing it signs you out again, and the foot line says so. If `myName()` fails at the callback, the name is never asked. | `your-name.tsx:45`, `auth-callback.tsx:59-76` |

### 1.2 Groups: the list, entering, leaving, deleting

| Fact | Where |
| --- | --- |
| **The group list is two pushes deep: Home → Settings → *Your groups*.** Nothing else links to `/groups`. | `settings.tsx:309` |
| Home shows the current group's name and **no hint that other groups exist or how to reach them**. | `index.tsx:157-169` |
| Tapping a group switches and lands on Home. **The switch is not saved:** on the next cold start the app goes back to the oldest group, the demo. | `clubStore.ts:354, 406, 498` |
| **Claiming an invite does not select the group you joined**, although the comment says it does. | `claim.tsx:108-111` |
| **There is no leave and no delete, in the app or on the server** (no RPC). Settings says so in a 33-word paragraph: *"Leaving and deleting a club are not built…"*. The demo group is permanent. | `settings.tsx:581` |
| The only path that removes a group is deleting your account (`delete_my_account()`). | `0024_delete_account.sql:400-480` |
| *Remove from the group* (on a player) runs **with no confirmation**, and revokes nothing on the server (B57). | `member.tsx:77-88` |
| Creating a group is 6 taps. *Create {name}* and *Add players later* do the same thing. There is no back between its steps. | `new-group.tsx:58-69` |
| The invite sheet reads names from **tonight's night, not the group**: anyone not at tonight's table shows as *SOMEONE'S CODE*. | `invite.tsx:51, 136` |
| The empty-state walkthrough (four pages) needs zero groups. **No phone can reach it**, because a group is always seeded. | `groups.tsx:40` |
| *Sessions* and *My stats* have their own group filter, separate from the current group. So "group" means two things. | `games.tsx:79`, `stats.tsx:152` |

### 1.3 Settings

Signed-in admin: **25 rows, 7 section headers, up to 9 notes, ~140 words**.
Signed out: 16 rows. **Six rows look like settings but are read-only facts**, and
seven act in place without saying what they did.

| Section | Rows | Problem |
| --- | --- | --- |
| The group | Group name · Currency · Your groups | Name and currency **cannot be edited here** (`renameClub` exists and is never called). *Your groups* is not a setting of this group. |
| The money | Standard buy-in · Money rules · Rules & rulings · Poker calculator | Buy-in is read-only. Rulings and the calculator are tools, and both are already on Home → *Poker tools*. |
| The people | You · Players · Invited · I have an invite code | *Players* is also the Home tile *The group* and the invite icon. *Invited* is not tappable. *You* (seat name) and *Name* (account name) are two different names on one screen. |
| This phone | Copy a backup · Restore from a backup | Fine, but it sits above Account. |
| Account | Where it lives · Name · Signed in as · Plan · Sync now · Fetch my nights · Connection · Share this night · Stop sharing · Sign out | Three of these are diagnostics (*Where it lives*, *Connection*, *Sync now*). *Sync now* and *Fetch my nights* do not say which way they go (`screens.md:2104`). *Share this night* is about tonight, not the account. |
| (unheaded) | Delete account | Ordinary type, its own group, with a 15-word note. |
| Tonight's book | Being recorded | Only when another phone records. |
| The exits | Hand over admin + the 33-word "not built" note | — |

Vocabulary on these screens: **group / club / book / table** for one thing;
**Money rules** is the title of two different screens (`/club-rules` and
`/money-rules`); **Rules & rulings** opens a screen titled *Rules*; copy still
points to *house rules*, a screen nothing opens (`club-rules.tsx:154`).

The full board (26 November) already cuts Settings to **4 rows** plus a
*Settings · account* page of **12 rows, each with a one-line meaning**. It
removes *Your groups* "because it is reached from Home already", **but nothing
on Home reaches it.** That gap is the main thing this plan adds.

### 1.4 Too much text: the measured cases

| Screen | Words now | Biggest offender |
| --- | --- | --- |
| Settings | ~140 | The exits note (33): it describes a missing feature |
| New group · step 2 | 59 | One 47-word paragraph about bills, piggy bank and fees |
| Invite · reset a claimed code | 75 | Three paragraphs before the button |
| Delete account · member | ~90 | Four overlapping explanations |
| Claim your place | ~40 | Three benefit lines, and the title repeated on the button |
| Groups walkthrough | ~119 over 4 pages | Unreachable anyway |
| Sign in · create account | 30 | The promo note restates its own label |

---

## Part 2 · Five root causes

Most of what feels confusing comes from five things. Fix these and most of the
symptoms go with them.

1. **There is no front door.** The app never establishes who you are or which
   group you are in. It drops you into a demo group and hides identity in
   Settings. Every later confusion (whose phone, which group, why sign in) grows
   from that.
2. **Settings is the junk drawer.** It holds four kinds of thing in one list:
   **this group's settings**, **your account**, **this phone**, and **tools and
   diagnostics**. It is also the only door to the group list, sign in and
   joining by code. When everything without a home goes in one list, the list
   explains nothing.
3. **Group is not a place you can see.** No switcher, no persistence, no exit.
   A group is something you are put in, not something you enter and leave.
4. **Screens explain instead of designing.** When a state was unclear, a
   paragraph was added: the exits note, the money-side paragraph, the reset
   paragraphs, the "Closing this signs the phone out again" line. Each one is a
   decision that was not made.
5. **Four words for one thing.** group / club / book / table, two *Money rules*,
   two kinds of *Name*. Ambiguous labels make people read the body text.

---

## Part 3 · The target

### 3.1 Principles (the test for every screen below)

- **One question per screen.** A step that needs a paragraph is two steps or a
  wrong step.
- **Body copy ≤ 12 words on any auth or group step. Zero is the goal.** The
  label, the field and the button carry the meaning.
- **A row is either a setting you can change or it does not appear.** A
  read-only fact belongs on the screen it describes, not in Settings.
- **Settings scopes are explicit, in this order: this group → your account →
  this phone.** Tools are not settings.
- **Everything destructive has an exit and a confirm.** A destructive action
  that does not exist yet is not described in Settings either.
- **One noun per object:** *group* (never club/book on screen), *money rules*
  (the group's defaults), *tonight's rules* (the night's), *your name*.

Patterns borrowed (general practice, not a specific product's look): the
workspace switcher on the title (chat and project apps), **Leave** only when
your balance is settled and **Delete** only by the admin (bill-splitting apps),
iOS Settings' account-first ordering, and sign-in by email link with
**auto-continue** when the link is opened (no manual return).

### 3.2 Getting in: Home first, who you are at its foot

Owner, 2 December: *no choice on the first screen.* So there is no Welcome.

- **First open is Home** (the fresh H1 state: *Start the first session*, the
  `waiting` tiles), with a quiet *Got an invite code?* under the tiles. The demo
  stops being automatic on a device (`docs/first-run.md` C).
- **There is no Settings screen** (owner, 2 December). Group settings live in
  the group; everything else is about you or this phone. So the footer's first
  control — where the Settings pill is today — is *you*, in one of three
  states, next to the invite. The theme button moves into You › This phone:
  - **Sign in**, when nobody is on this phone. It opens *You* in its signed-out
    state: the email field and *Email me a link* at the top, This phone below
    (so backup and appearance are reachable without an account). The sign-in
    sheet stays for prompts in context, such as inviting. The same link signs in or creates the account;
    a promo code sits behind *Have a promo code?*. The sheet moves on by itself
    when the link is opened, and *Your name* is its last step.
  - **Your initial**, once signed in. It opens *You* (§ 3.4).
  - **Your initial with an amber dot**, for an invited player whose seat is
    claimed but who has no email (below).
- **Sign-in is also offered where it is needed**: inviting someone, a second
  phone. Never as a wall.
- **After the link: pull the groups automatically.** *Fetch my nights* stops
  being something a user has to know about.
- **Sign out confirms in one line** and the foot goes back to *Sign in*.

**The invited player — name known, no email.** Opening an invite already signs
the phone in anonymously (`claim.tsx` → `signInAnonymously`): that is a real
account on the server with no email, so the player is fully in.

1. *Claim your place* shows the name the host typed, large, with *Change* beside
   it. One tap and they are in. No email, no form.
2. Home shows their initial with an amber dot. Everything works; the dot means
   only *this lives on this phone alone*.
3. Tapping it opens *You*, led by one card — *Keep your place on any phone* —
   with one email field. Sending it attaches the email to the **same** account
   (`plan.ts` `openAccount` → `updateUser({email})`, already built), so nothing
   moves and no second account is made. When the link is opened the dot goes;
   the name step is skipped.
4. *Change name* renames their seat in that group; the host's name stays one tap
   away (*Use Petr again*, the counterpart of the admin's *Use X again*).
5. Beyond the dot, one nudge: after their first settled night. Never a wall.

Drawn on the canvas, sections 1 and 2.

### 3.3 Groups as a place

- **Home's title is the switcher.** Group name with a small chevron; tap it to
  open *Your groups* (a sheet, since you pick and leave). This replaces the
  Settings row the board already cut. With one group, the sheet still opens; it
  is where *New group* and *Join with a code* live.
- **The current group persists** across restarts (one key in storage). Claiming
  a code and creating a group both select the new group.
- **Your groups sheet:** a card per group (name, your standing, live state),
  then two actions: **New group** · **Join with a code**.
- **Leave and delete become real, at the foot of *The group* (§ 3.4):**
  - **Leave group** (member): allowed when your balance in that group is
    settled. Otherwise one line says what is outstanding. Your seat becomes a
    name again, which is the same rule as deleting an account.
  - **Delete group** (admin): a confirm with the group name typed or held. The
    rule follows `delete_my_account()`: deleted if nobody else ever had a seat,
    otherwise closed and kept read-only for the others.
  - After either, you land on the next group, or on a fresh Home if none is left.
- **Remove a player gets its confirm** (drawn on the full board as
  `member-remove`, not built).

### 3.4 Group settings live in the group; Settings is only you

Owner, 1 December: *"we don't need the group settings in Settings — they belong
inside the group."* Today they are **not** inside the group: Home's *The group*
tile opens `/players` only, and the group's name, currency, buy-in, money-rule
defaults and *Hand over admin* are reachable from Settings alone
(`settings.tsx:297-331, 571`). So the change is a move, not a deletion.

```
The group                                    (push, from Home's "The group" tile)
  <group name> · Hosted by <admin> · you are admin
  WHO PLAYS
    Players               7 · 1 invited  → /players
    Invite a player                      → /invite
  HOW IT PLAYS            (admin edits; members read)
    Name                  The Thursday game
    Currency              USD
    Standard buy-in       $500
    Money rules           bill · piggy bank   → /club-rules
  Hand over admin · Delete group (admin)  |  Leave group (member)

Settings                                     (push, from Home; the same in every group)
  Signed in as andro@mail.com
  YOU
    Your name             Andro
    Plan                  Regular        → /plan
  THIS PHONE
    Backup                copy or restore
  Sign out
  Delete account          (red)
  build fed20c1  (tap 5× for Diagnostics)
  (signed out: one line, "Sign in" on the bar, and Backup)
```

What leaves Settings, and where it goes:

| Row today | Goes to |
| --- | --- |
| Group name, Currency, Standard buy-in, Money rules, Players, Invited, Hand over admin | **The group** (Home tile), where they become editable |
| Your groups, I have an invite code | Home title → *Your groups* |
| Rules & rulings, Poker calculator | Home → *Poker tools* (already there) |
| You (seat name) | Your own row on *Players* |
| Where it lives, Sync now, Connection, Fetch my nights | Automatic; problems as a banner on Home; **Diagnostics** behind the build line |
| Share this night, Stop sharing | Tonight's *Table admin* drawer |
| Signed in as | The line under the title |
| Tonight's book · Being recorded | Already on Tonight's role line |
| Choose what happens to them | A one-time card on Home when it applies |
| The exits note (33 words) | Deleted. Leave and delete exist on *The group* |

Result: **Settings goes from 25 rows and ~140 words to 4 rows plus Delete
account.** The group's page has 9 for an admin. Neither has a sentence of
explanation.

Drawn on the canvas *Getting in, groups & Settings — redesign* (B7 The group,
C1 Settings). The full board's 26 November Settings, which kept *The group* and
*The money* in Settings, is superseded on this point if the owner agrees.

**Settings becomes *You*, led by the plan** (owner, 1 December: make it more
appealing and show the upgrade options). The page carries your name as its
title and email under it, then the plan card, which changes with the tier:
Free shows what you have and Regular and Full as two tiles, **nothing
pre-selected** (rule 17), the bar naming the price once one is picked; Regular
shows the host-night state and, once it is used, Full as the ink offer with
*Upgrade to Full* on the bar; Full is a member card with nothing to sell. Backup
and Sign out sit under it. Drawn as C1–C3 on the canvas; every new string is
draft.

**No Settings: You holds the person and the phone** (owner, 2 December). *You*
is plan, name, then This phone (Light / Dark / Like the phone, Copy a backup,
Restore from a backup), About, and Sign out with Delete account at the foot.
Group settings are on *The group*. Nothing is left for a Settings screen.

### 3.5 Copy pass (examples, all draft, flagged per `CLAUDE.md`)

| Screen | Now | Proposed |
| --- | --- | --- |
| Sign in hint | We'll email you a link. No password. (7) | *(none; the button reads "Email me a link")* |
| Create account | There's no account for {email} yet. + promo label + 12-word note (30) | *(state removed; "Have a code?" link)* |
| Check your email | We sent a link to {email}. Open it on this phone. (11) | Link sent to {email}. (4) |
| New group · step 2 | 47-word paragraph | *(none; "Change any time in Settings." 5)* |
| Claim your place | 3 benefit lines + "Not {player}?…" (~25) | {host} added you as {player}. + one "Not you?" link |
| Invite reset · claimed | 3 paragraphs (~60) | {name} will need the new code. Their nights stay. (9) |
| Delete account · member | ~90 | The list of groups and seats, each with its outcome; one line above the button |

Every replacement string is a draft until the owner signs it off. None ships as
final without that.

---

## Part 4 · Order of work

Each phase lists the files it owns. **Phases in the same row can run in
parallel; nothing shared (`Sheet.tsx`, `tokens.ts`, `_layout.tsx`) is touched
by two at once.** Every phase writes its bugs to `docs/bugs.md` first and names
the check that goes red.

| Phase | What | Owns | Needs |
| --- | --- | --- | --- |
| **0 · Bugs, no design** | Persist the current group. Claim selects the joined group. Invite names from the group roster, not tonight. Pull groups after sign-in. Confirm on *Remove from the group*. Ask the name again if `myName()` failed. | `clubStore.ts`, `claim.tsx`, `invite.tsx`, `auth-callback.tsx`, `member.tsx` | nothing; can start now |
| **1 · Board** | Draw Home's foot (Sign in, initial, initial with a dot), the invited claim, the Home switcher, the *Your groups* sheet, *The group* page, Settings as above, and the trimmed sign-in. Add them to the full board, the same way as the 26 November cut. | `design/explorations/full-board/screens/20-getting-in.mjs`, `80-settings-and-rules.mjs`, `10-home-tonight.mjs` | owner decisions D1–D2 |
| **2a · Settings split** | Group rows move to a new *The group* page (Home tile) with edit sheets for name, currency, buy-in (stores already exist); Settings keeps you and this phone; hidden Diagnostics. | `settings.tsx`, new `group.tsx`, `diagnostics.tsx`, the tile in `index.tsx` | board 1 |
| **2b · Switcher** | Home title switcher; `/groups` becomes a sheet; Join with a code on it. | `index.tsx`, `groups.tsx` | board 1 |
| **3 · Front door** | Fresh Home as the first screen; demo off on devices; the foot of Home (Sign in → initial → dot); sign-in sheet trimmed; name folded in; claim keeps the host's name, editable; email added to the anonymous account; sign-out confirm. Runs alone: it touches `_layout.tsx`. | `_layout.tsx`, `sign-in.tsx`, `your-name.tsx`, `nightStore.ts` seed path | 2b merged |
| **4 · Leave and delete** | Server first: `leave_group()`, `delete_group()` RPCs reusing the rules of `0024`; then the Group exits page. | `supabase/migrations/00NN_*.sql`, new `group.tsx` | D2, `db:verify` |
| **5 · Vocabulary sweep** | club/book/table to *group* on screen; two *Money rules* split; *house rules* reference removed. App-wide, so **runs alone**. | many | after 2–4 |

Checks per phase: `npm run check` always; `check:ui` for anything in
`apps/mobile` (the route list in `ui-audit.mjs` will need the new routes);
`db:verify` for phase 4. `docs/screens.md` gets a row per new route.

---

## Part 5 · Decisions for the owner

- **D1 · The demo on a phone.** Off by default with *See an example night* on
  Home (recommended), or kept, or deleted entirely.
- **D2 · Leaving with money outstanding.** Blocked until settled (recommended,
  and what bill-splitting apps do), or allowed with the balance staying on the
  night. And deleting a group others played in: **close and keep read-only**
  (recommended, matches account deletion), or delete for everyone.
- **D3 · When sign-in is asked.** Decided 2 December: never on first open; a
  *Sign in* link at the foot of Home, which becomes the user's initial (§ 3.2).
- **D4 · Settings.** Decided 1 December: group settings move into the group;
  Settings keeps you and this phone (§ 3.4).
- **D5 · The copy.** Every string in § 3.5 is a draft.

Answers to D1–D2 unblock phase 1. Phase 0 can start without any of them.
