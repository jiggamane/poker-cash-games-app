/**
 * Group navigation: everything that belongs to a group, behind one door on
 * Home. Players and their management, roles and access, the game's rules and
 * settings, and what the app has been missing between nights.
 *
 *   node design/explorations/group-navigation/build.mjs
 *   node design/explorations/group-navigation/build.mjs --canvas <dir>   # also one .dc.html artboard per phone
 *
 * Writes `index.html` beside this file. Nothing here is the app. It builds on
 * `../group-menu/` (15 December: the group opens a list of sections) and on
 * the owner's decisions recorded in `../entry-groups-roles/README.md`
 * (4 and 6 December: one admin, two rights, archive not delete).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CSS, FONTS, push, sheet, bar, label, card, row, note, toggle, ico, seg, quiet, field, chips, pill } from '../full-board/kit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');

/* ── the sample group ─────────────────────────────────────────────────────
 * One roster, read by every phone. `app` is whether somebody has claimed the
 * name; `nights` is out of NIGHTS. The counts on the front page are counted
 * from here.
 */
const GROUP = 'The Thursday game', ME = 'Andro', NIGHTS = 6;
const ROSTER = [
  { name: 'Andro', app: true, nights: 6, last: '20 Nov', admin: true },
  { name: 'Lena', app: true, nights: 6, last: '20 Nov', host: true },
  { name: 'Dana', app: true, nights: 6, last: '20 Nov' },
  { name: 'Tomáš', app: true, nights: 6, last: '20 Nov', ownOnly: true },
  { name: 'Radka', app: true, nights: 5, last: '20 Nov' },
  { name: 'Ivo', app: false, invited: true, nights: 4, last: '20 Nov' },
  { name: 'Petr', app: false, nights: 4, last: '20 Nov' },
  { name: 'Nika', app: false, nights: 4, last: '13 Nov' },
];
const RESTING = [{ name: 'Marek', nights: 0, last: '13 Mar' }];
const inApp = ROSTER.filter((p) => p.app).length, notInApp = ROSTER.length - inApp;
const hosts = ROSTER.filter((p) => p.host).length;
const shown = (name) => (name === ME ? `You, ${name}` : name);
const nightsWord = (n) => `${n} night${n === 1 ? '' : 's'}`;

/* ── this board's own parts, in the kit's variables ──────────────────── */
const OWN = `
.fb .row .v{white-space:nowrap}
.fb .gn-new{font:700 9.5px/1 var(--body);letter-spacing:.08em;text-transform:uppercase;padding:3px 5px;border-radius:5px;background:var(--raised);color:var(--muted);margin-left:7px;vertical-align:2px}
.fb .gn-b{font:700 10px/1 var(--body);letter-spacing:.08em;text-transform:uppercase;padding:5px 7px;border-radius:6px;background:var(--raised);color:var(--muted);white-space:nowrap;flex:none}
.fb .gn-b.ink{background:var(--pri);color:var(--onpri)}
.fb .gn-wait{background:var(--pri);color:var(--onpri);border-radius:16px;padding:12px 14px;display:flex;align-items:center;gap:12px}
.fb .gn-wait b{display:block;font:700 15.5px/1.2 var(--head)}
.fb .gn-wait small{display:block;font-size:12.5px;line-height:1.35;opacity:.75;margin-top:2px}
.fb .gn-wait .k{flex:none;font:700 13px/1 var(--body);padding:8px 12px;border-radius:999px;background:var(--onpri);color:var(--pri)}
.fb .gn-wait>span:first-child{flex:1;min-width:0}
.fb .gn-m{display:grid;grid-template-columns:1fr repeat(4,38px);align-items:center;font-size:13.5px;line-height:1.25}
.fb .gn-m>*{padding:7px 0;border-bottom:1px solid var(--line)}
.fb .gn-m .h{font:700 9.5px/1.15 var(--body);letter-spacing:.04em;text-transform:uppercase;color:var(--muted);text-align:center}
.fb .gn-m .c{text-align:center;font:700 14px/1 var(--head)}
.fb .gn-m .c.no{color:var(--dim);font-weight:400}
.fb .gn-m .c.set{font:600 10.5px/1 var(--body);color:var(--muted)}
.fb .gn-m .l{font-weight:600;padding-right:6px}
.fb .gn-act .row .n{font-weight:500;font-size:14.5px}
.fb .gn-act .row .v{font-size:12px}
`;

/* ── parts ────────────────────────────────────────────────────────────── */
const NEW = '<span class="gn-new">new</span>';
const badge = (text, ink = false) => `<span class="gn-b${ink ? ' ink' : ''}">${text}</span>`;
/** A door on the front page: an icon, a name, and where it stands in one line. */
const door = (icon, name, meta, isNew = false) => row({ lead: ico(icon, 20), name: `${name}${isNew ? NEW : ''}`, meta });
const set = (name, value, { isNew = false, meta = '' } = {}) => row({ name: `${name}${isNew ? NEW : ''}`, value, meta });
const waiting = (head, sub, act) => `<div class="gn-wait"><span><b>${head}</b><small>${sub}</small></span><span class="k">${act}</span></div>`;

