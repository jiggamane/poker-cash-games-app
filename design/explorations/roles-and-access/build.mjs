/**
 * Roles and access, taken further: the two rights a group's admin can give,
 * what each looks like on the phone of the person who has it and of the one
 * who does not, and handing the group on.
 *
 *   node design/explorations/roles-and-access/build.mjs
 *   node design/explorations/roles-and-access/build.mjs --canvas <dir>   # also one .dc.html artboard per phone
 *
 * Writes `index.html` beside this file. Nothing here is the app. It follows
 * `../group-navigation/` (20 December) and replaces that board's phones 8 to
 * 10; the model is the owner's of 4 December (`../entry-groups-roles/README.md`).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CSS, FONTS, push, sheet, bar, barHalves, label, card, row, note, toggle, ico, seg, quiet, pill } from '../full-board/kit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');

/* ── the sample group ─────────────────────────────────────────────────────
 * The roster of the group navigation board. `plan` is whether the person
 * could open a night today on their own plan: 'yes', 'used' (a host night
 * spent until the date) or 'none'. No phone prints a plan's name.
 */
const GROUP = 'The Thursday game';
const ROSTER = [
  { name: 'Andro', app: true, admin: true, plan: 'yes' },
  { name: 'Lena', app: true, plan: 'yes', host: true },
  { name: 'Dana', app: true, plan: 'used' },
  { name: 'Tomáš', app: true, plan: 'none' },
  { name: 'Radka', app: true, plan: 'none' },
  { name: 'Ivo', app: false, invited: true },
  { name: 'Petr', app: false },
  { name: 'Nika', app: false },
];
const members = ROSTER.filter((p) => !p.admin);
const inApp = members.filter((p) => p.app);
const hosts = members.filter((p) => p.host);
const canTake = ROSTER.filter((p) => p.app && p.plan === 'yes').length;

/* ── this board's own parts, in the kit's variables ──────────────────── */
const OWN = `
.fb .row .v{white-space:nowrap}
.fb .ra-b{font:700 10px/1 var(--body);letter-spacing:.08em;text-transform:uppercase;padding:5px 7px;border-radius:6px;background:var(--raised);color:var(--muted);white-space:nowrap;flex:none}
.fb .ra-b.ink{background:var(--pri);color:var(--onpri)}
.fb .ra-t{width:24px;height:24px;border-radius:50%;flex:none;display:grid;place-items:center;box-shadow:inset 0 0 0 1.5px var(--outline);color:transparent}
.fb .ra-t.on{background:var(--pri);color:var(--onpri);box-shadow:none}
.fb .ra-t.lock{background:var(--raised);color:var(--muted);box-shadow:none}
.fb .ra-wait{background:var(--pri);color:var(--onpri);border-radius:16px;padding:12px 14px;display:flex;align-items:center;gap:12px}
.fb .ra-wait>span:first-child{flex:1;min-width:0}
.fb .ra-wait b{display:block;font:700 15.5px/1.2 var(--head)}
.fb .ra-wait small{display:block;font-size:12.5px;line-height:1.35;opacity:.75;margin-top:2px}
.fb .ra-wait .k{flex:none;font:700 13px/1 var(--body);padding:8px 12px;border-radius:999px;background:var(--onpri);color:var(--pri)}
.fb .ra-m{display:grid;grid-template-columns:1fr repeat(4,38px);align-items:center;font-size:13.5px;line-height:1.25}
.fb .ra-m>*{padding:7px 0;border-bottom:1px solid var(--line)}
.fb .ra-m .h{font:700 9.5px/1.15 var(--body);letter-spacing:.04em;text-transform:uppercase;color:var(--muted);text-align:center}
.fb .ra-m .c{text-align:center;font:700 14px/1 var(--head)}
.fb .ra-m .c.no{color:var(--dim);font-weight:400}
.fb .ra-m .c.set{font:600 10.5px/1 var(--body);color:var(--muted)}
.fb .ra-m .l{font-weight:600;padding-right:6px}
`;

