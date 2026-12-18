/**
 * The game-end audit board: the last two real nights photographed through the
 * ending flow, what each screen repeats, and the flow with the repeats taken out.
 *
 *   node design/explorations/game-end-audit/build.mjs <root>    # writes <root>/project/*
 *
 * Every figure is the engine's (`figures.json`, from `nights.ts`). The
 * photographs are the built app on those nights (`shots/`, from `shoot.mjs`).
 * The proposed phones are drawn; every word on them that the app does not
 * already have is in that phone's DRAFT list.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = process.argv[2];
if (!root) throw new Error('usage: build.mjs <root>');
const A = JSON.parse(readFileSync(join(here, 'assets.json'), 'utf8'));
const F = JSON.parse(readFileSync(join(here, 'figures.json'), 'utf8'));
const N12 = F.find((n) => n.key === 'dec12');
const N15 = F.find((n) => n.key === 'dec15');
const out = join(root, 'project');
mkdirSync(out, { recursive: true });

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const num = (n) => Math.abs(n).toLocaleString('en-US');
const sgn = (n, c = '') => (n > 0 ? '+' : n < 0 ? '−' : '') + c + num(n);

/* ── the board's look: paper, ink, one accent for a repeat and one for a fix ── */
const INK = '#16181C', MUTED = '#5B6068', LINE = '#E3E1DA', PAPER = '#F7F6F2', CARD = '#FFFFFF';
const REP = '#C2410C';   /* a repeat: said before, on this screen or an earlier one */
const FIX = '#1D4ED8';   /* the proposal */
const GAP = '#7C3AED';   /* money nobody sees */

const page = (title, w, h, body) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800&amp;display=swap" rel="stylesheet">
<style>
body{margin:0}
a{color:${FIX}}a:hover{color:#1E3A8A}
</style>
</helmet>
<div style="width: ${w}px; min-height: ${h}px; box-sizing: border-box; padding: 48px 56px; background: ${PAPER}; color: ${INK}; font-family: Figtree, Inter, system-ui, sans-serif; display: flex; flex-direction: column; gap: 28px">
${body}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${w},"height":${h}}}'>
class Component extends DCLogic {
renderVals() { return {}; }
}
</script>
</body>
</html>
`;

const head = (eyebrow, title, lede) => `<div style="display: flex; flex-direction: column; gap: 10px; max-width: 1100px">
<div style="font-size: 13px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: ${MUTED}">${esc(eyebrow)}</div>
<h1 style="margin: 0; font-size: 40px; line-height: 1.1; font-weight: 800; letter-spacing: -0.01em">${esc(title)}</h1>
${lede ? `<p style="margin: 0; font-size: 18px; line-height: 1.5; color: ${MUTED}">${lede}</p>` : ''}
</div>`;

const tag = (kind, text) => {
  const c = { rep: REP, fix: FIX, gap: GAP, keep: '#15803D' }[kind];
  return `<span style="display: inline-block; align-self: flex-start; font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: ${c}; border: 1.5px solid ${c}; border-radius: 999px; padding: 2px 8px; white-space: nowrap">${esc(text)}</span>`;
};

/* A photographed phone, 393 × 852 drawn at 300 wide, with numbered dots at y (in the phone's own 852). */
const PW = 300, PH = Math.round(852 * PW / 393);
const phone = (src, caption, dots = []) => `<figure style="margin: 0; display: flex; flex-direction: column; gap: 10px; width: ${PW + 36}px; flex: none">
<div style="position: relative; width: ${PW + 36}px; height: ${PH}px">
<div style="width: ${PW}px; height: ${PH}px; border-radius: 28px; overflow: hidden; box-shadow: 0 0 0 1px rgba(0,0,0,0.08), 0 12px 32px rgba(0,0,0,0.14); background: #0E1013">
<img src="${src}" alt="${esc(caption)}" style="width: ${PW}px; height: ${PH}px; display: block">
</div>
${dots.map(([n, y, kind = 'rep']) => `<div aria-hidden="true" style="position: absolute; left: ${PW + 8}px; top: ${Math.round(y * PW / 393) - 13}px; width: 26px; height: 26px; border-radius: 50%; background: ${{ rep: REP, gap: GAP, fix: FIX }[kind]}; color: #fff; font-size: 13px; font-weight: 800; display: flex; align-items: center; justify-content: center"><span style="position: absolute; right: 26px; top: 12px; width: 10px; height: 2px; background: ${{ rep: REP, gap: GAP, fix: FIX }[kind]}"></span>${n}</div>`).join('\n')}
</div>
<figcaption style="font-size: 14px; color: ${MUTED}; line-height: 1.35">${esc(caption)}</figcaption>
</figure>`;

const callouts = (items) => `<ol style="margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 14px; width: 380px; flex: none">
${items.map(([n, kind, title, body]) => `<li style="display: flex; gap: 12px; align-items: flex-start">
<span aria-hidden="true" style="flex: none; width: 26px; height: 26px; border-radius: 50%; background: ${{ rep: REP, gap: GAP, fix: FIX, keep: '#15803D' }[kind]}; color: #fff; font-size: 13px; font-weight: 800; display: flex; align-items: center; justify-content: center">${n}</span>
<div style="display: flex; flex-direction: column; gap: 4px"><div style="font-size: 16px; font-weight: 700; line-height: 1.3">${title}</div><div style="font-size: 14px; line-height: 1.5; color: ${MUTED}">${body}</div></div>
</li>`).join('\n')}
</ol>`;

const screenBoard = (eyebrow, title, lede, phones, items) => {
  const w = 112 + phones.length * (PW + 36 + 28) + 380 + 20;
  return [w, page(title, w, 920, `${head(eyebrow, title, lede)}
