/**
 * Next game: when the group plays next, where, and who is coming. Setting it,
 * answering on each phone, the states a date gets into, and the day itself.
 *
 *   node design/explorations/next-game/build.mjs
 *   node design/explorations/next-game/build.mjs --canvas <dir>   # also one .dc.html artboard per phone
 *
 * Writes `index.html` beside this file. Nothing here is the app. It takes
 * phone 15 of `../group-navigation/` (20 December) further; who may set a
 * game follows `../roles-and-access/`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CSS, FONTS, push, pushRaw, sheet, bar, barMenu, label, card, row, note, toggle, ico, seg, quiet, field, chips, tile, art } from '../full-board/kit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');

/* ── the sample ───────────────────────────────────────────────────────────
 * The roster of the group navigation board and one date. `a` is each
 * person's answer; the counts on every phone are counted from here.
 */
const GROUP = 'The Thursday game', WHEN = 'Thu 24 Dec · 20:00', PLACE = 'at Dana’s';
const PEOPLE = [
  { name: 'Andro', app: true, a: 'in' }, { name: 'Dana', app: true, a: 'in' }, { name: 'Lena', app: true, a: 'in' }, { name: 'Tomáš', app: true, a: 'in' },
  { name: 'Radka', app: true, a: 'maybe' }, { name: 'Ivo', app: false, a: 'out' }, { name: 'Petr', app: false, a: '' }, { name: 'Nika', app: false, a: '' },
];
const of = (a) => PEOPLE.filter((p) => p.a === a);
const tally = `${of('in').length} in, ${of('maybe').length} maybe`;

/* ── this board's own parts, in the kit's variables ──────────────────── */
const OWN = `
.fb .row .v{white-space:nowrap}
.fb .ng{background:var(--pri);color:var(--onpri);border-radius:18px;padding:14px 14px 12px}
.fb .ng .e{font:700 10px/1 var(--body);letter-spacing:.1em;text-transform:uppercase;opacity:.7}
.fb .ng .t{font:700 21px/1.15 var(--head);letter-spacing:-.02em;margin-top:6px}
.fb .ng .s{font-size:13px;line-height:1.35;opacity:.78;margin-top:3px}
.fb .ng .as{display:flex;gap:8px;margin-top:12px}
.fb .ng .as span{flex:1;text-align:center;font:700 14px/1 var(--head);padding:12px 4px;border-radius:12px;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.34)}
.fb.dark .ng .as span,.dark .fb .ng .as span{box-shadow:inset 0 0 0 1.5px rgba(20,26,42,.3)}
.fb .ng .as span.on{background:var(--onpri);color:var(--pri);box-shadow:none}
.fb .ng.soft{background:var(--raised);color:var(--text)}
.fb .ng.soft .as span{box-shadow:inset 0 0 0 1.5px var(--outline)}
.fb .ng.soft .as span.on{background:var(--pri);color:var(--onpri);box-shadow:none}
.fb .ng-msg{background:var(--raised);border-radius:14px;padding:12px 14px;font-size:14px;line-height:1.5;white-space:pre-line}
`;

/* ── parts ────────────────────────────────────────────────────────────── */
/** The game as a card: an eyebrow, the date, a line, and up to three answers. `on` is the answer given. */
const game = ({ eyebrow = 'Next game', t = WHEN, s = `${PLACE} · ${tally}`, answers = false, on = '', soft = false, acts = null }) =>
  `<div class="ng${soft ? ' soft' : ''}"><div class="e">${eyebrow}</div><div class="t">${t}</div><div class="s">${s}</div>${
    answers || acts ? `<div class="as">${(acts ?? ['In', 'Maybe', 'Can’t']).map((a) => `<span class="${a === on ? 'on' : ''}">${a}</span>`).join('')}</div>` : ''}</div>`;