/* ── parts ────────────────────────────────────────────────────────────── */
const badge = (text, ink = false) => `<span class="ra-b${ink ? ' ink' : ''}">${text}</span>`;
const tick = (state) => `<span class="ra-t ${state}">${ico('check', 14)}</span>`;
const card2 = (head, sub, act) => `<div class="ra-wait"><span><b>${head}</b><small>${sub}</small></span>${act ? `<span class="k">${act}</span>` : ''}</div>`;
const set = (name, value, meta = '') => row({ name, value, meta });
const RUNS = [label('Runs the group', { quiet: true }), card([row({ name: 'You, Andro', meta: 'Rules, players and access', trail: badge('runs it', true) }), row({ name: 'Hand over', meta: 'Makes someone else the one who runs it' })])];
const FOOT = card([set('Can be passed a game', `${canTake} of ${ROSTER.length}`), set('Who can do what', '')]);
const rights = (host, read) => [label('Members can', { quiet: true }), card([set('Host a night without you', host), set('Read nights they didn’t play', read)])];

/** Why somebody can or cannot open a night today, in the words the pass sheet uses for the same checks. */
const planLine = (p) => (!p.app ? 'Needs the app first' : p.plan === 'yes' ? 'Can start one today' : p.plan === 'used' ? 'Host night used until 1 Jan' : 'Needs a plan to start one');
const pick = (p, on, { lock = '' } = {}) => row({ name: p.name, meta: lock || planLine(p), dim: !p.app, trail: p.app ? tick(lock ? 'lock' : on ? 'on' : '') : '' });

const MATRIX = [
  ['Play, and be settled', 1, 1, 1, 1],
  ['Read their own nights', 1, 1, 1, 0],
  ['Read every night', 1, 1, 'set', 0],
  ['Start a night here', 1, 1, 0, 0],
  ['Take a night that is running', 1, 0, 0, 0],
  ['Be passed a running night', 1, 1, 1, 0],
  ['Add a name at the table', 1, 1, 0, 0],
  ['Invite, rename, remove', 1, 0, 0, 0],
  ['Change the rules', 1, 0, 0, 0],
  ['Set access, archive', 1, 0, 0, 0],
];
const cellOf = (v) => (v === 1 ? '<span class="c">●</span>' : v === 0 ? '<span class="c no">–</span>' : '<span class="c set">setting</span>');
const matrix = `<div class="ra-m"><span></span>${['You', 'Can host', 'In the app', 'Name only'].map((h) => `<span class="h">${h}</span>`).join('')}${MATRIX.map(([l, ...vs]) => `<span class="l">${l}</span>${vs.map(cellOf).join('')}`).join('')}</div>`;

const night = (date, players, amount, tone) => row({ name: date, meta: players, amount, tone });

