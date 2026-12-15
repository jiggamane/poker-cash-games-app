/**
 * Demo night: three concepts for a night that is never saved, drawn in the
 * approved look (`../full-board/kit.mjs`). Nothing here is the app.
 *
 *   node design/explorations/demo-night/build.mjs                  # index.html, light above dark
 *   node design/explorations/demo-night/build.mjs --canvas <dir>   # also one .dc.html artboard per phone
 *
 * EVERY NEW WORD ON THIS BOARD IS A DRAFT. The screens the concepts sit on are
 * the board's own (home-first, Tonight, New session, Who pays whom, Poker
 * tools); what is added to them is listed per screen in `flags`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CSS, FONTS, push, sheet, bar, barSplit, label, card, row, note, pill, button, quiet, toggle, ico, tile, topPill, topButton, topHero } from '../full-board/kit.mjs';
import home from '../full-board/screens/10-home-tonight.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
/* The board's `home-first` (15-journey-states), rebuilt from Home the way that file does it: the app's own fresh state. */
const homeFirst = home.find((s) => s.id === 'home').html
  .replace('Start a session', 'Start the first session').replace('$500 buy-in · same rules as last time', 'You’ll set the buy-in and blinds once, here')
  .replace('The Thursday game', 'Friday at Andro’s').replace('6 on the roster', 'just you so far').replace('Fri 20 Nov', 'none yet');

/* ── parts ────────────────────────────────────────────────────────────── */

const afterCta = (html, inner) => html.replace('<div class="tiles">', `${inner}<div class="tiles">`);
const beforeBar = (html, inner) => { const i = html.lastIndexOf('<div class="bar'); return html.slice(0, i) + inner + html.slice(i); };
const inTop = (html, inner) => html.replace('<div class="hdr">', `${inner}<div class="hdr">`);

/** Dashed always means "creates something": the demo's way in is a dashed card, never a second ink one. */
const dashed = (title, sub) =>
  `<div style="border-radius:14px;border:1.5px dashed var(--outline);padding:13px 16px;display:flex;align-items:center;gap:12px"><div style="flex:1;min-width:0"><b style="display:block;font:700 16px/1.2 var(--head)">${title}</b><span class="muted" style="display:block;font-size:12.5px;line-height:1.4;margin-top:3px">${sub}</span></div><span style="width:28px;height:28px;border-radius:50%;background:var(--pri);color:var(--onpri);display:grid;place-items:center;flex:none">${ico('plus', 15)}</span></div>`;

/** A: the band. On the ink, above the title, on every screen of the demo. */
const band = `<div style="display:flex;align-items:center;gap:8px;margin:0 -18px 8px;padding:8px 18px;background:rgba(255,255,255,.1);font-size:12px;color:rgba(255,255,255,.78)"><b style="font:700 10px/1 var(--body);letter-spacing:.12em;color:#fff;padding:3px 6px;border-radius:6px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.55)">DEMO</b><span style="flex:1">nothing here is saved</span><b style="color:#fff;font-weight:700">Leave</b></div>`;

/** B: the pill where the clock sits. Dashed, no live dot: a table that is not on the book. */
const practicePill = `<span class="tpill" style="background:none;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.6);border-radius:999px">Practice</span>`;

/** C: the coach. One task, its place in four, and the way out. */
const coach = (step, title, text, extra = '') =>
  `<div class="card pad" style="margin-top:auto;margin-bottom:12px;box-shadow:inset 0 0 0 1.5px var(--text),0 14px 24px -16px rgba(20,26,42,.55);padding:14px 16px"><div style="display:flex;align-items:center;gap:4px;margin-bottom:10px">${[1, 2, 3, 4].map((i) => `<i style="display:block;width:20px;height:4px;border-radius:2px;background:var(--${i <= step ? 'text' : 'line'})"></i>`).join('')}<span style="flex:1"></span><span class="muted" style="font:600 12.5px/1 var(--body)">${step} of 4</span></div><b style="display:block;font:700 17px/1.2 var(--head)">${title}</b><p class="note" style="margin-top:5px">${text}</p>${extra}</div>`;

