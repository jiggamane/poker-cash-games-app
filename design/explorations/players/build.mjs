/**
 * Players: the roster, one player, getting people in, and tidying the list.
 *
 *   node design/explorations/players/build.mjs
 *   node design/explorations/players/build.mjs --canvas <dir>   # also one .dc.html artboard per phone
 *
 * Writes `index.html` beside this file. Nothing here is the app. It takes
 * phones 4 to 7 of `../group-navigation/` (20 December) further. Access on a
 * player's sheet is `../roles-and-access/`; the invite follows the owner's
 * one-link decision of 6 December (`../entry-groups-roles/README.md`).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CSS, FONTS, push, sheet, bar, barHalves, label, card, row, note, toggle, ico, seg, quiet, field, chips, pill, stat3 } from '../full-board/kit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');

/* ── the sample group ─────────────────────────────────────────────────────
 * The roster of the group navigation board. `nights` is out of NIGHTS.
 */
const GROUP = 'The Thursday game', ME = 'Andro', NIGHTS = 6;
const ROSTER = [
  { name: 'Andro', app: true, nights: 6, last: '20 Nov', admin: true },
  { name: 'Lena', app: true, nights: 6, last: '20 Nov', host: true },
  { name: 'Dana', app: true, nights: 6, last: '20 Nov' },
  { name: 'Tomáš', app: true, nights: 6, last: '20 Nov' },
  { name: 'Radka', app: true, nights: 5, last: '20 Nov' },
  { name: 'Ivo', app: false, sent: true, nights: 4, last: '20 Nov' },
  { name: 'Petr', app: false, nights: 4, last: '20 Nov' },
  { name: 'Nika', app: false, nights: 4, last: '13 Nov' },
];
const RESTING = [{ name: 'Marek', last: '13 Mar' }];
const inApp = ROSTER.filter((p) => p.app).length;
const noApp = ROSTER.filter((p) => !p.app);
const shown = (name) => (name === ME ? `You, ${name}` : name);

/* ── this board's own parts, in the kit's variables ──────────────────── */
const OWN = `
.fb .row .v{white-space:nowrap}
.fb .pl-new{font:700 9.5px/1 var(--body);letter-spacing:.08em;text-transform:uppercase;padding:3px 5px;border-radius:5px;background:var(--raised);color:var(--muted);margin-left:7px;vertical-align:2px}
.fb .pl-b{font:700 10px/1 var(--body);letter-spacing:.08em;text-transform:uppercase;padding:5px 7px;border-radius:6px;background:var(--raised);color:var(--muted);white-space:nowrap;flex:none}
.fb .pl-b.ink{background:var(--pri);color:var(--onpri)}
.fb .pl-wait{background:var(--pri);color:var(--onpri);border-radius:16px;padding:12px 14px;display:flex;align-items:center;gap:12px}
.fb .pl-wait>span:first-child{flex:1;min-width:0}
.fb .pl-wait b{display:block;font:700 15.5px/1.2 var(--head)}
.fb .pl-wait small{display:block;font-size:12.5px;line-height:1.35;opacity:.75;margin-top:2px}
.fb .pl-wait .k{flex:none;font:700 13px/1 var(--body);padding:8px 12px;border-radius:999px;background:var(--onpri);color:var(--pri)}
.fb .pl-qr{display:flex;gap:14px;align-items:center}
.fb .pl-qr .q{width:104px;height:104px;flex:none;border-radius:12px;background:
  conic-gradient(var(--text) 25%,transparent 0 50%,var(--text) 0 75%,transparent 0) 0 0/16px 16px,var(--card);box-shadow:inset 0 0 0 6px var(--card),inset 0 0 0 7px var(--line)}
.fb .pl-qr b{display:block;font:700 17px/1.2 var(--head)}
.fb .pl-qr small{display:block;font-size:12.5px;line-height:1.4;color:var(--muted);margin-top:4px}
.fb .pl-code{font:700 24px/1 var(--head);letter-spacing:.14em;text-align:center;padding:16px 0 14px;font-variant-numeric:tabular-nums}
.fb .pl-land{display:flex;flex-direction:column;gap:12px;padding-top:8px}
.fb .pl-land h3{font:800 24px/1.15 var(--head);letter-spacing:-.02em;margin:0}
.fb .pl-land p{margin:0;font-size:14px;line-height:1.45;color:var(--muted)}
`;