/* ── the phones ───────────────────────────────────────────────────────── */
const SCREENS = [
  /* the page */
  { id: 'roles-new', sec: 'page', name: '1 · A new group', nav: 'push',
    note: 'How every group starts: nobody hosts but the admin, and everyone in the app reads every night, which is what the app does today. The two rights are two rows that read as sentences. There is no list of exceptions on the page: each row opens its own sheet.',
    html: push({ title: 'Roles and access', sub: GROUP, body: [...RUNS, ...rights('Nobody', 'Everyone'), FOOT] }) },
  { id: 'roles-set', sec: 'page', name: '2 · After the admin has set both', nav: 'push',
    note: 'The same page a month later. The value at the right is the whole state: a name when it is one person, a count past that. The admin reads the page and knows who can do what without opening anything.',
    html: push({ title: 'Roles and access', sub: GROUP, body: [...RUNS, ...rights('Lena', 'Lena, Dana'), FOOT] }) },
  { id: 'roles-member', sec: 'page', name: '3 · A member reading', nav: 'push',
    note: 'Dana opens the same door. No switches and no refusals: who runs it, who else can open a night, and her own line read back, so she knows whom to ask. Under it, the one thing she could do about it.',
    html: push({ title: 'Roles and access', sub: GROUP, body: [
      label('Runs the group', { quiet: true }),
      card([row({ name: 'Andro', meta: 'Rules, players and access', trail: badge('runs it', true) }), row({ name: 'Lena', meta: 'Can host without Andro', trail: badge('can host') })]),
      label('You can', { quiet: true }),
      card([set('Read every night', 'yes'), set('Be passed a running night', 'yes'), set('Start a night here', 'ask Andro')]),
      card([set('Who can do what', '')]),
    ] }) },
  { id: 'who-can', sec: 'page', name: '4 · Who can do what', nav: 'sheet',
    note: 'The whole model on one sheet, the same for the admin and a member. Two changes from the 20 December board: a host can add a name while seating a table, as the 6 December research recommends, and taking a running night is its own line, because the admin can take any night in their own group.',
    html: sheet({ behind: 'Roles and access', tall: true, title: 'Who can do what', body: [card(matrix, { pad: true })] }) },

  /* hosting */
  { id: 'host-pick', sec: 'host', name: '5 · Host a night without you', nav: 'sheet',
    note: 'One control for the group and for people: Nobody, Some, Everyone. Some shows the list. Under each name is whether they could open a night today, because the right is not enough: they host on their own plan. No plan is named, as on the roster. People without the app are listed and cannot be ticked.',
    html: sheet({ behind: 'Roles and access', tall: true, title: 'Host a night without you',
      body: [
        seg(['Nobody', 'Some', 'Everyone'], 1),
        card(members.map((p) => pick(p, !!p.host))),
        note('You’re told when one of them opens a night, and you can take it.'),
      ], bar: bar('Save') }) },
  { id: 'host-lena', sec: 'host', name: '6 · Lena, who can host', nav: 'push',
    note: 'What the right looks like on the phone that has it: The group gains the Start card the admin has, and nothing else changes. The line under it is the deal: Andro is told, not asked.',
    html: push({ title: 'The group', sub: `${GROUP} · Andro runs it`, body: [
      card2('Start a night', 'Andro is told when it opens', 'Start'),
      label('People', { quiet: true }),
      card([row({ lead: ico('people', 20), name: 'Players', meta: '8 players' }), row({ lead: ico('pass', 20), name: 'Roles and access', meta: 'Andro runs it · you can host' })]),
      label('New nights start with', { quiet: true }),
      card([set('Standard buy-in', '$500'), set('Money rules', 'bill · piggy bank 5%')]),
    ] }) },
  { id: 'host-told', sec: 'host', name: '7 · Andro is told', nav: 'push',
    note: 'The admin’s side of the same moment: the card at the top of The group, and the same line on Home. Watch opens the night as any member would see it. Take it is the admin’s alone and is the pass sheet run backwards; it asks first.',
    html: push({ title: 'The group', sub: `${GROUP} · you run it`, body: [
      card2('Lena opened a night', 'Today 20:05 · 6 seated', 'Watch'),
      quiet('Take this night'),
      label('Play', { quiet: true }),
      card([row({ lead: ico('clock', 20), name: 'Sessions', meta: '6 nights · last 20 Nov' }), row({ lead: ico('bars', 20), name: 'Leaderboards', meta: 'Dana leads 2026' })]),
    ] }) },
  { id: 'host-dana', sec: 'host', name: '8 · Dana has the right and no night left', nav: 'push',
    note: 'The right without the means. The card is there, because hiding it would look like the admin never gave it, and it says the reason and the date in place of the button. Your plan is where the way out is.',
    html: push({ title: 'The group', sub: `${GROUP} · Andro runs it`, body: [
      card2('You can host here', 'Your host night is used until 1 Jan', 'Your plan'),
      label('People', { quiet: true }),
      card([row({ lead: ico('people', 20), name: 'Players', meta: '8 players' }), row({ lead: ico('pass', 20), name: 'Roles and access', meta: 'Andro runs it · you can host' })]),
    ] }) },

  /* reading */
  { id: 'read-pick', sec: 'read', name: '9 · Read nights they didn’t play', nav: 'sheet',
    note: 'The same control with its own first word: Who played, Some, Everyone. Two things no setting changes are in the list itself. Anyone who can host reads everything, so Lena is ticked and locked. And nobody loses a night they sat in, which is the sentence at the foot.',
    html: sheet({ behind: 'Roles and access', tall: true, title: 'Read nights they didn’t play',
      body: [
        seg(['Who played', 'Some', 'Everyone'], 1),
        card(members.map((p) => (p.host ? pick(p, true, { lock: 'Hosts, so reads every night' }) : row({ name: p.name, meta: p.app ? '' : 'Needs the app first', dim: !p.app, trail: p.app ? tick(p.name === 'Dana' ? 'on' : '') : '' })))),
        note('Everyone always reads the nights they played.'),
      ], bar: bar('Save') }) },
  { id: 'read-sessions', sec: 'read', name: '10 · Sessions, for someone limited to their own', nav: 'push',
    note: 'Tomáš played four of six, and four is all there is. The two nights he missed are not rows, not dates and not a count: nothing on his phone says they happened. Owner, 20 December: don’t show him nights he has no access to.',
    html: push({ title: 'Sessions', sub: GROUP, body: [card([
      night('Fri 20 Nov', '7 players', '−$900', 'red'), night('Fri 13 Nov', '6 players', '+$1,280', 'win'), night('Fri 6 Nov', '6 players', '−$600', 'red'), night('Fri 23 Oct', '6 players', '−$400', 'red'),
    ])] }) },
  { id: 'read-live', sec: 'read', name: '11 · A night is on and they are not in it', nav: 'push',
    note: 'The same person on a Thursday he skipped. The group looks as it does on any other day: no card, no line, no pill. The counts are his own, so Sessions says 4 nights where the admin’s says 6. If he turns up and is seated, the live card appears and he sees the whole night from its start.',
    html: push({ title: 'The group', sub: `${GROUP} · Andro runs it`, body: [
      label('Play', { quiet: true }),
      card([row({ lead: ico('clock', 20), name: 'Sessions', meta: '4 nights · last 20 Nov' }), row({ lead: ico('bars', 20), name: 'Leaderboards', meta: 'Over 4 nights' })]),
      label('People', { quiet: true }),
      card([row({ lead: ico('people', 20), name: 'Players', meta: '8 players' }), row({ lead: ico('pass', 20), name: 'Roles and access', meta: 'Andro runs it · Lena can host' })]),
    ] }) },

  /* one person, and handing on */
  { id: 'person', sec: 'person', name: '12 · Access on a player’s sheet', nav: 'sheet',
    note: 'The same two rights from the other side: Players, a name, Access. A switch here can only add to what the group gives. When the group already gives it, or the person hosts, the switch is on and says why; it cannot be turned off for one person.',
    html: sheet({ behind: 'Players', tall: true, title: 'Lena', sub: 'In the app · 6 of 6 nights',
      body: [
        label('Access', { quiet: true }),
        card([row({ name: 'Host a night without you', meta: 'Can start one today', trail: toggle(true) }), row({ name: 'Read nights they didn’t play', meta: 'Hosts, so reads every night', dim: true, trail: toggle(true) })]),
        label('Always', { quiet: true }),
        card([set('Read their own nights', 'yes'), set('Be passed a running night', 'yes'), set('Change rules or players', 'only you')]),
      ], bar: bar('Save') }) },
  { id: 'person-name', sec: 'person', name: '13 · Somebody without the app', nav: 'sheet',
    note: 'Petr is a name the admin typed. Nobody is behind it to host or to read, so both rows are still and say the one thing missing. The invite is the first row because it is the only action that changes anything here.',
    html: sheet({ behind: 'Players', title: 'Petr', sub: 'Name only · 4 of 6 nights',
      body: [
        card([row({ name: 'Invite Petr', meta: 'Their nights go with them', lead: ico('invite', 20) })]),
        label('Access', { quiet: true, right: 'needs the app first' }),
        card([row({ name: 'Host a night without you', dim: true }), row({ name: 'Read nights they didn’t play', dim: true })]),
      ] }) },
  { id: 'hand-pick', sec: 'person', name: '14 · Hand over: to whom', nav: 'sheet',
    note: 'Today’s sheet with the condition decided on 4 December: whoever runs a group holds a plan. Everyone is listed, as now, and the ones who cannot take it say why in one line, in the order the checks run: in the app, then a plan.',
    html: sheet({ behind: 'Roles and access', tall: true, title: 'Hand over', sub: 'Who runs The Thursday game next',
      body: [
        label('Can take it', { quiet: true }),
        card([row({ name: 'Lena', meta: 'Can host already', trail: pill('This one', 'on') }), row({ name: 'Dana' })]),
        label('Cannot yet', { quiet: true }),
        card([row({ name: 'Tomáš', meta: 'Needs a plan', dim: true }), row({ name: 'Radka', meta: 'Needs a plan', dim: true }), row({ name: 'Ivo', meta: 'Invited, not in the app yet', dim: true }), row({ name: 'Petr', meta: 'Needs the app first', dim: true }), row({ name: 'Nika', meta: 'Needs the app first', dim: true })]),
      ], bar: bar('Next') }) },
  { id: 'hand-confirm', sec: 'person', name: '15 · Hand over: what moves', nav: 'sheet',
    note: 'The second step of the same sheet. It is one way: Lena can hand it back, Andro cannot take it. So the step says what moves, what stays, and what Andro is afterwards, and the action is held, not tapped. One choice is his: whether he keeps hosting.',
    html: sheet({ behind: 'Roles and access', tall: true, stepBack: true, title: 'Lena will run The Thursday game',
      body: [
        label('Moves to Lena', { quiet: true }),
        card([row({ name: 'Rules, players and access' }), row({ name: 'Taking any night that is running' }), row({ name: 'Keeping the group open', meta: 'On Lena’s plan from today' })]),
        label('Stays', { quiet: true }),
        card([row({ name: 'Every settled night, as recorded' }), row({ name: 'You can host a night without Lena', trail: toggle(true) })]),
        note('Lena can hand it back. You can’t take it.'),
      ], bar: bar('Hold to hand over') }) },
  { id: 'take-over', sec: 'person', name: '16 · When the admin’s plan has ended', nav: 'sheet',
    note: 'The other way a group changes hands. Decided on 4 December: thirty days from the day the plan ends, the admin can hand it on at any point, and once the group is dark any member with a plan can take it. This is Lena’s sheet on that day. It names a date and never a payment.',
    html: sheet({ behind: 'The group', title: 'No new nights since 14 Jan', sub: 'This group needs someone with a plan to run it',
      body: [
        card([row({ name: 'Every night stays readable' }), row({ name: 'Andro becomes a member' }), row({ name: 'You run it from today' })]),
      ], bar: barHalves('Not now', 'Run this group') }) },
];