<div style="display: flex; gap: 28px; align-items: flex-start">
${phones.join('\n')}
<div style="width: 20px"></div>
${callouts(items)}
</div>`)];
};

/* ── the drawn phone: the app's dark look, for the proposal ─────────────── */
const D = { top: '#0B0C0E', sheet: '#15171B', card: '#1E2126', text: '#F3F4F6', muted: '#9BA1A9', win: '#5BD08A', line: '#2A2E34', pill: '#2A2E34' };
const dRow = (name, sub, fig, figColor = D.text, terms = '') => `<div style="display: flex; justify-content: space-between; align-items: flex-start; padding: 9px 14px; gap: 8px">
<div style="display: flex; flex-direction: column; gap: 2px; min-width: 0"><span style="font-size: 16px; font-weight: 600">${esc(name)}</span>${sub ? `<span style="font-size: 12px; color: ${D.muted}">${esc(sub)}</span>` : ''}</div>
<div style="display: flex; flex-direction: column; align-items: flex-end; gap: 2px; flex: none"><span style="font-size: 17px; font-weight: 700; color: ${figColor}">${esc(fig)}</span>${terms ? `<span style="font-size: 12px; color: ${D.muted}">${esc(terms)}</span>` : ''}</div>
</div>`;
const dCard = (inner) => `<div style="background: ${D.card}; border-radius: 14px; padding: 4px 0">${inner}</div>`;
const dLabel = (t, right = '') => `<div style="display: flex; justify-content: space-between; font-size: 11px; font-weight: 700; letter-spacing: 0.12em; color: ${D.muted}; padding: 0 4px; text-transform: uppercase"><span>${esc(t)}</span><span>${esc(right)}</span></div>`;
const dPill = (t) => `<span style="white-space: nowrap; font-size: 12px; font-weight: 600; background: ${D.pill}; color: ${D.text}; border-radius: 999px; padding: 4px 10px">✎ ${esc(t)}</span>`;
const drawn = (title, step, body, bar) => `<div style="width: ${PW + 30}px; height: 760px; flex: none; border-radius: 34px; overflow: hidden; background: ${D.top}; color: ${D.text}; font-family: Figtree, Inter, system-ui, sans-serif; display: flex; flex-direction: column; box-shadow: 0 0 0 1px rgba(0,0,0,0.08), 0 12px 32px rgba(0,0,0,0.14)">
<div style="display: flex; justify-content: space-between; align-items: center; padding: 22px 18px 14px"><span style="font-size: 22px; font-weight: 700">‹&#160; ${esc(title)}</span><span style="font-size: 13px; color: ${D.muted}">${esc(step)}</span></div>
<div style="flex: 1; overflow: hidden; background: ${D.sheet}; border-radius: 22px 22px 0 0; padding: 14px 12px; display: flex; flex-direction: column; gap: 10px">${body}</div>
<div style="height: 58px; flex: none; display: flex; align-items: center; justify-content: center; font-size: 18px; font-weight: 700; background: ${D.top}">${esc(bar)}</div>
</div>`;
const drafts = (list) => list.length ? `<div style="display: flex; flex-direction: column; gap: 6px; width: ${PW + 30}px">${tag('fix', 'Draft words')}${list.map((s) => `<div style="font-size: 13px; color: ${MUTED}; line-height: 1.4">“${esc(s)}”</div>`).join('')}</div>` : '';

const P = (n) => N12.players.find((p) => p.name === n);
const charge = (night, rule, who) => night.deductions.find((d) => d.rule === rule)?.charges.find((c) => c.playerId === who)?.amount ?? 0;

/* ═══ 1 · Main: the two nights and what the audit found ═══════════════════ */
const nightCard = (n, note) => {
  const winners = n.players.filter((p) => p.final > 0).length;
  const inPlay = n.players.reduce((a, p) => a + p.boughtIn, 0);
  return `<div style="flex: 1; background: ${CARD}; border: 1px solid ${LINE}; border-radius: 18px; padding: 24px 26px; display: flex; flex-direction: column; gap: 14px">