const TILES = (group) => `<div class="tiles">${tile('The group', group, 'group')}${tile('Sessions', 'Fri 20 Nov', 'sessions')}${tile('My stats', 'across every group you play in', 'stats')}${tile('Poker tools', 'calculator, rulings, boosters', 'tools')}</div>`;
const home = (cardHtml, group = '8 players') => pushRaw({ topHtml: `<div class="eyebrow">Your group</div><h1 class="home">${GROUP}</h1>`, body: [cardHtml, TILES(group)], bar: barMenu() });
const cta = (t, s) => `<div class="cta"><span class="art">${art('session', 76, { onInk: true })}</span><div><div class="t">${t}</div><div class="s">${s}</div></div></div>`;
const names = (a, extra = () => ({})) => card(of(a).map((p) => row({ name: p.name === 'Andro' ? 'You, Andro' : p.name, ...extra(p) })));
const answersList = (forAdmin) => [
  label('In', { quiet: true, right: String(of('in').length) }), names('in'),
  label('Maybe', { quiet: true, right: String(of('maybe').length) }), names('maybe'),
  label('Can’t', { quiet: true, right: String(of('out').length) }), names('out', (p) => (forAdmin && !p.app ? { value: 'you answered' } : {})),
  label('No answer', { quiet: true, right: String(of('').length) }), names('', () => (forAdmin ? { value: 'answer for them' } : {})),
];
const seat = (name, amount = '$500') => row({ name, amount });