const playCard = card([
  door('calendar', 'Next game', 'Thu 24 Dec · 20:00 · 4 in, 1 maybe', true),
  door('clock', 'Sessions', `${nightsWord(NIGHTS)} · last Fri 20 Nov`),
  door('bars', 'Leaderboards', 'Dana leads 2026'),
  door('piggy', 'Piggy bank', '$402 · Radka holds it'),
]);
const peopleCard = (admin = true) => card([
  door('people', 'Players', admin ? `${ROSTER.length} players · ${notInApp} not in the app yet` : `${ROSTER.length} players`),
  door('pass', 'Roles and access', admin ? `You run it · ${hosts} more can host` : 'Andro runs it · Lena can host', true),
  ...(admin ? [door('invite', 'Invite', 'A link for the group, or a QR')] : []),
]);
const gameCard = card([
  set('Standard buy-in', '$500'),
  set('Usual table', '5 seated', { isNew: true }),
  set('Money rules', 'bill · piggy bank 5%'),
  set('Table rules', '1 of 14 set'),
  set('Boosters we play', '3', { isNew: true }),
]);
const groupCard = card([
  door('pencil', 'Details', `${GROUP} · USD · Thursdays`),
  door('clipboard', 'Activity', 'Piggy bank changed 13 Nov', true),
  door('share', 'Export', 'A spreadsheet, a picture, the rules', true),
]);
const TOP = { title: 'The group', sub: `${GROUP} · you run it` };

/** A roster row: the name, when they last played, and what they are at the right. */
const person = (p) => row({
  name: shown(p.name),
  meta: `${p.nights} of ${NIGHTS} nights · last ${p.last}`,
  trail: p.admin ? badge('runs it', true) : p.host ? badge('can host') : p.invited ? badge('invited') : !p.app ? badge('name only') : '',
});

/** Who can do what: one line a capability, one column a kind of person. */
const MATRIX = [
  ['Play, and be settled', 1, 1, 1, 1],
  ['Read their own nights', 1, 1, 1, 0],
  ['Read every night', 1, 1, 'set', 0],
  ['Start a night here', 1, 1, 0, 0],
  ['Be passed a running night', 1, 1, 1, 0],
  ['Add a name at the table', 1, '?', 0, 0],
  ['Invite, rename, remove', 1, 0, 0, 0],
  ['Change the rules', 1, 0, 0, 0],
  ['Set access, archive', 1, 0, 0, 0],
];
const cellOf = (v) => (v === 1 ? '<span class="c">●</span>' : v === 0 ? '<span class="c no">–</span>' : `<span class="c set">${v === 'set' ? 'setting' : 'open'}</span>`);
const matrix = `<div class="gn-m"><span></span>${['You', 'Can host', 'In the app', 'Name only'].map((h) => `<span class="h">${h}</span>`).join('')}${MATRIX.map(([l, ...vs]) => `<span class="l">${l}</span>${vs.map(cellOf).join('')}`).join('')}</div>`;

const act = (what, who) => row({ name: what, value: who });