const playing = [['Petr', '$1,500'], ['Lena', '$1,000'], ['Ivo', '$1,000'], ['Andro', '$500'], ['Tomáš', '$500']];
const hero = topHero({ label: 'On the table', big: '$4,500', side: '$5,000 in play<br>5 seated · 1 out', shares: [1500, 1000, 1000, 500, 500] });
const tonightBody = [
  label('Still playing · 5'),
  card(playing.map(([name, amount]) => row({ name, amount }))),
  label('Cashed out · 1'),
  card(row({ name: 'Dana', meta: '17:17 · out 2,120', amount: '+$1,620', tone: 'win' })),
];
const tonightBar = (o = {}) => barSplit('Rebuy', { label: 'Bill', icon: 'receipt' }, { primaryIcon: 'plus', disc: { label: 'Table admin', hint: 'seat · cash out · end' }, ...o });

const arrow = `<span class="muted" style="display:inline-block;vertical-align:-2px;margin:0 7px">${ico('arrow', 15)}</span>`;
const transfers = [['Petr', 'Dana', '$1,230'], ['Ivo', 'Andro', '$526'], ['Ivo', 'Lena', '$254'], ['Tomáš', 'Dana', '$199'], ['Tomáš', 'Lena', '$175']];
const transfer = ([from, to, amount]) => `<div class="row"><span class="n">${from}${arrow}${to}</span><span class="a">${amount}</span></div>`;

const summary = card(
  `<div style="display:flex;align-items:center;gap:10px"><div style="flex:1;min-width:0"><div class="num" style="font:700 16px/1.2 var(--head)">$5 / $5 · $500 buy-in</div><div class="muted" style="font-size:12.5px;margin-top:3px">Kitchen &amp; drinks, Group piggy bank</div></div>${pill('Change')}</div>`, { pad: true });
const seat = (name, meta, amount) => row({ name, meta, trail: `<span class="num" style="font:700 16.5px/1.1 var(--head);padding-bottom:2px;border-bottom:1.5px dashed var(--outline);flex:none">${amount}</span><span style="flex:none">${ico('check', 16)}</span>` });
const leaves = (rows) => card(rows.map(([name, value]) => row({ name, value })));

/* ── the three concepts ───────────────────────────────────────────────── */

export const CONCEPTS = [
  { id: 'a', title: 'A · Demo table', line: 'A sealed, made-up night. For someone who has not hosted yet.' },
  { id: 'b', title: 'B · Practice night', line: 'Your own group and rules, on a table that is never written to the book. For testing.' },
  { id: 'c', title: 'C · Guided night', line: 'The demo table with a coach: four tasks, then a real session.' },
];