/* ── the phones ───────────────────────────────────────────────────────── */
const SCREENS = [
  /* setting it */
  { id: 'set', sec: 'set', name: '1 · Setting the game', nav: 'sheet',
    note: 'From Next game on The group, or from Home once a night is settled. Everything is offered, nothing typed: the next two of the group’s usual nights, the usual time, and the places it has been played. The buy-in is the group’s and is changed where it always is, when the table opens. Whoever runs the group can set it, and so can anyone who can host.',
    html: sheet({ behind: 'The group', tall: true, title: 'Next game',
      body: [
        label('When', { quiet: true }),
        chips([{ text: 'Thu 24 Dec', on: true }, 'Thu 31 Dec', { text: 'Another day', dash: true }]),
        chips([{ text: '20:00', on: true }, { text: 'Another time', dash: true }]),
        label('Where', { quiet: true }),
        chips(['Andro’s', { text: 'Dana’s', on: true }, 'Lena’s', { text: 'Somewhere else', dash: true }]),
        card([row({ name: 'Seats', value: '9' }), row({ name: 'Buy-in', meta: 'The group’s', amount: '$500' })]),
      ], bar: bar('Set the game') }) },
  { id: 'tell', sec: 'set', name: '2 · Telling the group', nav: 'sheet',
    note: 'The next step of the same sheet. The app has no messages of its own and cannot notify anyone yet, so the date goes out the way a nudge does: one fixed message through the phone’s share sheet, into the chat the group already has. The link opens the game for anyone in the app and is an invite for anyone who is not.',
    html: sheet({ behind: 'The group', tall: true, stepBack: true, title: 'Tell the group', sub: 'Set for Thu 24 Dec',
      body: [
        `<div class="ng-msg">The Thursday game
Thu 24 Dec, 20:00, at Dana’s
$500 buy-in

Are you in?
pokerclub.app/g/thursday</div>`,
        note('Everyone in the app sees it on Home as well.'),
        quiet('Not now'),
      ], bar: bar('Send to the group', { icon: 'share' }) }) },
  { id: 'list', sec: 'set', name: '3 · Who is coming, for whoever set it', nav: 'sheet',
    note: 'The same row on The group, once a game is set. Four groups, each with its count. People without the app cannot answer, so the admin taps the name and answers for them, and the row says it was the admin. Tapping the date line is the first sheet again; the bar sends the reminder.',
    html: sheet({ behind: 'The group', tall: true, title: 'Next game', sub: `${WHEN} · ${PLACE}`,
      body: answersList(true), bar: bar('Remind the group', { icon: 'share' }) }) },
  { id: 'answer-for', sec: 'set', name: '4 · Answering for somebody', nav: 'sheet',
    note: 'Tapping a name on that list. The same three answers a member gives themselves, plus the way back to no answer. If Petr later joins the app and answers, his own answer replaces this one.',
    html: sheet({ behind: 'The group', title: 'Petr', sub: `${WHEN} · ${PLACE}`,
      body: [seg(['In', 'Maybe', 'Can’t'], 0), quiet('No answer yet')], bar: bar('Save') }) },

  /* on each phone */
  { id: 'home-ask', sec: 'phones', name: '5 · A member who has not answered', nav: 'root',
    note: 'Home, where the Start card is on the admin’s phone. The question is the card: three answers, one tap, no sheet. Tapping the date opens the list. A member has never had anything in this slot, so the card takes nothing away.',
    html: home(game({ answers: true, s: `${PLACE} · 4 in` })) },
  { id: 'home-in', sec: 'phones', name: '6 · After answering', nav: 'root',
    note: 'The same card a second later. The answer stays lit and can be changed by tapping another; the count moved with it. No confirmation and nothing to dismiss.',
    html: home(game({ answers: true, on: 'In', s: `${PLACE} · 5 in` })) },
  { id: 'home-admin', sec: 'phones', name: '7 · The admin, between nights', nav: 'root',
    note: 'The admin’s Home keeps Start a session, because a game can still be opened on any day. The next game sits under it as a quieter card with the admin’s own answer. On the day the two become one (13).',
    html: home([cta('Start a session', '$500 buy-in · same rules as last time'), game({ answers: true, on: 'In', soft: true })].join('')) },
  { id: 'member-list', sec: 'phones', name: '8 · Who is coming, for a member', nav: 'sheet',
    note: 'A member opening the card. Their own answer at the top, then the same four groups. Everyone in the group reads who is coming, whatever they may read of past nights: a date that has not happened yet holds no money.',
    html: sheet({ behind: 'The group', tall: true, title: 'Next game', sub: `${WHEN} · ${PLACE}`,
      body: [seg(['In', 'Maybe', 'Can’t'], 1), ...answersList(false)] }) },

  /* what a date gets into */
  { id: 'full', sec: 'states', name: '9 · The table is full', nav: 'root',
    note: 'Nine seats, nine in. The tenth person can still say In and is told where they stand; if somebody drops out they move up and the card says so. Maybe never holds a seat.',
    html: home(game({ s: `${PLACE} · 9 in, full`, acts: ['Waiting, 1st', 'Can’t'], on: 'Waiting, 1st' })) },
  { id: 'short', sec: 'states', name: '10 · Too few, the day before', nav: 'root',
    note: 'Only for whoever set the game, and only from the day before. The app does not call a night off by itself: it says the count and offers the two things a host does about it. Fewer than four is the line drawn; the group could set its own.',
    html: home([cta('Start a session', '$500 buy-in · same rules as last time'), game({ eyebrow: 'Tomorrow', s: `${PLACE} · 3 in, 2 no answer`, soft: true, acts: ['Remind', 'Move it', 'Call it off'] })].join('')) },
  { id: 'moved', sec: 'states', name: '11 · The day moved', nav: 'root',
    note: 'A member’s Home after the admin moved the game. A new day is a new question, so every answer is cleared and the card asks again, saying what it was. A new time or place on the same day keeps the answers and only changes the line.',
    html: home(game({ eyebrow: 'Moved from Thu 24 Dec', t: 'Sat 26 Dec · 20:00', s: `${PLACE} · 2 in`, answers: true })) },
  { id: 'off', sec: 'states', name: '12 · Called off', nav: 'root',
    note: 'The card stays until the day has passed, so nobody turns up at Dana’s. It asks nothing. When the admin sets another date, this card is replaced by that one.',
    html: home(game({ eyebrow: 'Called off', t: 'Thu 24 Dec', s: 'Andro called it off on Wed', soft: true })) },

  /* the day */
  { id: 'today', sec: 'day', name: '13 · The day, for whoever opens the table', nav: 'root',
    note: 'On the day the two cards are one. Start a session reads Start tonight and carries the place and the count. It is the same card on the phone of anyone who can host, so if Dana hosts at her place and has the right, she opens it and Andro is told.',
    html: home(cta('Start tonight', `${PLACE} · ${of('in').length} in · $500 buy-in`)) },
  { id: 'seated', sec: 'day', name: '14 · The table opens with them seated', nav: 'sheet',
    note: 'New session, as it is today, with one difference: the people who said In are already seated at the buy-in, and Maybe is the first of the one-tap adds. The host takes out whoever did not come and adds whoever did. Nothing is locked by an answer.',
    html: sheet({ behind: 'Home', tall: true, title: 'New session', sub: `$500 buy-in · ${PLACE}`,
      body: [
        label('Seated', { quiet: true, right: `${of('in').length} · said in` }),
        card(of('in').map((p) => seat(p.name === 'Andro' ? 'You, Andro' : p.name))),
        label('Add', { quiet: true }),
        chips([{ text: 'Radka · maybe' }, 'Ivo', 'Petr', 'Nika', { text: 'New player', dash: true }]),
      ], bar: bar('Start the session') }) },
  { id: 'member-today', sec: 'day', name: '15 · The day, for a member', nav: 'root',
    note: 'The same card with today’s word on it and the answer still changeable, because the afternoon is when people drop out. When the table opens and they are seated, this card becomes the live one.',
    html: home(game({ eyebrow: 'Tonight', t: '20:00 · at Dana’s', s: '5 in', answers: true, on: 'In' })) },
  { id: 'again', sec: 'day', name: '16 · After the night is settled', nav: 'root',
    note: 'The next question arrives by itself. Once the night is settled, the admin’s Home offers the group’s next usual night in one tap; Another day opens the first sheet. If the group has no usual night, the card is not there and Next game on The group reads Not set.',
    html: home([cta('Start a session', '$500 buy-in · same rules as last time'), game({ eyebrow: 'Next game?', t: 'Thu 31 Dec · 20:00', s: 'The usual night · place not set', soft: true, acts: ['Set it', 'Another day'] })].join('')) },
];