/* ── parts ────────────────────────────────────────────────────────────── */
const NEW = '<span class="pl-new">new</span>';
const badge = (text, ink = false) => `<span class="pl-b${ink ? ' ink' : ''}">${text}</span>`;
const wait = (head, sub, act) => `<div class="pl-wait"><span><b>${head}</b>${sub ? `<small>${sub}</small>` : ''}</span>${act ? `<span class="k">${act}</span>` : ''}</div>`;
const set = (name, value, { isNew = false, meta = '' } = {}) => row({ name: `${name}${isNew ? NEW : ''}`, value, meta });
const what = (p) => (p.admin ? badge('runs it', true) : p.host ? badge('can host') : p.sent ? badge('link sent') : !p.app ? badge('name only') : '');
const person = (p, admin = true) => row({ name: shown(p.name), meta: `${p.nights} of ${NIGHTS} nights · last ${p.last}`, trail: admin || p.admin || p.host ? what(p) : '' });
const figures = (n, last, since) => card(stat3([[typeof n === 'number' ? `${n} of ${NIGHTS}` : n, 'nights'], [last, 'last played'], [since, 'joined']]), { pad: true });

/* ── the phones ───────────────────────────────────────────────────────── */
const SCREENS = [
  /* the list */
  { id: 'list', sec: 'list', name: '1 · Players, for the admin', nav: 'push',
    note: 'One list, as today. A request to join is the card above it and is gone once answered. Every row says how often and when the person last played; the word at the right is what they are, and a row with no word is simply in the app. A resting player is the last row, dimmed. Add a player is the bar, as it is now.',
    html: push({ title: 'Players', sub: `${ROSTER.length} players · ${inApp} in the app`, body: [
      wait('Nikusha asked to join', '', 'Answer'),
      card([...ROSTER.map((p) => person(p)), ...RESTING.map((p) => row({ name: p.name, meta: `last ${p.last}`, dim: true, trail: badge('resting') }))]),
    ], bar: bar('Add a player', { icon: 'plus' }) }) },
  { id: 'list-member', sec: 'list', name: '2 · Players, for a member', nav: 'push',
    note: 'Dana reads the same list. She sees who runs it and who can host, because those are the people to ask; she does not see who has the app, who was sent a link, or who is resting. Her own row is first. There is no bar: a member adds nobody.',
    html: push({ title: 'Players', sub: `${ROSTER.length} players`, body: [
      card([row({ name: 'You, Dana', meta: '6 of 6 nights · last 20 Nov' }), ...ROSTER.filter((p) => p.name !== 'Dana').map((p) => row({ name: p.name, meta: `${p.nights} of ${NIGHTS} nights · last ${p.last}`, trail: p.admin || p.host ? what(p) : '' }))]),
    ] }) },
  { id: 'add', sec: 'list', name: '3 · Adding a player', nav: 'sheet',
    note: 'A name and nothing else; they can play tonight. The one thing the sheet does while the admin types is look for the same person already on the list, which is how the roster gets two rows for one player. An exact match blocks, as today. A near one asks, and offers the row that exists.',
    html: sheet({ behind: 'Players', title: 'Add a player',
      body: [
        field('Name', 'Tom', { focus: true }),
        label('Already here?', { quiet: true }),
        card([row({ name: 'Tomáš', meta: '6 of 6 nights · in the app', value: 'this is them' })]),
      ], bar: bar('Add Tom') }) },
  { id: 'added', sec: 'list', name: '4 · Added, and the invite offered once', nav: 'sheet',
    note: 'The next step of the same sheet. The name exists already; this only asks whether to send their link now, while the admin is thinking about them. Not now closes, and the invite stays on their sheet.',
    html: sheet({ behind: 'Players', stepBack: true, title: 'Olga is on the list', sub: 'They can be seated tonight',
      body: [
        card([row({ name: 'Send Olga their link', meta: 'Opens the app as Olga', lead: ico('share', 20) })]),
        quiet('Not now'),
      ] }) },
  { id: 'first', sec: 'list', name: '5 · A group with nobody in it yet', nav: 'push',
    note: 'A new group’s list is the admin alone. Two ways to fill it, side by side: type the names, which is what works at the table tonight, or share the group’s link and let people arrive. No ghost rows.',
    html: push({ title: 'Players', sub: 'Only you so far', body: [
      card([row({ name: 'You, Andro', meta: 'no nights yet', trail: badge('runs it', true) })]),
      card([row({ name: 'Add players by name', meta: 'They can play tonight, with or without the app', lead: ico('plus', 20), wrapMeta: true }), row({ name: 'Share the group’s link', meta: 'They pick or type their own name', lead: ico('share', 20) })]),
    ] }) },

  /* one player */
  { id: 'one-app', sec: 'one', name: '6 · One player, in the app', nav: 'sheet',
    note: 'The admin’s sheet for somebody who has joined. Three figures, then what can be set: access (the roles board), the piggy bank switch that is there today, and Rest. New phone is the rescue for a lost or replaced phone: a new link to the same seat, with every night kept. Remove is last.',
    html: sheet({ behind: 'Players', tall: true, title: 'Tomáš', sub: 'In the app',
      body: [
        field('Name', 'Tomáš'),
        figures(6, '20 Nov', 'Oct ’26'),
        card([
          set('Access', 'as the group', { isNew: true }),
          row({ name: 'Pays into the piggy bank', trail: toggle(true) }),
          row({ name: `Rest${NEW}`, meta: 'Keep the nights, not the seat', trail: toggle(false) }),
          set('Their nights', '6'),
          set('New phone', '', { isNew: true, meta: 'A new link to the same seat' }),
        ]),
        quiet('Remove from the group', { red: true }),
      ], bar: bar('Done') }) },
  { id: 'one-name', sec: 'one', name: '7 · One player, name only', nav: 'sheet',
    note: 'The same sheet for a name the admin typed. The invite leads, because it is the one thing that changes what this person can do. Access is not offered until they join. Same person as is here and not on the sheet above: it joins a name into another row, and a name with nobody behind it is the one that can go.',
    html: sheet({ behind: 'Players', tall: true, title: 'Petr', sub: 'Name only',
      body: [
        field('Name', 'Petr'),
        figures(4, '20 Nov', 'Oct ’26'),
        card([row({ name: 'Send Petr their link', meta: 'Their 4 nights go with them', lead: ico('share', 20) })]),
        card([
          row({ name: 'Pays into the piggy bank', trail: toggle(true) }),
          row({ name: `Rest${NEW}`, meta: 'Keep the nights, not the seat', trail: toggle(false) }),
          set('Their nights', '4'),
          set('Same person as…', '', { isNew: true }),
        ]),
        quiet('Remove from the group', { red: true }),
      ], bar: bar('Done') }) },
  { id: 'one-me', sec: 'one', name: '8 · Your own row', nav: 'sheet',
    note: 'Anyone tapping themselves. The name here is the name in this group, which can differ from the account’s; the app has had both and never said which was which. A member finds Leave here, where their place in the group is, and not at the foot of a settings page.',
    html: sheet({ behind: 'Players', title: 'You, Dana', sub: 'In The Thursday game',
      body: [
        field('Your name in this group', 'Dana'),
        note('Your account is Dana K. Other groups keep the name you have there.'),
        figures(6, '20 Nov', 'Oct ’26'),
        quiet('Leave this group', { red: true }),
      ], bar: bar('Save the name') }) },
  { id: 'one-other', sec: 'one', name: '9 · A member opening someone else', nav: 'sheet',
    note: 'Dana taps Lena. No controls. What she reads is counted over the nights she may read: every night if the group allows it, otherwise the nights the two of them shared, and the caption changes to say which. Nothing about nights she has no access to.',
    html: sheet({ behind: 'Players', title: 'Lena', sub: 'Can host a night',
      body: [
        figures(6, '20 Nov', 'Oct ’26'),
        card([set('Nights you both played', '6'), set('Finished ahead of you', '2 of 6')]),
      ] }) },

  /* getting people in */
  { id: 'invite', sec: 'in', name: '10 · Invite', nav: 'sheet',
    note: 'One link for the whole group, as chosen on 6 December, and its QR for the table. Under it, the people on the list who are not in the app: sending to one of them is the same link with their seat already on it, so they pick nothing and wait for nobody.',
    html: sheet({ behind: 'Players', tall: true, title: 'Invite',
      body: [
        card(`<div class="pl-qr"><span class="q"></span><span><b>The group’s link</b><small>Anyone who opens it picks their name.</small></span></div>`, { pad: true }),
        label('Or one person', { quiet: true, right: `${noApp.length} not in the app` }),
        card(noApp.map((p) => row({ name: p.name, meta: p.sent ? 'Sent 18 Dec · not opened' : `${p.nights} nights waiting`, value: p.sent ? 'send again' : 'send' }))),
      ], bar: bar('Share the link', { icon: 'share' }) }) },
  { id: 'arrive', sec: 'in', name: '11 · What the link opens', nav: 'push',
    note: 'The other phone. The names nobody has claimed, and a way out if theirs is not there. Names only: no nights, no figures, nothing a forwarded link could leak. Somebody already in the app with a seat here never sees this; the link opens the group.',
    html: push({ title: GROUP, back: false, sub: 'Andro invited you', body: [
      `<div class="pl-land"><h3>Which one are you?</h3></div>`,
      card(noApp.map((p) => row({ name: p.name }))),
      quiet('I’m not on the list'),
    ] }) },
  { id: 'arrive-wait', sec: 'in', name: '12 · Waiting for the admin', nav: 'push',
    note: 'After picking a name that has nights behind it, or typing a new one. One screen, the group’s name and who is being waited for. They see nothing else of the group until the answer. At the table this lasts a second, because the admin is holding the other phone.',
    html: push({ title: GROUP, back: false, sub: 'Andro invited you', body: [
      `<div class="pl-land"><h3>Waiting for Andro</h3><p>You asked to join as Nikusha. Andro has to say yes once.</p></div>`,
      quiet('Use another name'),
    ] }) },
  { id: 'answer', sec: 'in', name: '13 · Answering a request', nav: 'sheet',
    note: 'The admin’s side, from the card on Players, The group and Home. The question is who this is. The closest name on the list is offered first; picking it hands over that name’s nights and keeps the list’s spelling. Somebody new adds a row. The third answer declines, and that phone is told only that it was not let in.',
    html: sheet({ behind: 'Players', tall: true, title: 'Nikusha asked to join', sub: 'Opened the group’s link today, 18:42',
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
  { id: 'new-phone', sec: 'in', name: '14 · A new phone', nav: 'sheet',
    note: 'Tomáš lost his phone, or joined without an email and changed it. Today that is a reset buried in the invite sheet behind three paragraphs. Here it is one step from his sheet: what stays, what stops, and a new link to send. Nothing in any night changes.',
    html: sheet({ behind: 'Players', stepBack: true, title: 'A new link for Tomáš',
      body: [
        card([row({ name: 'Their seat and 6 nights', value: 'stay' }), row({ name: 'The old phone', value: 'signed out' }), row({ name: 'Access', value: 'as before' })]),
      ], bar: bar('Send Tomáš the new link', { icon: 'share' }) }) },

  /* tidying */
  { id: 'merge', sec: 'tidy', name: '15 · Same person as', nav: 'sheet',
    note: 'From a name-only player’s sheet. On 15 December a duplicate had to be taken out of the live group by hand; this is that, in the app. The row with more nights is offered as the one to keep. Two names that sat in the same night cannot be one person, and that row says so in place of a tick. The join is recorded, so it can be undone from Activity.',
    html: sheet({ behind: 'Players', tall: true, stepBack: true, title: 'Tom is the same person as', sub: 'Tom · 1 night · Fri 6 Nov',
      body: [
        card([
          row({ name: 'Tomáš', meta: '6 nights · in the app', trail: pill('Keep', 'on') }),
          row({ name: 'Petr', meta: '4 nights · name only' }),
          row({ name: 'Nika', meta: 'Played Fri 6 Nov too', value: 'not the same', dim: true }),
        ]),
        label('After this', { quiet: true }),
        card([row({ name: 'Tomáš', value: '7 nights' }), row({ name: 'Tom', value: 'off the list' })]),
        note('No figure in any night changes. Fri 6 Nov reads Tomáš where it read Tom.'),
      ], bar: bar('Join Tom into Tomáš') }) },
  { id: 'rested', sec: 'tidy', name: '16 · A rested player', nav: 'sheet',
    note: 'Marek moved away in March. Rested, he keeps every night, his place on the leaderboards and his access to what he played; he is just not offered when a table is seated or a game is set. If he turns up, seating him by name wakes him, and the switch is here to do it by hand.',
    html: sheet({ behind: 'Players', title: 'Marek', sub: 'Resting since 2 Apr',
      body: [
        figures('11', '13 Mar', 'Sep ’25'),
        card([row({ name: 'Rest', meta: 'Not offered when seating', trail: toggle(true) }), set('Their nights', '11')]),
        quiet('Remove from the group', { red: true }),
      ], bar: bar('Done') }) },
  { id: 'remove', sec: 'tidy', name: '17 · Removing somebody', nav: 'sheet',
    note: 'Today this runs on one tap and revokes nothing on the server. Here it is a step that says what happens to the person, their nights and their phone, offers Rest as the gentler thing, and is held. The nights stay under their name for everyone who played them.',
    html: sheet({ behind: 'Players', tall: true, stepBack: true, title: 'Remove Radka from the group',
      body: [
        card([row({ name: 'Their 5 nights', value: 'stay' }), row({ name: 'On Radka’s phone', value: 'their own nights' }), row({ name: 'New nights and the list', value: 'no longer' })]),
        card([row({ name: 'Rest them instead', meta: 'Stops offering the seat, changes nothing else', lead: ico('clock', 20), wrapMeta: true })]),
      ], bar: bar('Hold to remove') }) },
];

const SECTIONS = [
  ['list', 'The list', 'One roster for the admin and a quieter one for a member, and the two ways a name gets onto it.'],
  ['one', 'One player', 'Four sheets on the same frame: somebody in the app, a name only, yourself, and somebody else read by a member.'],
  ['in', 'Getting people in', 'One link, from both phones: sharing it, what it opens, waiting, answering, and replacing a phone.'],
  ['tidy', 'Tidying the list', 'Three ways a row leaves the seating, from the lightest to the last resort.'],
];
const DECIDED = [
  ['One list, no pending section', 'As today and as rev 18 says. A request is a card above the list, not a second list.'],
  ['The word at the right is what somebody is', 'runs it, can host, link sent, name only. No word means in the app. A member sees only the first two.'],
  ['Every row says when they last played', 'It is what tells the admin whom to rest and whom to chase.'],
  ['Adding looks for the same person first', 'An exact match blocks, as now. A near match offers the row that exists before making a second one.'],
  ['One link; a person’s own link is the same link with a seat on it', 'Owner, 6 December. Invite shows the group’s link and QR first, and the people not in the app under it.'],
  ['A name with nights behind it waits for the admin', 'And so does a new name. The landing page shows names only, never a night or a figure.'],
  ['A new phone is one step', 'A new link to the same seat, every night kept, the old phone out.'],
  ['Rest before remove', 'Rest keeps everything and stops offering the seat. Remove is held, says what stays, and offers Rest.'],
  ['Joining two names is recorded', 'So it can be undone. A change from the group navigation board, which drew it one way.'],
  ['Leave is on your own row', 'A member’s place in the group and the way out of it are the same sheet.'],
  ['A member reads only what they may', 'Another player’s figures are counted over the nights the reader can open (owner, 20 December).'],
];
const OPEN = [
  ['A removed player’s phone', 'Drawn as keeping the nights they played, matching a member who leaves. Removal revokes nothing on the server today (B57).'],
  ['Leaving with money outstanding', 'Payments are hidden for now (4 December), so the app cannot say whether somebody is settled. Leave is drawn with no condition.'],
  ['Does Remove need a list of the removed', 'To bring somebody back. Not drawn; Rest covers most of it.'],
  ['A long list', 'Eight players need no search. Past twenty the list wants a field and an order; not drawn.'],
  ['When does a rested player wake', 'Drawn as the moment they are seated by name. It could stay by hand only.'],
  ['The landing page is a web page', 'It has to open on a phone with no app. The app’s links are pokerclub:// today.'],
  ['Declining a request', 'Drawn as one red line. Whether the same phone can ask again is not drawn.'],
  ['Finished ahead of you', 'From the leaderboards board; on a player’s card only if that board goes ahead.'],
  ['Every string is a draft', 'Except Players, Add a player, Name, Pays into the piggy bank, Their nights, Remove from the group and Name only, which are the app’s. None is from a handoff.'],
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
const TITLE = 'Players';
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
  <p>The roster for the admin and for a member, everything done to one player, one link that gets people in, and three ways to tidy the list. <b>No app screen has changed.</b></p>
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