/* ── the phones ───────────────────────────────────────────────────────── */
const SCREENS = [
  /* the front page */
  { id: 'group', sec: 'front', name: '1 · The group', nav: 'push',
    note: 'Home’s tile The group opens this. Anything waiting for the admin is the first card and is gone when nothing waits. Then the doors under two labels: what the group plays, and who is in it. Every door says where it stands in one line.',
    html: push({ ...TOP, body: [waiting('Nikusha asked to join', 'Opened the group’s link today', 'Answer'), label('Play', { quiet: true }), playCard, label('People', { quiet: true }), peopleCard()] }) },
  { id: 'group-more', sec: 'front', name: '2 · Scrolled: the game, and this group', nav: 'push',
    note: 'The same screen further down. What a new night starts from is five rows, each opening the sheet or screen it opens today; none of it is behind a Settings row any more. Archive is the last thing on the page, apart.',
    html: push({ ...TOP, body: [label('New nights start with', { quiet: true }), gameCard, label('This group', { quiet: true }), groupCard, quiet('Archive this group', { red: true })] }) },
  { id: 'group-member', sec: 'front', name: '3 · A member reading', nav: 'push',
    note: 'The same page with fewer rows, not a greyed admin page. No Invite, no Activity, no Export; the game’s rows read as values. The plan notice is the card a member gets in place of the admin’s: a date and who can act, nothing about anyone’s payments.',
    html: push({ title: 'The group', sub: `${GROUP} · Andro runs it`, body: [
      waiting('No new games after 14 Jan', 'Lena can take the group over before then', 'How'),
      label('Play', { quiet: true }), playCard, label('People', { quiet: true }), peopleCard(false),
      label('New nights start with', { quiet: true }), card([set('Standard buy-in', '$500'), set('Money rules', 'bill · piggy bank 5%')]),
    ] }) },

  /* players */
  { id: 'players', sec: 'players', name: '4 · Players', nav: 'push',
    note: 'Today’s roster with three changes. Each row says when the person last played. What somebody is sits at the right as one word. And a player who has stopped coming is rested: kept, with every night, and no longer offered when a table is seated.',
    html: push({ title: 'Players', sub: `${ROSTER.length} players · ${inApp} in the app`, body: [
      card(ROSTER.map(person)),
      label('Resting', { quiet: true, right: 'not offered when seating' }),
      card(RESTING.map((p) => row({ name: p.name, meta: `last ${p.last}`, dim: true }))),
    ], bar: bar('Add a player', { icon: 'plus' }) }) },
  { id: 'player', sec: 'players', name: '5 · One player, for the admin', nav: 'sheet',
    note: 'Everything the admin can do to one person, on the sheet that exists. Access is new here and is the same control as on Roles and access. Same person as, and Rest, are the two things the roster could not do. Remove stays last and red, and asks first.',
    html: sheet({ behind: 'Players', tall: true, title: 'Petr', sub: 'Name only · 4 of 6 nights · last 20 Nov',
      body: [
        field('Name', 'Petr'),
        card([row({ name: 'Invite Petr', meta: 'Their nights go with them', lead: ico('invite', 20) })]),
        label('In this group', { quiet: true }),
        card([
          set('Access', 'As the group', { isNew: true, meta: 'Needs the app first' }),
          row({ name: 'Pays into the piggy bank', trail: toggle(true) }),
          set('Same person as…', '', { isNew: true, meta: 'Join two names that are one player' }),
          row({ name: `Rest${NEW}`, meta: 'Keep the nights, not the seat', trail: toggle(false) }),
        ]),
        quiet('Remove from the group', { red: true }),
      ], bar: bar('Save') }) },
  { id: 'merge', sec: 'players', name: '6 · Two names, one player', nav: 'sheet',
    note: 'A later step of the same sheet, with one close. On 15 December a duplicate had to be taken out of the live group by hand; this is that, in the app. The name with more nights is offered as the one to keep. If both names sat in the same night they cannot be one person, and the row says so in place of a tick.',
    html: sheet({ behind: 'Players', tall: true, stepBack: true, title: 'Tom is the same person as', sub: 'Tom · 1 night · Fri 6 Nov',
      body: [
        card([
          row({ name: 'Tomáš', meta: '6 nights · in the app', trail: pill('Keep', 'on') }),
          row({ name: 'Petr', meta: '4 nights · name only' }),
          row({ name: 'Nika', meta: 'Played Fri 6 Nov too', value: 'not the same', dim: true }),
        ]),
        label('After this', { quiet: true }),
        card([row({ name: 'Tomáš', value: '7 nights' }), row({ name: 'Tom', value: 'gone from the list' })]),
        note('No figure in any night changes. Fri 6 Nov reads Tomáš where it read Tom.'),
      ], bar: bar('Join Tom into Tomáš') }) },
  { id: 'request', sec: 'players', name: '7 · Somebody asked to join', nav: 'sheet',
    note: 'One link for every invite was chosen on 6 December, and a link that anyone can open needs an answer from the admin. The question is who this is: a name already on the list, which hands them that name’s nights, or somebody new. The closest name is offered first.',
    html: sheet({ behind: 'The group', tall: true, title: 'Nikusha asked to join', sub: 'Opened the group’s link today, 18:42',
      body: [
        label('Who is this', { quiet: true }),
        card([
          row({ name: 'Nika', meta: 'Name only · 4 nights', trail: pill('This one', 'on') }),
          row({ name: 'Petr', meta: 'Name only · 4 nights' }),
          row({ name: 'Somebody new', meta: 'Added to the list as Nikusha', lead: ico('plus', 20) }),
        ]),
        note('Nika’s 4 nights become theirs, and the list keeps the name Nika.'),
        quiet('Not somebody we know', { red: true }),
      ], bar: bar('Let them in as Nika') }) },

  /* roles and access */
  { id: 'roles', sec: 'roles', name: '8 · Roles and access', nav: 'push',
    note: 'One admin, and two things a member may be allowed: host a night without the admin, and read nights they did not play. Each is set once for the group, and a person can be an exception either way. Who can be passed a game is today’s second view on Players, moved here because it answers the same question.',
    html: push({ title: 'Roles and access', sub: GROUP, body: [
      label('Runs the group', { quiet: true }),
      card([row({ name: 'You, Andro', meta: 'Rules, players and access', trail: badge('runs it', true) }), row({ name: 'Hand over', meta: 'Makes someone else the one who runs it' })]),
      label('Members can', { quiet: true }),
      card([
        row({ name: 'Host a night without you', meta: 'On their own plan', trail: toggle(false) }),
        row({ name: 'Read nights they didn’t play', trail: toggle(true) }),
      ]),
      label('Set for one person', { quiet: true, right: '2' }),
      card([row({ name: 'Lena', value: 'can host' }), row({ name: 'Tomáš', value: 'own nights only' }), row({ name: 'Add a person', lead: ico('plus', 20) })]),
      card([set('Can be passed a game', '3 of 8'), set('Who can do what', '')]),
    ] }) },
  { id: 'roles-person', sec: 'roles', name: '9 · One person’s access', nav: 'sheet',
    note: 'Opened from the exceptions list, or from Access on the player’s sheet. Each right has three positions: follow the group, or yes or no for this person whatever the group says. The card under them reads the result back in plain words, including what no setting can change.',
    html: sheet({ behind: 'Roles and access', tall: true, title: 'Lena', sub: 'In the app · 6 of 6 nights',
      body: [
        label('Host without you', { quiet: true, right: 'group: no' }),
        seg(['As the group', 'Yes', 'No'], 1),
        label('Read other nights', { quiet: true, right: 'group: yes' }),
        seg(['As the group', 'Yes', 'No'], 0),
        label('So Lena can', { quiet: true }),
        card([row({ name: 'Start a night here', value: 'yes' }), row({ name: 'Read every night', value: 'yes' }), row({ name: 'Be passed a running night', value: 'yes' }), row({ name: 'Read their own nights', value: 'always' }), row({ name: 'Change rules or players', value: 'no, only you' })]),
      ], bar: bar('Save') }) },
  { id: 'who-can', sec: 'roles', name: '10 · Who can do what', nav: 'sheet',
    note: 'The whole model on one sheet, for the admin who wants to check before changing a switch and for the member who wants to know whom to ask. Four kinds of person, not four roles to assign: two of the columns are the result of the switches. One cell is open: whether a host can add a new name at the table.',
    html: sheet({ behind: 'Roles and access', tall: true, title: 'Who can do what', body: [card(matrix, { pad: true })] }) },

  /* the game */
  { id: 'buy-in', sec: 'game', name: '11 · Standard buy-in', nav: 'sheet',
    note: 'The group’s buy-in is a field. The part nobody could see until now is under it: a new night opens with what the last night ran, not with the group’s figure, so a one-off $1,000 night repeats itself. The switch says which the group wants.',
    html: sheet({ behind: 'The group', title: 'Standard buy-in',
      body: [
        field('A buy-in is', '$500'),
        chips(['$200', { text: '$500', on: true }, '$1,000']),
        card([row({ name: 'Last night ran', meta: 'Fri 20 Nov', amount: '$1,000' }), row({ name: 'The next night opens with', amount: '$1,000' }), row({ name: `Always open with the group’s${NEW}`, trail: toggle(false) })]),
      ], bar: bar('Save') }) },
  { id: 'usual', sec: 'game', name: '12 · Usual table', nav: 'sheet',
    note: 'New. The people who are nearly always there are already seated when a night is opened, each at the standard buy-in; the host takes out whoever did not come. Resting players are not offered. It replaces eight taps at the start of every night with one or two.',
    html: sheet({ behind: 'The group', title: 'Usual table', sub: 'Seated when a night opens',
      body: [
        chips(ROSTER.map((p) => ({ text: p.name, on: ['Andro', 'Lena', 'Dana', 'Tomáš', 'Radka'].includes(p.name) }))),
        card([row({ name: 'Seat whoever said they’re in', meta: 'From Next game', trail: toggle(true) })]),
      ], bar: bar('Save') }) },
  { id: 'money', sec: 'game', name: '13 · Money rules', nav: 'push',
    note: 'Today’s screen for the group’s defaults, reached in one push less. Two additions: the line saying when it last changed and by whom, which opens Activity, and the reminder that a running night keeps what it opened with, as one sentence at the foot.',
    html: push({ title: 'Money rules', sub: 'What a new night opens with', body: [
      label('Rules', { quiet: true }),
      card([row({ name: 'Bill', meta: 'By size of win · winners carry it', trail: toggle(true) }), row({ name: 'Piggy bank', meta: '5% of wins · Radka collects', trail: toggle(true) })]),
      quiet('Add a rule', { icon: 'plus' }),
      label('Rounding', { quiet: true }),
      card([row({ name: 'Round to', value: '$10' })]),
      card([row({ name: `Last changed${NEW}`, meta: 'Piggy bank 3% to 5%', value: '13 Nov · you' })]),
      note('A night that is running keeps the rules it opened with.'),
    ] }) },
  { id: 'boosters', sec: 'game', name: '14 · Boosters we play', nav: 'sheet',
    note: 'New. Game boosters is a library on Poker tools that describes every side game. This is the group’s pick from it, so a new player can read what this table actually plays. The app still runs none of them: each row opens the description, and the version the group chose is the line under the name.',
    html: sheet({ behind: 'The group', tall: true, title: 'Boosters we play', sub: 'Played in chips. The app explains them, it does not run them.',
      body: [
        card([
          row({ name: 'Bomb pot', meta: 'Once an orbit · $10 each', trail: toggle(true) }),
          row({ name: 'Straddle', meta: 'Under the gun only', trail: toggle(true) }),
          row({ name: 'Stand-up game', meta: 'Lose the stake', trail: toggle(true) }),
          row({ name: 'Double-board bomb pot', trail: toggle(false) }),
          row({ name: 'Table ante', trail: toggle(false) }),
          row({ name: 'Button game', trail: toggle(false) }),
        ]),
      ], bar: bar('Save') }) },

  /* what was missing */
  { id: 'next', sec: 'new', name: '15 · Next game', nav: 'sheet',
    note: 'New, and the largest gap against other apps: when the next night is and who is coming. A member answers on their own phone; the admin answers for anybody without the app. The bar hands the date to the phone’s share sheet, as Nudge does, because the group already has a chat. On the day, Home’s Start card can open the table with these people seated.',
    html: sheet({ behind: 'The group', tall: true, title: 'Next game', sub: 'Thu 24 Dec · 20:00 · at Dana’s',
      body: [
        label('In', { quiet: true, right: '4' }),
        card([row({ name: 'You, Andro' }), row({ name: 'Dana' }), row({ name: 'Lena' }), row({ name: 'Tomáš' })]),
        label('Maybe', { quiet: true, right: '1' }),
        card([row({ name: 'Radka' })]),
        label('No answer', { quiet: true, right: '3' }),
        card([row({ name: 'Ivo', value: 'invited' }), row({ name: 'Petr', value: 'answer for them' }), row({ name: 'Nika', value: 'answer for them' })]),
      ], bar: bar('Send to the group', { icon: 'share' }) }) },
  { id: 'activity', sec: 'new', name: '16 · Activity', nav: 'push',
    note: 'New. The night’s ledger has always kept every change; the group had no record at all. A rule changed, a player joined, renamed or merged, a night passed or settled: one line each, with who did it. It is what the admin points at when somebody asks why the piggy bank went up. Admin only.',
    html: `<div class="gn-act">${push({ title: 'Activity', sub: GROUP, body: [
      seg(['All', 'Rules', 'People', 'Nights'], 0),
      label('Today', { quiet: true }),
      card([act('Nikusha asked to join', '18:42')]),
      label('Fri 20 Nov', { quiet: true }),
      card([act('Night settled, 7 players', 'Lena'), act('Lena took the night at 23:10', 'you passed it'), act('2 late changes added', 'Lena'), act('Buy-in $1,000 for this night', 'you')]),
      label('Fri 13 Nov', { quiet: true }),
      card([act('Piggy bank 3% to 5%', 'you'), act('Tom joined into Tomáš', 'you'), act('Ivo invited', 'you')]),
    ] })}</div>` },
  { id: 'export', sec: 'new', name: '17 · Export', nav: 'sheet',
    note: 'New. Five of the apps compared export a spreadsheet, and the group’s own rules already exist as a printable on Rules. Three things leave the app, each through the phone’s share sheet. A member can take their own nights; the whole book is the admin’s.',
    html: sheet({ behind: 'The group', title: 'Export',
      body: [
        seg(['2026', 'All time'], 0),
        card([
          row({ name: 'Every night, as a spreadsheet', meta: 'One line a player a night', lead: ico('receipt', 20) }),
          row({ name: 'The year in one picture', meta: 'The table and the records, for the chat', lead: ico('bars', 20) }),
          row({ name: 'Our rules, to print', meta: 'Money rules, table rules, boosters', lead: ico('rules', 20) }),
        ]),
      ] }) },
  { id: 'details', sec: 'new', name: '18 · Details, and archiving', nav: 'sheet',
    note: 'The group’s name and currency move here from Settings and become fields; today both are read-only. Usual night feeds Next game. Archive, chosen on 4 December over delete: every night stays readable, nothing more can be added, and each player removes the group from their own list when they want to.',
    html: sheet({ behind: 'The group', tall: true, title: 'Details',
      body: [
        field('Group name', GROUP),
        card([set('Currency', 'USD · US Dollar'), set('Usual night', 'Thursdays · 20:00', { isNew: true }), set('Usual place', 'Takes turns', { isNew: true })]),
        label('Archive this group', { quiet: true }),
        card([row({ name: 'Every night stays readable' }), row({ name: 'No new nights and no changes' }), row({ name: 'Each player removes it for themselves' })]),
        quiet('Hold to archive', { red: true }),
      ], bar: bar('Save') }) },
];