const SECTIONS = [
  ['set', 'Setting it', 'Two taps when the group plays on its usual night. Then telling people, and the list of who is coming.'],
  ['phones', 'On each phone', 'The question is a card on Home with the answers on it. Nobody opens a screen to say they are in.'],
  ['states', 'What a date gets into', 'Full, short, moved, called off. Each is the same card saying something else.'],
  ['day', 'The day', 'The game becomes the table: Start carries the count, and the people who said In are seated.'],
];
const DECIDED = [
  ['One game at a time', 'Owner, 20 December. The group has a next game or it has none; there is no list of dates and no calendar.'],
  ['The question lives on Home, as a card', 'With the three answers on it. One tap, changeable until the table opens, no confirmation.'],
  ['Three answers', 'In, Maybe, Can’t. Maybe is counted apart and never holds a seat.'],
  ['Setting a game is offered, not typed', 'The usual night, time and the places played before, as chips. Details on The group holds the usual night.'],
  ['The app tells nobody by itself', 'It cannot notify yet. One fixed message goes through the phone’s share sheet, as Nudge does; everyone in the app also sees the card.'],
  ['People without the app are answered for', 'By whoever set the game, and the row says so. Their own answer wins once they join.'],
  ['Who can set it: the admin, and anyone who can host', 'The same right as opening a night, from the roles board. No third right.'],
  ['Everyone in the group reads who is coming', 'Including a member limited to their own past nights. An answer holds no money.'],
  ['A new day clears the answers; a new time or place does not', 'And the card says what it was moved from.'],
  ['An answer seats, it does not bind', 'On the day the people who said In are seated in New session, and the host changes anyone.'],
  ['The admin’s Start a session never goes away', 'A game can be opened on any day; the next game sits under it until the day, when they are one card.'],
];
const OPEN = [
  ['Does the place belong here', 'The app has no idea of a place today. Drawn as a name with ’s; it could be free text, or left out.'],
  ['The reminder', 'Remind the group is the share sheet again. A notification to those with no answer needs a store build and the server sending it.'],
  ['The link in the message', 'Drawn as a web link that opens the game or invites. The app’s links are pokerclub:// today and open nothing without the app (finding 4 of the 6 December research).'],
  ['Too few: whose number', 'Four is drawn. It could be the group’s setting, or not exist.'],
  ['Seats', 'Drawn as 9 on the game. It could live on the group with the buy-in.'],
  ['Bringing somebody', 'A member saying In, plus one. Not drawn; it meets the one-night guest, which is not drawn either.'],
  ['When a host other than the admin sets it', 'Drawn as allowed. Whether the admin is told, as for an opened night, is not drawn.'],
  ['On the server', 'One row a group (day, time, place, seats, state) and one answer a member. Smaller than the rights, and independent of them.'],
  ['Every string is a draft', 'Except Start a session, New session and the tiles, which are the app’s. None is from a handoff.'],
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
const TITLE = 'Next game';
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
  <p>When the group plays next, where, and who is coming: set in two taps, answered on Home in one, and turned into a seated table on the day. <b>No app screen has changed.</b></p>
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