export const SCREENS = [
  { c: 'a', id: 'a-home', name: 'Home · a group of one', note: 'The way in sits under Start the first session on the one run it is built for, and is dashed because it creates something. After the first real night it moves to Settings.',
    flags: ['“Try a demo night” and its line'],
    html: afterCta(homeFirst, dashed('Try a demo night', 'Six made-up players, three hours in. Nothing is saved.')) },
  { c: 'a', id: 'a-tonight', name: 'Tonight · inside the demo', note: 'The real screen, untouched. One band on the ink says what this is and carries the way out, on every screen of the demo.',
    flags: ['The band: “DEMO · nothing here is saved · Leave”'],
    html: inTop(push({ title: 'Tonight', trailing: topPill('3h 16m'), sub: '<b>You’re recording</b> · started 14:07', subRight: topButton('questionCard'), extra: hero, body: tonightBody, bar: tonightBar() }), band) },
  { c: 'a', id: 'a-leave', name: 'Leave the demo?', note: 'One sheet, two ways out. It says in rows what the demo left behind, which is nothing.',
    flags: ['The whole sheet'],
    html: sheet({ behind: 'Tonight', title: 'Leave the demo?', sub: 'The demo night is thrown away. It was never in your group, your sessions or anybody’s stats.',
      body: [leaves([['Sent to the group', 'nothing'], ['Kept on this phone', 'nothing']]), button('Start it over', { icon: 'restart' }), note('Back any time from Settings.')],
      bar: bar('Leave the demo') }) },

  { c: 'b', id: 'b-new', name: 'New session · practice on', note: 'One switch at the foot of the sheet the host already knows. The bar changes its words, and its quiet line says the table is not saved.',
    flags: ['“Practice night” and its line', '“Open a practice table”', '“not saved” on the bar’s line'],
    html: sheet({ behind: 'The Thursday game', title: 'New session', sub: 'The Thursday game',
      body: [summary, label('Who is playing', { quiet: true }),
        card([seat('Dana', '', '$500'), seat('Andro', 'host', '$500'), seat('Lena', '$300 above the standard', '$800')]),
        card(row({ name: 'Practice night', meta: 'Not saved, not shared', trail: toggle(true) }))],
      bar: bar('Open a practice table · 3 seated', { line: '$1,800 on the table · not saved' }) }) },
  { c: 'b', id: 'b-tonight', name: 'Tonight · a practice table', note: 'The pill where the clock sits loses its live dot and goes outlined; the role line says Practice. Everything below works as it does on a real night.',
    flags: ['The “Practice” pill', '“Practice · not saved” in place of the role line', 'The note under the list'],
    html: push({ title: 'Tonight', trailing: practicePill, sub: '<b>Practice</b> · not saved', subRight: topButton('questionCard'),
      extra: topHero({ label: 'On the table', big: '$1,800', side: '$1,800 in play<br>3 seated', shares: [800, 500, 500] }),
      body: [label('Still playing · 3'), card([['Lena', '$800'], ['Dana', '$500'], ['Andro', '$500']].map(([name, amount]) => row({ name, amount }))),
        `<div style="display:flex;gap:9px;align-items:flex-start"><span class="muted" style="margin-top:2px">${ico('phoneOff', 14)}</span>${note('Only this phone has this table. Dana and Lena get no night, no announcement and no rebuy notice.')}</div>`],
      bar: tonightBar() }) },
  { c: 'b', id: 'b-settled', name: 'A practice night, settled', note: 'The whole ending flow runs, so the count and the transfers can be tested. Then it says what it leaves behind and is thrown away with the bar.',
    flags: ['The title and sub', '“What it leaves behind” and its rows', '“Run it again, same table”', '“Throw it away”'],
    html: push({ title: 'Practice night', sub: '14:07 → 17:23 · not saved',
      body: [card([row({ name: 'Lena', amount: '+$640', tone: 'win' }), row({ name: 'Dana', amount: '−$140', tone: 'loss' }), row({ name: 'Andro', amount: '−$500', tone: 'loss' })]),
        label('What it leaves behind', { quiet: true }),
        leaves([['In Sessions', 'nothing'], ['In anybody’s stats', 'nothing'], ['Host nights used', 'none']]),
        button('Run it again, same table', { icon: 'restart' })],
      bar: bar('Throw it away') }) },

  { c: 'c', id: 'c-tools', name: 'Poker tools · the way in', note: 'It lives beside the other things that never touch the ledger, so a member can take it too, not only the host.',
    flags: ['The “Walk through a night” tile and its line'],
    html: push({ title: 'Poker tools', sub: 'nothing here touches the ledger',
      body: [dashed('Walk through a night', 'A made-up table and four things to do. About three minutes.'),
        `<div class="tiles">${tile('Calculator', 'hand and pot odds', 'calculator', 'tools')}${tile('Rulings', 'look up a ruling', 'rulings', 'tools')}${tile('Boosters', 'bomb pots and more', 'boosters', 'tools')}</div>`] }) },
  { c: 'c', id: 'c-step', name: 'Tonight · step 1 of 4', note: 'One task at a time on the real screen. The coach sits over the bar; the control it names stays lit and the other goes quiet.',
    flags: ['The coach card’s words', '“Walk-through · made-up table”', '“Skip”'],
    html: push({ title: 'Tonight', trailing: topPill('3h 16m'), sub: '<b>Walk-through</b> · made-up table', extra: hero,
      body: [label('Still playing · 5'), card(playing.slice(0, 3).map(([name, amount]) => row({ name, amount })).concat(row({ name: 'Tomáš', meta: 'out of chips', amount: '$500' }))),
        coach(1, 'Tomáš is out of chips', 'He wants another $500. Tap Rebuy and pick his name. Money in is written down the moment it happens.', quiet('Skip the walk-through'))],
      bar: barSplit('Rebuy', { label: 'Bill', icon: 'receipt' }, { primaryIcon: 'plus', secondaryDead: true }) }) },
  { c: 'c', id: 'c-done', name: 'Who pays whom · step 4 of 4', note: 'The last step hands over. The bar, which is always the action, becomes the real one.',
    flags: ['The coach card’s words', '“Walk through it again”', '“Start a real session”'],
    html: push({ title: 'Who pays whom', sub: 'Walk-through · 5 transfers',
      body: [card(transfers.map(transfer)),
        coach(4, 'That is a whole night', 'Money in, money out, the count, and who pays whom. This table is gone the moment you leave.', quiet('Walk through it again', { icon: 'restart' }))],
      bar: bar('Start a real session') }) },
];