/** Every money figure in the figure face, as the full board sets them (its build.mjs, `moneyFont`). */
const MONEY = /[+\-−]?\$\d[\d,]*(?:\.\d+)?k?|[+\-−]\d{1,3}(?:,\d{3})+|[+\-−]\d{2,}(?![\d:])|\b\d{1,3}(?:,\d{3})+\b/g;
function moneyFont(html) {
  let skip = 0;
  return html.split(/(<[^>]+>)/).map((part) => {
    if (part.startsWith('<')) {
      const t = part.match(/^<\/?\s*([a-zA-Z]+)/)?.[1]?.toLowerCase();
      if (t === 'style' || t === 'script' || t === 'svg') skip += part.startsWith('</') ? -1 : part.endsWith('/>') ? 0 : 1;
      return part;
    }
    return skip > 0 ? part : part.replace(MONEY, (m) => `<span class="m">${m}</span>`);
  }).join('');
}
for (const s of SCREENS) s.html = moneyFont(s.html);

/* ── the map ──────────────────────────────────────────────────────────────
 * Where everything lives. `from` is where the thing is today: 'here' when it
 * is already reached from the group, a screen's name when it moves, 'board'
 * when an earlier exploration drew it, 'new' when nothing has it.
 */
const MAP = [
  ['Play', [
    ['Next game', 'sheet', 'new'],
    ['Sessions', 'push', 'Home tile, filtered'],
    ['Leaderboards', 'push', 'board, 15 Dec'],
    ['Piggy bank', 'push', 'board, 14 Dec'],
  ]],
  ['People', [
    ['Players', 'push', 'here'],
    ['· one player', 'sheet', 'here'],
    ['· access, same person as, rest', 'sheet', 'new'],
    ['· asked to join', 'sheet', 'new'],
    ['Roles and access', 'push', 'new'],
    ['· can be passed a game', 'list', 'Players, second view'],
    ['· hand over', 'sheet', 'Settings'],
    ['Invite', 'sheet', 'Home bar, Players'],
  ]],
  ['New nights start with', [
    ['Standard buy-in', 'sheet', 'Settings, read-only'],
    ['Usual table', 'sheet', 'new'],
    ['Money rules', 'push', 'Settings'],
    ['Table rules', 'sheet', 'Poker tools, Rules'],
    ['Boosters we play', 'sheet', 'new'],
  ]],
  ['This group', [
    ['Details: name, currency', 'sheet', 'Settings, read-only'],
    ['· usual night and place', 'sheet', 'new'],
    ['Activity', 'push', 'new'],
    ['Export', 'sheet', 'new'],
    ['Archive, or leave', 'sheet', 'new'],
  ]],
];
const kind = (from) => (from === 'new' ? 'new' : from === 'here' ? 'here' : from.startsWith('board') ? 'board' : 'moved');
const mapHtml = `<div class="pg-map"><div class="pg-map-root"><b>Home</b><span>The group</span></div><div class="pg-map-cols">${MAP.map(([head, rows]) => `<div><h3>${esc(head)}</h3>${rows.map(([n, nav, from]) => `<div class="pg-map-r${n.startsWith('·') ? ' sub' : ''}"><span>${esc(n.replace(/^· /, ''))}<i>${nav}</i></span><em class="${kind(from)}">${esc(from === 'here' ? 'as today' : from)}</em></div>`).join('')}</div>`).join('')}</div>
<div class="pg-map-key"><em class="here">as today</em><em class="moved">moves in from the place named</em><em class="board">drawn on an earlier board</em><em class="new">new</em></div></div>`;
const MAP_CSS = `
.pg-map{background:var(--panel);border-radius:16px;padding:18px 20px 16px}
.pg-map-root{display:flex;align-items:center;gap:10px;font:600 14px var(--body);margin-bottom:14px}
.pg-map-root b{padding:7px 12px;border-radius:999px;box-shadow:inset 0 0 0 1.5px var(--line)}
.pg-map-root span{padding:7px 12px;border-radius:999px;background:var(--fg);color:var(--bg)}
.pg-map-root b::after{content:"→";margin-left:22px;color:var(--muted);position:absolute}
.pg-map-root span{margin-left:26px}
.pg-map-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:22px}
.pg-map h3{font:700 11px/1 var(--body);letter-spacing:.1em;text-transform:uppercase;color:var(--muted);margin:0 0 6px}
.pg-map-r{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:7px 0;border-top:1px solid var(--line);font:600 14px/1.3 var(--body)}
.pg-map-r.sub{padding-left:14px;font-weight:400}
.pg-map-r i{font:500 11px var(--body);color:var(--muted);margin-left:7px;font-style:normal}
.pg-map em{font:600 11.5px/1.2 var(--body);font-style:normal;text-align:right;color:var(--muted);flex:none;max-width:48%}
.pg-map em.new{color:#1F7A4D}.pg-map em.moved{color:#B4571A}.pg-map em.board{color:#2B6CDF}
.pg-map-key{display:flex;flex-wrap:wrap;gap:6px 18px;margin-top:14px;padding-top:12px;border-top:1px solid var(--line)}
.pg-map-key em{max-width:none}
`;