<div style="display: flex; justify-content: space-between; align-items: baseline"><span style="font-size: 24px; font-weight: 800">${esc(n.label)}</span><span style="font-size: 15px; color: ${MUTED}">${esc(n.stakes)} · ${esc(n.started)}–${esc(n.ended)}</span></div>
<div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px">
${[['In play', n.currency + num(inPlay)], ['Players', `${n.players.length} · ${winners} up`], ['Buy-ins', String(n.buyins)], ['Off the table', n.currency + num(n.totalOffTable)]].map(([k, v]) => `<div style="display: flex; flex-direction: column; gap: 4px"><span style="font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: ${MUTED}">${k}</span><span style="font-size: 22px; font-weight: 700">${esc(v)}</span></div>`).join('')}
</div>
<div style="font-size: 15px; line-height: 1.5; color: ${MUTED}">${note}</div>
<div style="font-size: 14px; color: ${MUTED}">${n.transfers.length} transfers · re-settled through <code>packages/core</code>: ${n.matchesStored ? 'identical to what the server froze' : 'DIFFERS from the server'}</div>
</div>`;
};

const finding = (n, kind, title, body) => `<div style="background: ${CARD}; border: 1px solid ${LINE}; border-radius: 16px; padding: 20px 22px; display: flex; flex-direction: column; gap: 8px">
<div style="display: flex; gap: 10px; align-items: center"><span style="font-size: 22px; font-weight: 800; color: ${{ rep: REP, gap: GAP, fix: FIX }[kind]}">${n}</span><span style="font-size: 17px; font-weight: 700; line-height: 1.3">${title}</span></div>
<div style="font-size: 14px; line-height: 1.5; color: ${MUTED}">${body}</div>
</div>`;

const FINDINGS = [
  ['1', 'rep', 'Settle up is a step with nothing left on it', `With transfers hidden (owner, 4 Dec), E4 holds a rounding row and the same <i>Change a rule</i> button E3 has. On 15 Dec it is one row and a button. A whole screen and a tap stand between the deductions and <i>Close the session</i>.`],
  ['2', 'rep', 'The same results, four screens running', `Each player's game result is on Count up, under the name on Deductions' preview, under the name on the settled night, and the headline of <i>On table</i>. On 15 Dec nothing came off, so all eight figures are identical on every one of them.`],
  ['3', 'rep', 'The rounding row is on every screen of the flow', `<i>Rounding · nearest $10</i> is on Count up, Deductions, Settle up and the settled night in all three views. On 12 Dec it moved nobody (the engine's biggest move: $0). Count up is where it is set; the settled night is the record.`],
  ['4', 'rep', 'Deductions says each rule’s total three times', `$1,400 on the Kitchen &amp; drinks card (which already says <i>Vahicka fronted $1,400</i>), again in <i>$1,400 back to Vahicka · $2,310 back to Vahicka</i>, and again under THE BILL. One person, named twice in one line.`],
  ['5', 'rep', 'Two ways to the rules, twice', `<i>Change</i> on each rule card and <i>Change a rule and look again</i> under them, then the same button again on Settle up. Already finding 11 of the September audit; still there.`],
  ['6', 'fix', 'One player, two different breakdowns', `Vahicka on Deductions' preview: <b>+2,600 · +1,240 · −260</b>. The same night settled one tap later: <b>+2,600 · −160 +1,400 · −260</b>. Same net (+$3,580), different terms — the bill netted on one screen and not on the other.`],
  ['7', 'gap', '₾1,200 of food that nobody is paid back for', `15 Dec: Vahicka fronted ₾1,200, recorded as a spend. The night had no bill rule, so nothing comes off and Vahicka is not repaid — by design (<i>“Whoever paid, paid”</i>). Deductions lists the spend and says <i>Nothing comes off tonight</i>; the settled night never mentions it. Nobody is told what that means.`],
  ['8', 'rep', 'Small repeats', `A spend with no note prints its amount as its name: <i>₾1,200 · Vahicka fronted it · ₾1,200</i>. <i>Rounding · off</i> says <i>to the dollar</i> on a lari night. <i>Ended · 11:19 · same night</i> on Count up and in every view of the settled night.`],
];