const SECTIONS = [
  ['page', 'The page', 'One admin and two rights. Each right is a row that reads as a sentence and opens one sheet.'],
  ['host', 'Hosting without the admin', 'Setting it, and the three phones it changes: the member who can, the admin who is told, the member who can but has no night left.'],
  ['read', 'Reading nights they didn’t play', 'Setting it, and what somebody limited to their own nights sees: their own nights and nothing about the rest.'],
  ['person', 'One person, and handing the group on', 'The same rights from a player’s sheet, and the two ways a group gets a new admin.'],
];
const DECIDED = [
  ['Each right is one control with three positions', 'Nobody, Some, Everyone. The group’s setting and its exceptions are one sheet, where the 20 December board drew a switch and a separate list of people.'],
  ['A person can only be given more', 'As the 6 December research recommends. Nobody is singled out to see less than the group; the 20 December board’s “own nights only” for one person is withdrawn.'],
  ['The right and the means are shown together', 'Under every name: whether they could open a night today. A right nobody can use is visible as that, to the admin when giving it and to the member who has it.'],
  ['No plan is named', 'Needs a plan, host night used until a date. The admin sees a person’s plan on the pass sheet and nowhere else, as decided on 26 September.'],
  ['Hosts read everything', 'Whoever may run the group’s nights has to be able to read them. Shown as a locked tick, not a rule in a note.'],
  ['The admin is told, and can take the night', 'A card on The group and on Home. Taking a right away does not end a night that is running.'],
  ['A night they cannot read does not exist for them', 'Owner, 20 December. No dated row, no count, no card for a running night they are not seated in. Every count on their phone is over their own nights.'],
  ['A member sees the page too', 'Who runs it, who can host, and their own line. No switches.'],
  ['Handing over needs a plan and is held', 'Two steps of one sheet. The step before the hold says what moves and what stays.'],
];
const OPEN = [
    ['Leaderboards for someone limited to their own', 'Drawn as a line only, counted over the nights they played. The table itself is not drawn: every figure on it has to come from those nights alone, or the totals give the others away.'],
  ['Does Andro keep hosting after handing over', 'Drawn as a switch on the confirm step, on. It could simply be Lena’s to give afterwards.'],
  ['Take this night', 'The admin taking a night a member opened is a new act with no sheet drawn. It should be the pass sheet’s confirm, and the member’s phone reads Watching · passed to Andro.'],
  ['When a host adds a name at the table', 'Allowed on Who can do what. Whether that name then needs the admin’s nod is not drawn.'],
  ['None of it exists on the server', 'One host per group today, no record of a right, and the admin cannot move (book.host_user_id). This is the largest server piece on the group boards, and Hand over should not ship before the admin can move.'],
  ['Every string is a draft', 'Except Can take a game and Name only, which are the roster’s, and Hand over admin’s existing words. Nothing here is from a handoff.'],
  ['The figures are a sample', 'The roster of the group navigation board. Tomáš’s four nights are the group menu board’s.'],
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
`;

const list = (items) => `<div class="pg-rules">${items.map(([b, t]) => `<div><b>${esc(b)}</b>${esc(t)}</div>`).join('')}</div>`;
const cell = (s) => `<figure class="cell" id="s-${s.id}"><div class="pg-ph">${s.html}</div>
  <figcaption><b>${esc(s.name)}</b><span class="pg-nt">${esc(s.note)}</span></figcaption></figure>`;
const TITLE = 'Roles and access';
const page = `<title>${TITLE}</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="${FONTS}">
<style>
/* Layout: brief, a sticky strip, then one section per question, each a wrapping row of phones with captions; decided and open at the foot. */
${PAGE_CSS}
${CSS}
${OWN}
</style>
<div class="pg-wrap">
<header>
  <div class="pg-eyebrow">Design exploration · 20 December 2026 · not a handoff</div>
  <h1>${TITLE}</h1>
  <p>One admin, and two things a member may be allowed: host a night without the admin, and read nights they did not play. Drawn from both sides: the admin setting it, and each phone it changes. <b>No app screen has changed.</b></p>
</header>
<nav class="pg-strip" aria-label="Board">
  <b>${TITLE}</b>${SECTIONS.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('')}<a href="#decided">Decided</a><a href="#open">Open</a>
  <span class="pg-mode" role="group" aria-label="Phone theme"><button type="button" data-ph="light" aria-pressed="true">Light</button><button type="button" data-ph="dark" aria-pressed="false">Dark</button></span>
</nav>
${SECTIONS.map(([id, t, blurb]) => `<section id="${id}"><h2>${esc(t)}</h2><p>${esc(blurb)}</p>
  <div class="pg-grid phones">${SCREENS.filter((s) => s.sec === id).map(cell).join('')}</div></section>`).join('\n')}
<section id="decided"><h2>What this draft decides</h2>${list(DECIDED)}</section>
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

/* ── the canvas: one artboard a phone, one row a section ──────────────── */
const at = process.argv.indexOf('--canvas');
if (at > 0) {
  const root = join(process.argv[at + 1], 'project');
  mkdirSync(root, { recursive: true });
  const W = 330, H = 760, GAP = 80, ROW = H + 560;
  if (/\{\{|\}\}/.test(SCREENS.map((s) => s.html).join(''))) throw new Error('a phone holds a template hole');
  const css = (CSS + OWN).replace(/\}\}/g, '} }');
  const file = (s) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(s.name)}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="${FONTS.replace(/&/g, '&amp;')}">