/* ── the page ─────────────────────────────────────────────────────────── */
const SECTIONS = [
  ['front', 'The front page', 'One door on Home, one page behind it. Doors first, the game’s settings as rows on the same page, the exits last.'],
  ['players', 'Players', 'The roster and everything the admin does to one person, including the three things it could not do: answer a request, join two names, rest a player.'],
  ['roles', 'Roles and access', 'One admin and two switches, with exceptions for named people. Decided on 4 December; never drawn until now.'],
  ['game', 'The game’s rules and settings', 'What a new night starts with. Four of the five rows exist today and are scattered over Settings and Poker tools.'],
  ['new', 'What was missing', 'Four things a group needs between nights that no screen has.'],
];
const DECIDED = [
  ['Everything about a group is behind The group', 'Fifteen things, four labels, one page. Settings keeps the account and this phone, as the 1 December plan says.'],
  ['No hub screens', 'The navigation spec allows two pushes below Home. The group is the first, so every door opens its screen directly. A People or Settings hub in between would put Players three deep.'],
  ['Players is the roster; Roles and access is the rules about people', 'Who is in the group, and what they may do, are two doors. The player’s sheet is where they meet: Access on it is the same control.'],
  ['Roles are the result of two switches', 'As decided on 4 December (M3). Nobody is assigned a role. Can host and Own nights only are what the switches and the exceptions produce.'],
  ['A member’s page is shorter, not greyed', 'Same doors where they can read, values where they cannot edit, no row that refuses.'],
  ['What waits for the admin is the first card', 'A request to join, a plan notice. One card, gone when nothing waits. No badge counts anywhere else.'],
  ['Removing is the last resort', 'Rest keeps a player who stopped coming without offering the seat. Same person as fixes a duplicate without losing a night.'],
];
const IDEAS = [
  ['Drawn here, new', 'Next game with answers · Usual table · Boosters we play · Activity · Export · Same person as · Rest · Asked to join · the last-game line on Standard buy-in.'],
  ['Moves in from elsewhere', 'From Settings: group name, currency, standard buy-in, money rules, hand over. From Poker tools: the group’s table rules. From Players: who can be passed a game. From Home: this group’s sessions, and Invite.'],
  ['Worth doing next, not drawn', 'Seasons: close the year so Leaderboards and the piggy bank have a start and an end. A guest for one night who never joins the roster. Who brought the food: a rota read off who fronted each bill.'],
  ['Later, because of a decision already taken', 'How each player likes to be paid, on their sheet: payments are hidden for now (4 December). A second admin: the group has one by decision. Notifications: need a store build.'],
];
const OPEN = [
  ['Is the page too long', 'Fifteen rows in two screens. The alternative is cutting Next game and Export from the front page, or folding Details into the title.'],
  ['Does Sessions belong here as well as on Home', 'Carried over from 15 December. Drawn here as this group’s nights.'],
  ['Can a host add a new name at the table', 'The one open cell on Who can do what. A host who cannot is stuck when a friend turns up; a host who can is editing the roster.'],
  ['Who sees Activity', 'Drawn as the admin only. A member could see the lines about rules.'],
  ['Next game is a feature, not a move', 'It needs a date on the group and an answer per member on the server. Everything else new on this board is smaller.'],
  ['Join two names is one way', 'Drawn with no undo. The ledger is append-only, so the join could be a row that is reversed by another.'],
  ['The plan notice', 'Thirty days and who may take over were decided on 4 December; the two lines on the card are new words.'],
  ['Every string is a draft', 'The words marked new, the badges (runs it, can host, name only, invited), Resting, Same person as, As the group, the status line under every door, and every note sentence. Group name, Currency, Standard buy-in, Money rules, Table rules, Players, Sessions, Hand over and Add a player are the app’s.'],
  ['The figures are a sample', 'Eight players, one resting, six nights. $402 and Radka are the piggy bank board’s.'],
];
const list = (items) => `<div class="pg-rules">${items.map(([b, t]) => `<div><b>${esc(b)}</b>${esc(t)}</div>`).join('')}</div>`;
const cell = (s) => `<figure class="cell" id="s-${s.id}"><div class="pg-ph">${s.html}</div>
  <figcaption><b>${esc(s.name)}</b><span class="pg-nt">${esc(s.note)}</span></figcaption></figure>`;