const [mainW, mainHtml] = [1440, page('Game end audit', 1440, 1500, `${head('Game end · UX audit · 18 December 2026', 'The last two real nights, played through the ending flow', `The 12 and 15 December games, read from the live project, re-settled through <code>packages/core</code> and loaded into the built app. Every phone on this board is a photograph of that app on that night; every figure is the engine's. Below: what the host sees between <i>End this poker night</i> and the settled night, what is said more than once, and the flow with the repeats taken out.`)}
<div style="display: flex; gap: 24px">
${nightCard(N15, 'The last game. No money rules, no rounding — and a ₾1,200 food spend fronted by Vahicka that no rule shares.')}
${nightCard(N12, 'The one before. Kitchen &amp; drinks split by size of win, a 10% piggy bank, rounding to $10. Vahicka fronted the food and holds the piggy bank.')}
</div>
<div style="display: flex; gap: 40px; align-items: stretch; background: ${CARD}; border: 1px solid ${LINE}; border-radius: 18px; padding: 24px 28px">
<div style="display: flex; flex-direction: column; gap: 6px; flex: 1"><span style="font-size: 13px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: ${MUTED}">Today</span><span style="font-size: 26px; font-weight: 800">Count up → Deductions → Settle up → settled</span><span style="font-size: 15px; color: ${MUTED}">3 steps · 3 bar taps after the last count · 4 places to change a rule · rounding row on 4 screens</span></div>
<div style="display: flex; flex-direction: column; gap: 6px; flex: 1"><span style="font-size: 13px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: ${FIX}">Proposed</span><span style="font-size: 26px; font-weight: 800">Count up → Deductions → settled</span><span style="font-size: 15px; color: ${MUTED}">2 steps · 2 bar taps · one way to each rule · rounding where it is set and where it is kept</span></div>
</div>
<div style="display: flex; gap: 16px; align-items: center">${tag('rep', 'Repeat')}<span style="font-size: 14px; color: ${MUTED}">said before, here or a screen earlier</span>${tag('fix', 'Fix')}<span style="font-size: 14px; color: ${MUTED}">disagrees with itself</span>${tag('gap', 'Gap')}<span style="font-size: 14px; color: ${MUTED}">money on the record that no screen explains</span></div>
<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px">
${FINDINGS.map((f) => finding(...f)).join('\n')}
</div>
<p style="margin: 0; font-size: 14px; color: ${MUTED}; line-height: 1.5">Not checked on a phone: these are the web build at 393 × 852. The settled night's title and clock (<i>Fri 18 Dec · 01:04 → 11:19</i>) are the replay's, not the night's: the seed plays a night back so it ends now. Every new word on the proposed phones is a draft and listed under the phone.</p>`)];

/* ═══ 2 · The repeat map ══════════════════════════════════════════════════ */
const COLS = ['Count up', 'Deductions', 'Settle up', 'Settled · detailed', 'Settled · grouped', 'Settled · on table'];
/* o: where it is decided or first stated. x: said again. ·: absent. */
const ROWS = [
  ['Each player’s game result', 'Levani +18,500', ['o', 'x', '·', 'x', '·', 'x']],
  ['Each player’s net', 'Levani +$15,530', ['·', 'o', '·', 'x', 'x', '·']],
  ['The terms under the name', '−1,120 −1,850', ['·', 'o', '·', 'x', '·', '·']],
  ['Chips in and out per player', '↓ −2,500 ↑ +21,000', ['o', '·', '·', '·', 'x', 'x']],
  ['Each rule\'s total', 'Kitchen &amp; drinks $1,400', ['·', 'o x x', '·', 'x', 'x', '·']],
  ['Where the money goes', '$1,400 back to Vahicka', ['·', 'o x', 'x', 'x', 'x', '·']],
  ['What came off in all', '$3,710', ['·', '·', '·', 'o', 'x', 'x']],
  ['In play / balanced', '$39,000', ['o', '·', '·', '·', '·', 'x']],
  ['Rounding row', 'nearest $10 · moved $0', ['o', 'x', 'x', 'x', 'x', '·']],
  ['Ended row', 'Ended · 11:19', ['o', '·', '·', 'x', 'x', 'x']],
  ['A way to change a rule', 'Change · Change a rule…', ['·', 'o x x', 'x', '·', '·', '·']],
];
const cell = (v) => {
  if (v === '·') return `<td style="text-align: center; color: #C9C6BD; font-size: 18px; padding: 12px">·</td>`;
  const marks = v.split(' ').map((m) => m === 'o'
    ? `<span title="decided here" style="display: inline-block; width: 18px; height: 18px; border-radius: 50%; background: ${INK}"></span>`
    : `<span title="said again" style="display: inline-block; width: 18px; height: 18px; border-radius: 50%; border: 3px solid ${REP}; box-sizing: border-box"></span>`).join(' ');
  return `<td style="text-align: center; padding: 12px; white-space: nowrap">${marks}</td>`;
};
const repeats = ROWS.map(([, , cells]) => cells.join(' ').split(' ').filter((m) => m === 'x').length);
const [mapW, mapHtml] = [1440, page('The repeat map', 1440, 1000, `${head('What each screen repeats · 12 December', 'The repeat map', `Read off the photographs. A filled dot is where a figure is decided or first stated; a ring is the same thing printed again. ${repeats.reduce((a, b) => a + b, 0)} rings across six screens.`)}
<table style="border-collapse: collapse; background: ${CARD}; border: 1px solid ${LINE}; border-radius: 16px; overflow: hidden; font-size: 15px">
<thead><tr style="background: #EFEDE6"><th scope="col" style="text-align: left; padding: 14px 18px; font-size: 13px; letter-spacing: 0.06em; text-transform: uppercase; color: ${MUTED}">What</th><th scope="col" style="text-align: left; padding: 14px 12px; font-size: 13px; letter-spacing: 0.06em; text-transform: uppercase; color: ${MUTED}">On 12 Dec</th>${COLS.map((c) => `<th scope="col" style="padding: 14px 12px; font-size: 13px; letter-spacing: 0.04em; color: ${MUTED}">${c}</th>`).join('')}<th scope="col" style="padding: 14px 12px; font-size: 13px; color: ${REP}">Repeats</th></tr></thead>
<tbody>
${ROWS.map(([what, eg, cells], i) => `<tr style="border-top: 1px solid ${LINE}"><th scope="row" style="text-align: left; padding: 12px 18px; font-weight: 700">${what}</th><td style="padding: 12px; color: ${MUTED}; white-space: nowrap">${eg}</td>${cells.map(cell).join('')}<td style="text-align: center; font-weight: 800; color: ${REP}">${repeats[i] || ''}</td></tr>`).join('\n')}
</tbody>
</table>
<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px">
${finding('Keep', 'fix', 'The game result on three screens', 'Count up states it, Deductions shows it becoming the net, the settled night keeps it. Three jobs. The fourth (On table\'s headline) is a view the host chose.')}
${finding('Cut', 'rep', 'Settle up, and what only it repeats', 'Its two rows are rings in two rows of this table. Nothing in its column is a filled dot.')}
${finding('Cut', 'rep', 'Rings inside one screen', 'Deductions rings itself four times: each rule\'s total twice more, where the money goes once more, and a second way to every rule.')}
</div>`)];

/* ═══ 3 · The photographs ═══════════════════════════════════════════════ */
const boards = [];
boards.push(['Dec12-CountUp.dc.html', ...screenBoard('12 December · step 1 of 3', 'Count up, balanced', 'Six stacks counted, $39,000 in and out. This screen owns the count and the rounding.', [
  phone(A['dec12-05'], 'Count up · every stack counted', [[1, 208, 'rep'], [2, 560], [3, 608]]),
], [
  [1, 'keep', 'The game result is born here', 'Levani +$18,500 from $2,500 in and $21,000 counted. Right place for it.'],
  [2, 'keep', 'Rounding · nearest $10', 'Set here; E2 owns the step. This is the one place it belongs before the record.'],
  [3, 'keep', 'Ended · 11:19', 'The end time is edited here. The settled night prints it again — fine, it is the record.'],
])]);
boards.push(['Dec12-Deductions.dc.html', ...screenBoard('12 December · step 2 of 3', 'Deductions, top to bottom', 'Three frames of one screen. What comes off, and everyone after it.', [
  phone(A['dec12-06a'], 'Top: Everyone after deductions', [[1, 155], [6, 250, 'fix'], [2, 600], [3, 660]]),
  phone(A['dec12-06b'], 'Middle: the two rules', [[3, 147], [3, 210]]),
  phone(A['dec12-06c'], 'Foot: the bill, again', [[3, 515], [3, 565], [4, 710]]),
], [
  [1, 'rep', 'Game result again, under the name', '+18.5k under Levani. Count up said +$18,500 one tap ago.'],
  [2, 'rep', 'Rounding row, second screen of four', 'It moved nobody tonight.'],
  [3, 'rep', '$1,400 four times on one screen', 'The rule card, its own sentence <i>Vahicka fronted $1,400</i>, the line <i>$1,400 back to Vahicka · $2,310 back to Vahicka</i>, then THE BILL $1,400 and the Food row $1,400.'],
  [4, 'rep', 'Change a rule and look again', 'Each rule card already has <i>Change</i>. Settle up has this button too.'],
  [6, 'fix', 'Vahicka: +1,240 here, −160 +1,400 there', 'The preview nets the bill share against the bill fronted. The settled night keeps them apart (the game-end cut: two terms, never netted).'],
])]);
boards.push(['Dec12-SettleUp.dc.html', ...screenBoard('12 December · step 3 of 3', 'Settle up', 'With the transfer list hidden, this is what is left between Deductions and the close.', [
  phone(A['dec12-07'], 'Settle up · the whole screen', [[1, 104], [2, 150], [3, 227]]),
], [
  [1, 'rep', 'The piggy bank is set aside for the group', 'Deductions said <i>$2,310 back to Vahicka</i> and drew the piggy bank card one tap ago.'],
  [2, 'rep', 'Rounding row, third screen of four', ''],
  [3, 'rep', 'Change a rule and look again, again', 'Same words, same destination as Deductions\' button.'],
])]);
boards.push(['Dec12-Settled.dc.html', ...screenBoard('12 December · the record', 'The night, settled — three views', 'One list read three ways. The block under it changes with the view.', [
  phone(A['dec12-08'], 'Final, detailed', [[1, 168], [6, 273, 'fix'], [2, 593], [3, 692], [4, 746]]),
  phone(A['dec12-09g'], 'Final, grouped', [[2, 563], [3, 661]]),
  phone(A['dec12-09t'], 'On table', [[1, 168], [5, 800]]),
], [
  [1, 'rep', 'The game result, fourth screen', 'Under the name on Detailed, the headline on On table.'],
  [2, 'keep', 'DEDUCTIONS $3,710', 'The only place the total is stated. Keep.'],
  [3, 'rep', 'Rounding row, fourth screen', 'Right here — this is the record. The ones before it are what to cut.'],
  [4, 'keep', 'Ended · 11:19', 'The record. Keep.'],
  [5, 'rep', 'See the final result', 'A footer on one view of three, that switches the view the dropdown above already switches.'],
  [6, 'fix', 'Vahicka −160 +1,400 −260', 'Not the +1,240 the preview showed. Pick one decomposition for both.'],
])]);
boards.push(['Dec15-CountUp.dc.html', ...screenBoard('15 December · step 1 of 3', 'Count up, balanced', 'Eight stacks, ₾53,000 in and out, no rules on the night.', [
  phone(A['dec15-05a'], 'Count up · every stack counted', [[1, 234]]),
], [
  [1, 'keep', 'Eight results', 'Andro +₾13,600 … Rati −₾11,700. With nothing coming off, these are already the final figures — and the next three screens print them again unchanged.'],
])]);
boards.push(['Dec15-Deductions.dc.html', ...screenBoard('15 December · step 2 of 3', 'Deductions, when nothing comes off', 'The preview is Count up\'s list again, and the one spend on the night goes unexplained.', [
  phone(A['dec15-06a'], 'Top: the same eight figures', [[1, 110], [2, 656], [7, 714, 'gap']]),
  phone(A['dec15-06b'], 'Foot: the bill', [[7, 514, 'gap'], [8, 565]]),
], [
  [1, 'rep', 'Everyone after deductions = Count up', 'Nothing came off, so every figure is the one Count up showed.'],
  [2, 'rep', 'Rounding · off · to the dollar', 'On a lari night. The word is hard-coded (<code>roundingRowValue</code>).'],
  [7, 'gap', 'Nothing comes off tonight — and ₾1,200 of food', 'Vahicka fronted it. No rule shares it, so Vahicka is not repaid. The screen lists the spend and says nothing about what that means for Vahicka.'],
  [8, 'rep', '₾1,200 · Vahicka fronted it · ₾1,200', 'A spend with no note uses its amount as its name.'],
])]);
boards.push(['Dec15-SettleUp.dc.html', ...screenBoard('15 December · step 3 of 3', 'Settle up', 'The whole screen.', [
  phone(A['dec15-07'], 'Settle up · one row and a button', [[1, 113], [2, 188]]),
], [
  [1, 'rep', 'Rounding · off', 'Third time.'],
  [2, 'rep', 'Change a rule and look again', 'Second time. There is nothing else on the screen.'],
])]);
boards.push(['Dec15-Settled.dc.html', ...screenBoard('15 December · the record', 'The night, settled', 'Each row says its figure twice: the net, and under it the one term it is made of.', [
  phone(A['dec15-08'], 'Final, detailed', [[1, 168], [7, 698, 'gap']]),
  phone(A['dec15-09t'], 'On table', [[2, 168], [3, 800]]),
], [
  [1, 'rep', '+₾13,600 over +13,600', 'When game result and net are the same, the terms line is the figure again.'],
  [7, 'gap', 'No word of the ₾1,200', 'The record of the night has no line for the food Vahicka paid for.'],
  [2, 'rep', 'The same eight figures, sixth time', 'Count up, Deductions\' preview, Detailed, Grouped, On table.'],
  [3, 'rep', 'See the final result', 'Footer on one view of three.'],
])]);

/* ═══ 4 · The proposal, drawn on the same two nights ════════════════════ */
/* The terms are the engine's caption — what the settled night prints — not a sum done here. */
const t12 = (n) => {
  const f = N12.formula[0][1].find((r) => r.player.playerId === n);
  return f.caption.filter((c) => c.kind !== 'game').map((c) => (c.amount > 0 ? '+' : '−') + num(c.amount)).join(' ');
};
const ruleCard = (title, total, sentence, rows, extra = '') => dCard(`<div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 14px 4px; gap: 8px"><span style="font-size: 15px; font-weight: 700; line-height: 1.25">${esc(title)}</span><span style="display: flex; gap: 8px; align-items: center; flex: none">${dPill('Change')}<span style="font-size: 17px; font-weight: 700">${esc(total)}</span></span></div>
<div style="font-size: 12px; color: ${D.muted}; padding: 0 14px 4px; line-height: 1.4">${esc(sentence)}</div>
${rows.map(([nm, sub, fig]) => dRow(nm, sub, fig)).join('')}${extra}`);
const p12 = drawn('Deductions', '2 of 2', `
${ruleCard('Kitchen & drinks', '$1,400', 'Split between the winners, by the size of each win · Vahicka fronted $1,400.', [['Levani', 'share of the bill', '$1,120'], ['Vahicka', 'share of the bill', '$160'], ['Oto', 'share of the bill', '$120']], `<div style="display: flex; justify-content: space-between; padding: 6px 14px 8px; font-size: 12px; color: ${D.muted}; border-top: 1px solid ${D.line}; margin-top: 4px"><span>11:01 · Food</span><span>Vahicka fronted it</span></div>`)}
${ruleCard('Group piggy bank · 10%', '$2,310', 'Held by Vahicka.', [['Levani', '10% of 18,500', '$1,850'], ['Vahicka', '10% of 2,600', '$260'], ['Oto', '10% of 2,000', '$200']])}
`, 'Close the session');
const p12b = drawn('Deductions', '2 of 2', `
<div style="font-size: 12px; color: ${D.muted}; padding: 0 4px">… the two rule cards, above</div>
${dLabel('Everyone after deductions', 'preview')}
${dCard(['Levani', 'Vahicka', 'Oto'].map((n) => dRow(n, sgn(P(n).gross), sgn(P(n).final, '$'), D.win, t12(n))).join('') + ['Rati', 'Shono', 'Andro'].map((n) => dRow(n, '', sgn(P(n).final, '$'))).join(''))}

<div style="font-size: 13px; color: ${D.muted}; padding: 4px; line-height: 1.45">Provisional until you settle. Tap any figure above to change it.</div>
`, 'Close the session');

const p15 = drawn('Deductions', '2 of 2', `
${dLabel('Nothing comes off tonight')}
${dCard(`<div style="display: flex; justify-content: space-between; padding: 10px 14px 2px"><span style="font-size: 16px; font-weight: 700">Food</span><span style="font-size: 17px; font-weight: 700">₾1,200</span></div>
<div style="font-size: 12px; color: ${D.muted}; padding: 0 14px 8px">11:06 · Vahicka fronted it</div>
<div style="margin: 0 10px 10px; padding: 10px 12px; border-radius: 10px; background: #2B2433; font-size: 13px; line-height: 1.45">No rule shares this spend, so nobody pays Vahicka back for it.</div>
<div style="display: flex; gap: 8px; padding: 0 10px 12px">${dPill('Share it as the bill')}</div>`)}
${dLabel('Everyone', 'as counted')}
${dCard(N15.players.slice().sort((a, b) => b.final - a.final).map((p) => dRow(p.name, '', sgn(p.final, '₾'), p.final > 0 ? D.win : D.text)).join(''))}
`, 'Close the session');

const s15 = drawn('Tue 15 Dec', '', `
<div style="display: flex; justify-content: space-between; font-size: 13px; color: ${D.muted}; padding: 0 4px"><span>14:14 → 22:59</span><span style="background: ${D.pill}; color: ${D.text}; border-radius: 999px; padding: 3px 10px; font-weight: 600">Final, detailed ⌄</span></div>
${dCard(N15.players.slice().sort((a, b) => b.final - a.final).map((p) => dRow(p.name, '', sgn(p.final, '₾'), p.final > 0 ? D.win : D.text)).join(''))}
${dLabel('Not shared', '₾1,200')}
${dCard(dRow('Food', 'Vahicka fronted it · no rule', '₾1,200'))}
${dCard(dRow('Ended · 22:59', '', 'same night', D.muted))}
`, '');

const [propW, propHtml] = [2100, page('The flow, without the repeats', 2100, 1280, `${head('Proposed · drawn on the same two nights', 'Count up → Deductions → settled', 'Settle up folds into Deductions, whose bar closes the night. Each rule is stated once, on its card, with the spend it pays for inside it. The rounding row stays where it is set (Count up) and where it is kept (the settled night). A night with nothing coming off says what happened to the money that was spent.')}
<div style="display: flex; gap: 40px; align-items: flex-start">
<div style="display: flex; flex-direction: column; gap: 14px">${tag('fix', '12 Dec · Deductions, step 2 of 2')}${p12}${drafts(['Held by Vahicka.'])}</div>
<div style="display: flex; flex-direction: column; gap: 14px">${tag('fix', '12 Dec · the same screen, scrolled')}${p12b}${drafts(['… the two rule cards, above (a board note, not a string)', 'Tap any figure above (was: below)'])}</div>
<div style="display: flex; flex-direction: column; gap: 14px">${tag('fix', '15 Dec · Deductions, step 2 of 2')}${p15}${drafts(['Nothing comes off tonight (exists) as a section label', 'No rule shares this spend, so nobody pays Vahicka back for it.', 'Share it as the bill', 'Everyone · as counted'])}</div>
<div style="display: flex; flex-direction: column; gap: 14px">${tag('fix', '15 Dec · the settled night')}${s15}${drafts(['Not shared', 'Vahicka fronted it · no rule'])}</div>
${callouts([
  ['A', 'fix', 'Settle up goes; Deductions closes the night', 'Its bar reads <i>Close the session</i>, step 2 of 2. While transfers stay hidden, E4 has nothing of its own. When they come back they belong to the settled night\'s <i>Who pays whom</i>, which already exists.'],
  ['B', 'fix', 'Rules before the result', 'The cards are the cause, the list is the effect: drawn in that order. Each total once; the spend line moves into the card it pays for; <i>$1,400 back to Vahicka</i> and THE BILL go.'],
  ['C', 'fix', 'One way to a rule', 'The <i>Change</i> pill on each card. <i>Change a rule and look again</i> goes from both screens; <i>Add a spend</i> moves into the bill card\'s menu.'],
  ['D', 'fix', 'One breakdown', 'Vahicka reads <b>−160 +1,400 −260</b> on the preview, exactly as on the settled night: <code>resultFormula().caption</code> on both.'],
  ['E', 'fix', 'Rounding: set, then kept', 'On Count up and the settled night only. Nowhere in between.'],
  ['F', 'gap', 'Money with no rule is said out loud', 'A spend nobody shares gets a line on Deductions and on the record, with one tap to share it before the close.'],
  ['G', 'fix', 'One figure when there is one figure', 'When game result and net are equal, the row has no terms line.'],
])}
</div>`)];

/* ═══ write the canvas ══════════════════════════════════════════════════ */
const files = [['Main.dc.html', mainW, 1500, mainHtml], ['RepeatMap.dc.html', mapW, 1000, mapHtml]];
for (const [f, w, html] of boards) files.push([f, w, 920, html]);
files.push(['Proposal.dc.html', propW, 1280, propHtml]);
for (const [f, , , html] of files) writeFileSync(join(out, f), html);

const layout = {}; const order = [];
const place = (f, x, y, w, h, title) => { layout[f] = { x, y, w, h, title }; order.push(f); };
const wOf = (f) => files.find((r) => r[0] === f)[1];
place('Main.dc.html', 0, 0, 1440, 1500, 'The audit');
place('RepeatMap.dc.html', 1520, 0, 1440, 1000, 'The repeat map');
place('Proposal.dc.html', 3040, 0, 2100, 1280, 'Proposed flow');
let x = 0;
for (const f of ['Dec15-CountUp.dc.html', 'Dec15-Deductions.dc.html', 'Dec15-SettleUp.dc.html', 'Dec15-Settled.dc.html']) { place(f, x, 1900, wOf(f), 920, f.replace('.dc.html', '')); x += wOf(f) + 80; }
x = 0;
for (const f of ['Dec12-CountUp.dc.html', 'Dec12-Deductions.dc.html', 'Dec12-SettleUp.dc.html', 'Dec12-Settled.dc.html']) { place(f, x, 3260, wOf(f), 920, f.replace('.dc.html', '')); x += wOf(f) + 80; }
const canvas = {
  v: 3, createdOnFiles: { v: 1, at: new Date().toISOString() }, title: 'Game end audit — the last two real nights',
  launch: { view: 'canvas' }, pages: [], boards: layout, order,
  notes: {
    t0: { x: 0, y: -300, text: 'Game end — the audit and the proposal', kind: 'title1', maxW: 5140 },
    t1: { x: 0, y: 1640, text: '15 December — the last game, as the app draws it', kind: 'title1', maxW: 5140 },
    t2: { x: 0, y: 3000, text: '12 December — the one before', kind: 'title1', maxW: 5140 },
  },
  designSystems: [],
};
writeFileSync(join(out, 'canvas.json'), JSON.stringify(canvas, null, 1));
console.log('wrote', files.length, 'artboards to', out);