<style>
body{margin:0}
${css}
</style>
</helmet>
<div class="{{theme}}" style="width: ${W}px; height: ${H}px">${s.html}</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"dark":{"editor":"boolean","default":false},"$preview":{"width":${W},"height":${H}}}'>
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
  const names = SCREENS.map((s, i) => (i === 0 ? 'Main.dc.html' : `${s.id}.dc.html`));
  SECTIONS.forEach(([sec, title], r) => {
    const y = r * ROW;
    notes[`h-${sec}`] = { x: 0, y: y - 150, w: 900, text: title, size: 'xl', bold: true, fill: 'gray' };
    SCREENS.map((s, i) => [s, names[i]]).filter(([s]) => s.sec === sec).forEach(([s, name], c) => {
      const x = c * (W + GAP);
      writeFileSync(join(root, name), file(s));
      boards[name] = { x, y, w: W, h: H, title: s.name, radius: 46 };
      order.push(name);
      notes[`n-${s.id}`] = { x, y: y + H + 40, w: W, text: s.note, size: 's' };
    });
  });
  const side = 5 * (W + GAP) + 80;
  notes.title = { x: 0, y: -520, text: TITLE, kind: 'title1', maxW: side + 620 };
  const sticky = (id, y, head, items, fill) => { notes[id] = { x: side, y, w: 620, text: `${head}\n\n${items.map(([b, t]) => `${b}. ${t}`).join('\n\n')}`, size: 's', fill }; };
  sticky('decided', 0, 'What this draft decides', DECIDED, 'green');
  sticky('open', 2 * ROW, 'Open questions', OPEN, 'orange');
  writeFileSync(join(root, 'canvas.json'), JSON.stringify({ v: 3, createdOnFiles: { v: 1, at: new Date().toISOString() }, title: TITLE, launch: { view: 'canvas' }, pages: [], boards, order, notes, designSystems: [] }, null, 1));
  console.log('wrote canvas', root, order.length, 'artboards');
}