const PAGE_CSS = `
:root{--bg:#F4F5F7;--panel:#FFFFFF;--fg:#141A2A;--muted:#596171;--line:#DDE1E7;
  --head:'Libre Franklin',system-ui,sans-serif;--body:'Inter',system-ui,sans-serif}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--bg:#10131A;--panel:#191D27;--fg:#ECEEF2;--muted:#A0A7B4;--line:#2A303C;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#10131A;--panel:#191D27;--fg:#ECEEF2;--muted:#A0A7B4;--line:#2A303C;color-scheme:dark}
body{background:var(--bg);color:var(--fg);font:400 15px/1.55 var(--body);margin:0}
.pg-wrap{max-width:1500px;margin:0 auto;padding-block:36px 64px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
.pg-eyebrow{font:600 12px/1 var(--body);letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.pg-wrap>header>h1{font:800 clamp(30px,4vw,42px)/1.05 var(--head);letter-spacing:-.025em;margin:10px 0 12px;text-wrap:balance}
.pg-wrap>section>h2{font:800 24px/1.15 var(--head);letter-spacing:-.02em;margin:0;text-wrap:balance}
.pg-wrap>header>p,.pg-wrap>section>p{margin:0;max-width:74ch;color:var(--muted)}
.pg-wrap>section{margin-top:48px;display:flex;flex-direction:column;gap:14px}
.pg-strip{position:sticky;top:env(safe-area-inset-top,0px);z-index:20;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;background:var(--fg);color:var(--bg);border-radius:14px;padding:10px 14px;margin-top:18px}
.pg-strip b{font:800 14px var(--body)}
.pg-strip a{color:inherit;font-weight:600;font-size:13.5px;opacity:.8}
.pg-mode{display:inline-flex;background:rgba(127,127,127,.28);border-radius:999px;padding:3px;margin-left:auto}
.pg-mode button{font:700 12.5px var(--body);color:inherit;background:none;border:0;border-radius:999px;padding:6px 12px;cursor:pointer}
.pg-mode button[aria-pressed="true"]{background:var(--bg);color:var(--fg)}
.pg-mode button:focus-visible{outline:2px solid #2B6CDF;outline-offset:2px}
.pg-grid{display:flex;flex-wrap:wrap;gap:22px}
.cell{margin:0;width:330px;max-width:100%;display:flex;flex-direction:column;gap:10px}
.cell figcaption{display:flex;flex-direction:column;gap:6px;font-size:13px;color:var(--muted)}
.cell figcaption b{color:var(--fg);font-size:14.5px}
.pg-rules{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px}
.pg-rules div{background:var(--panel);border-radius:12px;padding:12px 14px;font-size:13.5px;color:var(--muted)}.pg-rules b{display:block;color:var(--fg);font-size:14px;margin-bottom:2px}
@media (max-width:380px){.pg-ph{transform:scale(.9);transform-origin:top left;margin-bottom:-76px}}
${MAP_CSS}`;