/* ── index.html: every phone, light above dark ────────────────────────── */

const strip = (cls) => CONCEPTS.map((c) => `<section class="${cls}" style="padding:18px;background:${cls ? '#10131A' : '#F4F5F7'}"><h2 style="font:700 18px Inter,sans-serif;margin:0 0 4px;color:${cls ? '#fff' : '#141A2A'}">${esc(c.title)}</h2><p style="font:400 13px Inter,sans-serif;margin:0 0 12px;color:#8a90a0">${esc(c.line)}</p><div style="display:flex;gap:18px;flex-wrap:wrap">${SCREENS.filter((s) => s.c === c.id).map((s) => `<figure style="margin:0;width:330px"><div>${s.html}</div><figcaption style="font:400 12.5px/1.4 Inter,sans-serif;color:#8a90a0;padding:8px 4px"><b>${esc(s.name)}</b><br>${esc(s.note)}</figcaption></figure>`).join('')}</div></section>`).join('');
writeFileSync(join(here, 'index.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Demo night — concepts</title><link rel="stylesheet" href="${FONTS}"><style>body{margin:0}${CSS}</style>${strip('')}${strip('dark')}</html>\n`);
console.log('wrote index.html', SCREENS.length, 'phones');

/* ── the canvas: one artboard a phone, one row a concept ──────────────── */
const at = process.argv.indexOf('--canvas');
if (at > 0) {
  const root = join(process.argv[at + 1], 'project');
  mkdirSync(root, { recursive: true });
  const W = 330, H = 760, GAP = 80, ROW = H + 640;
  if (/\{\{|\}\}/.test(SCREENS.map((s) => s.html).join(''))) throw new Error('a phone holds a template hole');
  const css = CSS.replace(/\}\}/g, '} }');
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
  CONCEPTS.forEach((c, r) => {
    const y = r * ROW;
    notes[`t-${c.id}`] = { x: 0, y: y - 260, text: c.title, kind: 'title1', maxW: 3 * (W + GAP) - GAP };
    SCREENS.filter((s) => s.c === c.id).forEach((s, i) => {
      const name = s.id === 'a-home' ? 'Main.dc.html' : `${s.id}.dc.html`;
      writeFileSync(join(root, name), file(s));
      boards[name] = { x: i * (W + GAP), y, w: W, h: H, title: s.name, radius: 46 };
      order.push(name);
      notes[`n-${s.id}`] = { x: i * (W + GAP), y: y + H + 40, w: W, text: `${s.note}\n\nNew words, draft: ${s.flags.join('; ')}.`, size: 's' };
    });
    notes[`c-${c.id}`] = { x: 3 * (W + GAP), y, w: 330, text: c.line, fill: ['gray', 'blue', 'green'][r] };
  });
  writeFileSync(join(root, 'canvas.json'), JSON.stringify({ v: 3, createdOnFiles: { v: 1, at: new Date().toISOString() }, title: 'Demo night — concepts', launch: { view: 'canvas' }, pages: [], boards, order, notes, designSystems: [] }, null, 1));
  console.log('wrote canvas', root, order.length, 'artboards');
}