const page = `<title>Group navigation</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="${FONTS}">
<style>
/* Layout: brief, a sticky strip, the map, then one section per door group, each a wrapping row of phones with captions; decided, ideas and open at the foot. */
${PAGE_CSS}
${CSS}
${OWN}
</style>
<div class="pg-wrap">
<header>
  <div class="pg-eyebrow">Design exploration · 20 December 2026 · not a handoff</div>
  <h1>Group navigation</h1>
  <p>Everything that belongs to a group behind one door on Home: its players, who may do what, what a new night starts with, and four things the app has been missing between nights. <b>No app screen has changed.</b></p>
</header>
<nav class="pg-strip" aria-label="Board">
  <b>Group navigation</b><a href="#map">The map</a>${SECTIONS.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('')}<a href="#decided">Decided</a><a href="#ideas">Features</a><a href="#open">Open</a>
  <span class="pg-mode" role="group" aria-label="Phone theme"><button type="button" data-ph="light" aria-pressed="true">Light</button><button type="button" data-ph="dark" aria-pressed="false">Dark</button></span>
</nav>
<section id="map"><h2>The map</h2><p>Where each thing lives, how it opens, and where it is today. Nothing is more than two pushes below Home.</p>${mapHtml}</section>
${SECTIONS.map(([id, t, blurb]) => `<section id="${id}"><h2>${esc(t)}</h2><p>${esc(blurb)}</p>
  <div class="pg-grid phones">${SCREENS.filter((s) => s.sec === id).map(cell).join('')}</div></section>`).join('\n')}
<section id="decided"><h2>What this draft decides</h2>${list(DECIDED)}</section>
<section id="ideas"><h2>Features: moved in, new, and next</h2>${list(IDEAS)}</section>
<section id="open"><h2>Open questions</h2>${list(OPEN)}</section>
</div>
<script>
document.querySelectorAll('[data-ph]').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('[data-ph]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  document.querySelectorAll('.phones').forEach((p) => p.classList.toggle('dark', b.dataset.ph === 'dark'));
}));
</script>
`;
writeFileSync(join(here, 'index.html'), page);
console.log('wrote index.html', SCREENS.length, 'phones');

/* ── the canvas: one artboard a phone, one row a section, the map above ── */
const at = process.argv.indexOf('--canvas');
if (at > 0) {
  const root = join(process.argv[at + 1], 'project');
  mkdirSync(root, { recursive: true });
  const W = 330, H = 760, GAP = 80, ROW = H + 560, MAPW = 1240, MAPH = 520;
  if (/\{\{|\}\}/.test(SCREENS.map((s) => s.html).join('') + mapHtml)) throw new Error('an artboard holds a template hole');
  const safe = (c) => c.replace(/\}\}/g, '} }');
  const doc = (title, w, h, css, inner, themed) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="${FONTS.replace(/&/g, '&amp;')}">
<style>
body{margin:0}
${safe(css)}
</style>
</helmet>
<div class="${themed ? '{{theme}}' : ''}" style="width: ${w}px; height: ${h}px">${inner}</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"dark":{"editor":"boolean","default":false},"$preview":{"width":${w},"height":${h}}}'>
class Component extends DCLogic {
renderVals() {
return { theme: this.props.dark ? 'dark' : '' };
}
}
</script>
</body>
</html>
`;
  const boards = {}, order = [], notes = {};
  const TOPY = -(MAPH + 300);
  writeFileSync(join(root, 'Main.dc.html'), doc('The map', MAPW, MAPH, `:root{--panel:#FFFFFF;--fg:#141A2A;--bg:#F4F5F7;--muted:#596171;--line:#DDE1E7;--body:'Inter',system-ui,sans-serif}body{font-family:var(--body);color:var(--fg)}.pg-map{height:100%;box-sizing:border-box;border-radius:0}.pg-map-cols{grid-template-columns:repeat(4,1fr)}${MAP_CSS.replace('.pg-map-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:22px}', '.pg-map-cols{display:grid;gap:22px}')}`, mapHtml, false));
  boards['Main.dc.html'] = { x: 0, y: TOPY, w: MAPW, h: MAPH, title: 'The map', radius: 16 };
  order.push('Main.dc.html');
  notes['h-map'] = { x: 0, y: TOPY - 150, w: 900, text: 'The map: where each thing lives, and where it is today', size: 'xl', bold: true, fill: 'gray' };
  SECTIONS.forEach(([sec, title], r) => {
    const y = r * ROW;
    notes[`h-${sec}`] = { x: 0, y: y - 150, w: 900, text: title, size: 'xl', bold: true, fill: 'gray' };
    SCREENS.filter((s) => s.sec === sec).forEach((s, c) => {
      const x = c * (W + GAP), name = `${s.id}.dc.html`;
      writeFileSync(join(root, name), doc(s.name, W, H, CSS + OWN, s.html, true));
      boards[name] = { x, y, w: W, h: H, title: s.name, radius: 46 };
      order.push(name);
      notes[`n-${s.id}`] = { x, y: y + H + 40, w: W, text: s.note, size: 's' };
    });
  });
  const side = 4 * (W + GAP) + 80;
  notes.title = { x: 0, y: TOPY - 420, text: 'Group navigation', kind: 'title1', maxW: side + 620 };
  const sticky = (id, y, head, items, fill) => { notes[id] = { x: side, y, w: 620, text: `${head}\n\n${items.map(([b, t]) => `${b}. ${t}`).join('\n\n')}`, size: 's', fill }; };
  sticky('decided', 0, 'What this draft decides', DECIDED, 'green');
  sticky('ideas', ROW, 'Features: moved in, new, and next', IDEAS, 'blue');
  sticky('open', 2 * ROW, 'Open questions', OPEN, 'orange');
  writeFileSync(join(root, 'canvas.json'), JSON.stringify({ v: 3, createdOnFiles: { v: 1, at: new Date().toISOString() }, title: 'Group navigation', launch: { view: 'canvas' }, pages: [], boards, order, notes, designSystems: [] }, null, 1));
  console.log('wrote canvas', root, order.length, 'artboards');
}
