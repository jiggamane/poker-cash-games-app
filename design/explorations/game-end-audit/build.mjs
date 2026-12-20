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
${dCard(['Levani', 'Vahicka', 'Oto'].map((n) => dRow(n, sgn(P(n).gross), sgn(N12.formula[0][1].find((r) => r.player.playerId === n).net, '$'), D.win, t12(n))).join('') + ['Rati', 'Shono', 'Andro'].map((n) => dRow(n, '', sgn(N12.formula[0][1].find((r) => r.player.playerId === n).net, '$'))).join(''))}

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

/* ═══ 5 · v2, after the owner's comments of 18 December ══════════════════
 * Owner: "when we finish count up, we need to show the standing … then at the
 * next screen, once we enter the deductions, if they were not yet there, then
 * after adding them, we need to make sure we show the final scores with the
 * deductions in them and in the UI that we currently use in the app, meaning
 * with food icons and with piggy bank icons … whoever fronts this bill is
 * shown the plus and the minus figures for that bill … differentiate whether
 * we've already had or not the bills and the deductions."
 * The tray is ScoreBreakdown's: offTable on offTableWash, the `food` and
 * `piggy` glyphs from Icon.tsx, the fronter's share then what they get back. */
const T = { top: '#0E121A', sheet: '#171C27', card: '#212836', text: '#ECEEF2', muted: '#9AA2B1', win: '#5CCB93', line: 'rgba(255,255,255,0.07)', off: '#D9D3C4', wash: 'rgba(217,211,196,0.09)' };
const N15A = F.find((n) => n.key === 'dec15-added');
const G = {
  food: `<svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true" style="flex: none"><g stroke="${T.off}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 2.8v3.9M6.7 2.8v3.9M8.9 2.8v3.9"/><path d="M4.5 6.7a2.2 2.2 0 0 0 4.4 0"/><path d="M6.7 8.9V17.2"/><path d="M13.5 17.2V10.6c-1.3-.4-2-1.6-2-3.4 0-2.3 1-4 2.6-4.4v14.4"/></g></svg>`,
  piggy: `<svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true" style="flex: none"><g stroke="${T.off}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="7.1"/><circle cx="7.9" cy="7.9" r="1.35"/><circle cx="12.1" cy="12.1" r="1.35"/><path d="M13 7 7 13"/></g></svg>`,
};
const sg = (n) => (n > 0 ? '+' : '−') + num(n);
/* The tray, off the engine's caption: food = the bill's charge then, for whoever fronted it, what comes back; piggy = the kitty's charge. */
const tray = (night, who) => {
  const cap = night.formula[0][1].find((r) => r.player.playerId === who).caption;
  const amt = (key) => cap.find((c) => c.key === key)?.amount;
  const pairs = [];
  const bill = amt('bill-charge'), back = amt('bill-paid'), kitty = amt('kitty-charge');
  if (bill !== undefined || back !== undefined) pairs.push(`${G.food}<span>${[bill, back].filter((x) => x !== undefined).map(sg).join(' ')}</span>`);
  if (kitty !== undefined) pairs.push(`${G.piggy}<span>${sg(kitty)}</span>`);
  if (!pairs.length) return '';
  return `<span style="display: inline-flex; gap: 10px; align-items: center; background: ${T.wash}; color: ${T.off}; border-radius: 8px; padding: 3px 7px; font-size: 12px; font-variant-numeric: tabular-nums; white-space: nowrap">${pairs.map((x) => `<span style="display: inline-flex; gap: 4px; align-items: center">${x}</span>`).join('')}</span>`;
};
const cur = (night) => night.currency;
/* The row's figure is the engine's net — resultFormula().net, what the app prints — not finalPosition, which also counts the piggy bank its holder only keeps. */
const netOf = (night, who) => night.formula[0][1].find((r) => r.player.playerId === who).net;
const scoreRow = (night, p, { withTray = true, sub = 'game' } = {}) => {
  const net = netOf(night, p.name);
  const fig = sub === 'counted' ? p.gross : net;
  const subText = sub === 'counted' ? `counted ${cur(night)}${num(p.boughtIn + p.gross)}` : (net !== p.gross ? sg(p.gross) : '');
  const tr = withTray ? tray(night, p.name) : '';
  return `<div style="display: flex; justify-content: space-between; align-items: flex-start; padding: 8px 14px; gap: 8px; border-top: 1px solid ${T.line}">
<div style="display: flex; flex-direction: column; gap: 2px; min-width: 0"><span style="font-size: 15.5px; font-weight: 600">${esc(p.name)}</span>${subText ? `<span style="font-size: 12px; color: ${T.muted}; font-variant-numeric: tabular-nums">${esc(subText)}</span>` : ''}</div>
<div style="display: flex; flex-direction: column; align-items: flex-end; gap: 4px; flex: none"><span style="font-size: 17px; font-weight: 700; font-variant-numeric: tabular-nums; color: ${fig > 0 ? T.win : T.text}">${(fig > 0 ? '+' : fig < 0 ? '−' : '') + cur(night) + num(fig)}</span>${tr}</div>
</div>`;
};
const tCard = (inner, extra = '') => `<div style="background: ${T.card}; border-radius: 14px; overflow: hidden; ${extra}">${inner.replace(`border-top: 1px solid ${T.line}`, 'border-top: 0')}</div>`;
const tLabel = (l, r = '') => `<div style="display: flex; justify-content: space-between; font-size: 11px; font-weight: 700; letter-spacing: 0.12em; color: ${T.muted}; padding: 2px 4px 0; text-transform: uppercase"><span>${l}</span><span>${r}</span></div>`;
const tTerm = (l, r) => `<div style="display: flex; justify-content: space-between; padding: 11px 14px; border-top: 1px solid ${T.line}"><span style="font-size: 15px; font-weight: 600">${l}</span><span style="font-size: 13.5px; color: ${T.muted}">${r}</span></div>`;
const tPill = (t) => `<span style="white-space: nowrap; font-size: 12.5px; font-weight: 600; background: rgba(255,255,255,0.08); color: ${T.text}; border-radius: 999px; padding: 4px 10px">✎ ${esc(t)}</span>`;
const tButton = (t) => `<div style="border: 1.5px solid rgba(255,255,255,0.22); border-radius: 12px; padding: 11px; text-align: center; font-size: 15px; font-weight: 600">${esc(t)}</div>`;
const tNote = (t) => `<div style="margin: 0 10px 10px; padding: 10px 12px; border-radius: 10px; background: rgba(124,58,237,0.22); font-size: 13px; line-height: 1.45">${esc(t)}</div>`;
const sorted = (night) => night.players.slice().sort((a, b) => netOf(night, b.name) - netOf(night, a.name) || b.gross - a.gross);
const sortedGross = (night) => night.players.slice().sort((a, b) => b.gross - a.gross);
const phone2 = (title, step, top, body, bar) => `<div style="width: 340px; height: 740px; flex: none; border-radius: 34px; overflow: hidden; background: ${T.top}; color: ${T.text}; font-family: Figtree, Inter, system-ui, sans-serif; display: flex; flex-direction: column; box-shadow: 0 0 0 1px rgba(0,0,0,0.08), 0 12px 32px rgba(0,0,0,0.16)">
<div style="display: flex; justify-content: space-between; align-items: center; padding: 22px 18px 10px"><span style="font-size: 22px; font-weight: 700">‹&#160; ${esc(title)}</span><span style="font-size: 13px; color: ${T.muted}">${esc(step)}</span></div>
${top}
<div style="flex: 1; overflow: hidden; background: ${T.sheet}; border-radius: 22px 22px 0 0; padding: 14px 12px; display: flex; flex-direction: column; gap: 10px">${body}</div>
<div style="height: 60px; flex: none; display: flex; align-items: center; justify-content: center; font-size: 18px; font-weight: 700">${esc(bar)}</div>
</div>`;
const balancedTop = (night) => `<div style="display: flex; align-items: center; gap: 10px; padding: 0 18px 14px"><span style="width: 24px; height: 24px; border-radius: 50%; background: ${T.win}; color: ${T.top}; font-size: 15px; font-weight: 800; display: flex; align-items: center; justify-content: center">✓</span><span style="font-size: 22px; font-weight: 800; color: ${T.win}">Balanced</span><span style="font-size: 20px; font-weight: 700">${cur(night)}${num(night.players.reduce((a, p) => a + p.boughtIn, 0))}</span><span style="font-size: 13px; color: ${T.muted}">in play</span></div>`;

/* Count up, balanced: the standings. */
const standings = (night, rounding, ended) => phone2('Count up', '1 of 2', balancedTop(night), `
${tLabel(`Standings · ${night.players.length}`)}
${tCard(sortedGross(night).map((p) => scoreRow(night, p, { withTray: false, sub: 'counted' })).join(''))}
${tCard(tTerm('Rounding · ' + rounding[0], rounding[1]) + tTerm('Ended · ' + ended, 'same night'))}`, 'Next');

/* A rule card, as Deductions draws it today, with its spend inside it. */
const rule2 = (title, total, sentence, rows, spend = '') => tCard(`<div style="display: flex; justify-content: space-between; align-items: center; padding: 11px 14px 2px; gap: 8px"><span style="font-size: 15.5px; font-weight: 700; line-height: 1.25">${esc(title)}</span><span style="display: flex; gap: 8px; align-items: center; flex: none">${tPill('Change')}<span style="font-size: 17px; font-weight: 700">${esc(total)}</span></span></div>
<div style="font-size: 12px; color: ${T.muted}; padding: 2px 14px 6px; line-height: 1.4">${esc(sentence)}</div>
${rows.map(([n, sub, fig]) => `<div style="display: flex; justify-content: space-between; padding: 7px 14px; border-top: 1px solid ${T.line}"><span style="display: flex; flex-direction: column; gap: 1px"><span style="font-size: 15px; font-weight: 600">${esc(n)}</span><span style="font-size: 12px; color: ${T.muted}">${esc(sub)}</span></span><span style="font-size: 15.5px; font-weight: 700">${esc(fig)}</span></div>`).join('')}${spend}`);
const spendLine = (time, what, who) => `<div style="display: flex; justify-content: space-between; gap: 8px; padding: 9px 14px; border-top: 1px solid ${T.line}; font-size: 13px; color: ${T.muted}"><span style="display: flex; gap: 6px; align-items: center">${G.food}<span>${esc(time)} · ${esc(what)}</span></span><span>${esc(who)}</span></div>`;
const rulesFor = (night) => {
  const c = cur(night);
  const ch = (rule) => night.deductions.find((d) => d.rule === rule);
  const k = ch('kitchen'), p = ch('kitty');
  const name = (id) => id;
  const gross = (id) => night.players.find((x) => x.name === id).gross;
  return [
    rule2('Kitchen & drinks', c + num(k.total), `Split between the winners, by the size of each win · ${k.credits.map((x) => `${x.playerId} fronted ${c}${num(x.amount)}`).join(', ')}.`,
      k.charges.map((x) => [name(x.playerId), 'share of the bill', c + num(x.amount)]), spendLine(night.key === 'dec12' ? '11:01' : '11:06', night.key === 'dec12' ? 'Food' : 'Food', `${k.credits[0].playerId} fronted it`)),
    rule2('Group piggy bank · 10%', c + num(p.total), `Only the winners pay · ${p.credits[0].playerId} holds it.`,
      p.charges.map((x) => [name(x.playerId), `10% of ${num(gross(x.playerId))}`, c + num(x.amount)])),
  ].join('\n');
};
/* Deductions with something on it: final scores first, in the app's tray. */
const dedTop = (night) => phone2('Deductions', '2 of 2', '', `
${tLabel('Everyone after deductions', `${cur(night)}${num(night.totalOffTable)} off`)}
${tCard(sorted(night).map((p) => scoreRow(night, p)).join(''))}
<div style="font-size: 12.5px; color: ${T.muted}; padding: 0 4px; line-height: 1.45">Provisional until you settle. Tap any figure below to change it.</div>`, 'Close the session');
const dedFoot = (night) => phone2('Deductions', '2 of 2', '', `
${tLabel('Deductions', cur(night) + num(night.totalOffTable))}
${rulesFor(night)}
<div style="display: flex; gap: 8px">${tButton('+ Add a spend')}${tButton('+ Add a rule')}</div>`, 'Close the session');

/* Deductions with nothing on it yet. */
const N15plain = N15;
const dedEmpty = phone2('Deductions', '2 of 2', '', `
${tLabel('Nothing comes off tonight')}
${tCard(`<div style="padding: 14px; font-size: 14px; line-height: 1.5">No spends or money rules were recorded during the game. Add them now, or close the night as counted.</div>
<div style="display: flex; gap: 8px; padding: 0 12px 12px">${tButton('+ Add a spend')}${tButton('+ Add a rule')}</div>`)}
${tLabel('Everyone', 'as counted')}
${tCard(sorted(N15plain).map((p) => scoreRow(N15plain, p, { withTray: false })).join(''))}`, 'Close the session');
const dedUnshared = phone2('Deductions', '2 of 2', '', `
${tLabel('Nothing comes off tonight')}
${tCard(`<div style="display: flex; justify-content: space-between; padding: 12px 14px 2px"><span style="display: flex; gap: 6px; align-items: center; font-size: 15.5px; font-weight: 700">${G.food}Food</span><span style="font-size: 17px; font-weight: 700">₾1,200</span></div>
<div style="font-size: 12px; color: ${T.muted}; padding: 0 14px 8px">11:06 · Vahicka fronted it</div>
${tNote('No rule shares this spend, so nobody pays Vahicka back for it.')}
<div style="display: flex; gap: 8px; padding: 0 12px 12px">${tButton('Share it as the bill')}${tButton('+ Add a rule')}</div>`)}
${tLabel('Everyone', 'as counted')}
${tCard(sorted(N15plain).map((p) => scoreRow(N15plain, p, { withTray: false })).join(''))}`, 'Close the session');

const settled2 = (night, title, span, rounding, ended) => phone2(title, '', `<div style="display: flex; justify-content: space-between; align-items: center; padding: 0 18px 12px; font-size: 13px; color: ${T.muted}"><span>${span}</span><span style="background: rgba(255,255,255,0.08); color: ${T.text}; border-radius: 999px; padding: 4px 10px; font-weight: 600">Final, detailed ⌄</span></div>`, `
${tCard(sorted(night).map((p) => scoreRow(night, p)).join(''))}
${tCard(`<div style="display: flex; justify-content: space-between; padding: 10px 14px 4px; font-size: 11px; font-weight: 700; letter-spacing: 0.12em; color: ${T.muted}"><span>DEDUCTIONS</span><span>${cur(night)}${num(night.totalOffTable)}</span></div>` + night.deductions.map((d) => `<div style="display: flex; justify-content: space-between; padding: 5px 14px; font-size: 13px"><span style="display: flex; gap: 6px; align-items: center">${d.rule === 'kitchen' ? G.food : G.piggy}${d.rule === 'kitchen' ? 'Kitchen &amp; drinks' : 'Group piggy bank'} <span style="color: ${T.muted}">${d.credits[0].playerId}</span></span><span>${cur(night)}${num(d.total)}</span></div>`).join('') + '<div style="height: 8px"></div>' + tTerm('Rounding · ' + rounding[0], rounding[1]) + tTerm('Ended · ' + ended, 'same night'))}`, '');

const col = (label, phoneHtml, note, draftList = []) => `<div style="display: flex; flex-direction: column; gap: 12px; width: 340px; flex: none">${tag('fix', label)}${phoneHtml}<div style="font-size: 14px; line-height: 1.45; color: ${MUTED}">${note}</div>${drafts(draftList)}</div>`;
const arrow = `<div aria-hidden="true" style="flex: none; align-self: center; font-size: 28px; color: #B5B1A6; margin-top: -120px">→</div>`;

const [v2aW, v2aHtml] = [2200, page('Proposed v2 · recorded during the game', 2200, 1240, `${head('Proposed v2 · 18 December · path A', 'Spends and rules were recorded during the game', 'The 12 December night as it happened: the food was added at 11:01 and the group\'s rules were on the night from the start. Count up ends on the standings; Deductions already has something on it, so it opens straight on the final scores — in the app\'s own tray, fork and knife for the bill, the percent coin for the piggy bank — with the rules below, each one editable, and room to add.')}
<div style="display: flex; gap: 22px; align-items: flex-start">
${col('1 · Count up, balanced', standings(N12, ['nearest $10', 'on the nets'], '23:19'), 'The standings: every player, biggest winner first, with what they won or lost at the table. Nothing has come off yet, so these are chips only.', ['Standings · 6'])}
${arrow}
${col('2 · Deductions, top', dedTop(N12), 'The final scores with the deductions in them. <b>Vahicka fronted the food</b>: the fork and knife reads <b>−160 +1,400</b> — the share of the bill, and the bill paid back — never netted to +1,240.', ['$3,710 off (right of the label)'])}
${col('2 · Deductions, scrolled', dedFoot(N12), 'What came off, rule by rule: Change on each card edits the rule; Add a spend and Add a rule add to it. The food spend sits inside the card that shares it. The figures above update in place.', ['Only the winners pay · Vahicka holds it.', '+ Add a spend and + Add a rule side by side (both labels exist)'])}
${arrow}
${col('3 · The night, settled', settled2(N12, 'Sat 12 Dec', '13:29 → 23:19', ['nearest $10', 'on the nets'], '23:19'), 'The same rows and the same tray, now the record. Rounding is shown here and on Count up, and nowhere between.', [])}
</div>`)];

const [v2bW, v2bHtml] = [2560, page('Proposed v2 · nothing recorded during the game', 2560, 1300, `${head('Proposed v2 · 18 December · path B', 'Nothing was recorded during the game', 'The 15 December night. Count up ends on the same standings. Deductions opens on what is there, which is nothing, and says so, with both ways to add. Once something is added the screen becomes path A\'s screen: the final scores in the tray, the rules below. The figures in the last two phones are the engine\'s for 15 December with the group\'s usual rules added at the end — Kitchen &amp; drinks by size of win and the 10% piggy bank.')}
<div style="display: flex; gap: 22px; align-items: flex-start">
${col('1 · Count up, balanced', standings(N15, ['off', 'to the ₾'], '22:59'), 'Eight players, biggest winner first.', ['Standings · 8', 'to the ₾ (the rounding value, in the night\'s currency)'])}
${arrow}
${col('2a · Deductions, nothing yet', dedEmpty, 'No spend and no rule on the night. The card says so and offers both. Closing as counted is still one tap.', ['No spends or money rules were recorded during the game. Add them now, or close the night as counted.', 'Everyone · as counted'])}
${col('2b · …a spend, but no rule', dedUnshared, 'What 15 December really had: ₾1,200 of food Vahicka fronted, and no rule to share it. Said out loud, with one tap to share it.', ['No rule shares this spend, so nobody pays Vahicka back for it.', 'Share it as the bill'])}
${arrow}
${col('3 · After adding: the final scores', dedTop(N15A), '<b>Vahicka reads −260 +1,200</b> on the fork and knife — a ₾260 share of the bill and the ₾1,200 fronted, back — and −520 to the piggy bank. Andro −680 −1,360. The losers pay nothing: winners-only rules.', [])}
${col('3 · …scrolled: the rules', dedFoot(N15A), 'The same cards as path A, each editable, with Add a spend and Add a rule under them. From here on there is no difference between a night that had them from the start and one that got them at the end.', ['Only the winners pay · Vahicka holds it.'])}
</div>`)];

/* The branching, as boxes. */
const box = (t, sub, c = INK) => `<div style="background: ${CARD}; border: 2px solid ${c}; border-radius: 14px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; width: 250px; flex: none"><span style="font-size: 17px; font-weight: 800">${t}</span><span style="font-size: 13.5px; color: ${MUTED}; line-height: 1.4">${sub}</span></div>`;
const arr = (label = '') => `<div aria-hidden="true" style="display: flex; flex-direction: column; align-items: center; flex: none; width: 90px; color: ${MUTED}; font-size: 12.5px; font-weight: 700"><span>${label}</span><span style="font-size: 26px; color: #9A968B">→</span></div>`;
const [v2lW, v2lHtml] = [1700, page('Proposed v2 · the rule', 1840, 520, `${head('Proposed v2 · how Deductions decides what to show', 'One screen, two openings', 'The only question is whether anything that comes off the table is on the night when the count balances: a spend, or an active money rule.')}
<div style="display: flex; align-items: center">
${box('Count up · balanced', 'The standings: everyone, won or lost, chips only.')}
${arr()}
${box('Anything to deduct?', 'A spend recorded, or a money rule on the night.', FIX)}
<div style="display: flex; flex-direction: column; gap: 26px">
<div style="display: flex; align-items: center">${arr('yes')}${box('Deductions · with figures', 'Final scores in the tray, the rules below. Change a rule, add a spend, add a rule.', '#15803D')}</div>
<div style="display: flex; align-items: center">${arr('no')}${box('Deductions · nothing yet', 'Says so. Add a spend, add a rule — or a spend with no rule, said out loud.', GAP)}${arr('added')}<span style="font-size: 14px; font-weight: 700; color: #15803D; white-space: nowrap">↑ becomes “with figures”</span></div>
</div>
${arr()}
${box('Close the session', 'From either: the bar on Deductions. Then the settled night.')}
</div>`)];

/* ═══ v3: photographed from the app, nothing drawn by hand ═══════════════ */
const C = JSON.parse(readFileSync(join(here, 'cases.json'), 'utf8'));
const pcol = (label, kind, src, caption, note) => `<div style="display: flex; flex-direction: column; gap: 12px; width: ${PW + 36}px; flex: none">${tag(kind, label)}${phone(A[src], caption)}<div style="font-size: 14px; line-height: 1.45; color: ${MUTED}">${note}</div></div>`;
const [v3aW, v3aHtml] = [2140, page('v3 · recorded during the game', 2140, 1180, `${head('Proposed v3 · 18 December · path A · photographs', 'Spends and rules were recorded during the game', 'Not drawn: the built app, with Deductions changed in one way — the score list is the settled night\'s own row (<code>SessionRow</code> over <code>settledRows()</code>), and its bar closes the night. Every element on these phones already ships somewhere in the app. The 12 December night, as played.')}
<div style="display: flex; gap: 22px; align-items: flex-start">
${pcol('1 · Count up', 'keep', 'v3-dec12-05', 'Count up, balanced — unchanged', 'The standings are the COUNTED list Count up already has: everyone, won or lost, biggest first. No new block.')}
${arrow}
${pcol('2 · Deductions', 'fix', 'v3-dec12-06a', 'Deductions — the settled row, on step 2', 'The final scores with the deductions in them, drawn by the component <code>/settled</code> draws them with: chips-out arrow on the game, as Deductions has it today; fork for the bill, coin for the piggy bank. <b>Vahicka −160 +1,400</b>, never netted.')}
${pcol('2 · …scrolled', 'keep', 'v3-dec12-06b', 'The rule blocks — unchanged', 'Each rule as today: Change opens it, a share is tapped to type over it.')}
${pcol('2 · …the foot', 'keep', 'v3-dec12-06c', 'THE BILL, Add a spend, Change a rule — unchanged', 'Add a spend and the rules link are the screen\'s existing ones. The rounding row is drawn only when the night rounds, as on <code>/settled</code>.')}
${arrow}
${pcol('3 · Settled', 'keep', 'v3-dec12-08', 'The settled night — unchanged', 'The same rows as step 2, now the record. Settle up is gone from the flow; its bar <i>Close the session</i> moved onto Deductions.')}
</div>`)];

const [v3bW, v3bHtml] = [2140, page('v3 · nothing recorded during the game', 2140, 1180, `${head('Proposed v3 · 18 December · path B · photographs', 'Nothing, or only a spend, was recorded during the game', 'Deductions shows the score list only once something comes off. Until then it is the existing note <i>Nothing comes off tonight</i> above the bill and the two existing ways to add — so no new box, no new buttons. 15 December, three ways.')}
<div style="display: flex; gap: 22px; align-items: flex-start">
${pcol('2a · nothing at all', 'keep', 'v3-dec15-bare-06', 'No spend, no rule (what-if)', 'Existing note, existing empty bill, Add a spend, and <i>Change a rule and look again</i> — which is where a rule is added. The standings are one screen back; they are not repeated.')}
${pcol('2b · a spend, no rule', 'gap', 'v3-dec15-06', '15 December as played', '<b>Gap, case G1.</b> ₾1,200 fronted by Vahicka and no rule shares it: the screen says <i>Nothing comes off tonight</i>, the settled night shows no trace, and nobody pays Vahicka back. Needs a decision and one line of copy — see Cases.')}
${arrow}
${pcol('3 · after adding the rules', 'fix', 'v3-dec15-added-06a', 'The group\'s two rules added (what-if)', 'Becomes path A\'s screen. <b>Vahicka −260 +1,200</b> on the fork, −520 on the coin; Andro −680 −1,360; the losers pay nothing.')}
${pcol('3 · …scrolled', 'keep', 'v3-dec15-added-06b', 'The rule blocks — unchanged', 'The same blocks as path A. From here a night that got its rules at the end looks like one that had them all along.')}
${arrow}
${pcol('4 · Settled', 'keep', 'v3-dec15-added-08', 'The settled night — unchanged', 'Identical rows to step 3.')}
</div>`)];


const [v3hW, v3hHtml] = [1820, page('v3 · the rule head, redesigned', 1820, 1180, `${head('Proposed v3 · after the owner\'s comment, 18 December', 'The rule head, redesigned from pieces the screen already has', 'The name wrapped to two lines beside the Change pill and the total. Each rule now opens the way THE BILL below it does — a section label with the figure at its right — and the edit is the pencil the share rows already carry, after the figure. The rule\'s sentence becomes the card\'s first line. A rule that took nothing is its label alone. No new component and no new string; the word Change is kept as the pencil\'s spoken label.')}
<div style="display: flex; gap: 22px; align-items: flex-start">
${pcol('Before', 'rep', 'v3-dec12-06c', 'The card head: name, pill, total in one line', 'Group piggy bank · 10% wraps to two lines; at a longer name or a bigger total it gets worse.')}
${arrow}
${pcol('After · top', 'fix', 'v3h-dec12-06a', 'KITCHEN & DRINKS $1,400 ✎', 'The label line, then the sentence and the shares in the card.')}
${pcol('After · scrolled', 'fix', 'v3h-dec12-06b', 'GROUP PIGGY BANK · 10% $2,310 ✎', 'Rules and THE BILL now read as one list of labelled sections.')}
${pcol('After · the foot', 'fix', 'v3h-dec12-06c', 'Unchanged below the rules', 'Add a spend, Change a rule and look again, rounding.')}
</div>`)];


/* ═══ the total in play, two ways (owner, 20 December) ═══════════════════ */
const sep = `<div aria-hidden="true" style="flex: none; width: 2px; align-self: stretch; background: ${LINE}; margin: 0 6px"></div>`;
const [totW, totHtml] = [2700, page('The total in play, two ways', 2700, 1240, `${head('Owner, 20 December · photographed from the app', 'The total in play on the game-end screens', 'All buy-ins combined. The app already states it in two places — Count up\'s <i>Balanced $39,000 in play</i> and the On table view\'s CHIPS block, <i>In · 44 buy-ins · $39,000</i> — and nowhere on Deductions or on the settled night\'s default view. Two ways to add it, each built from a piece the app already draws, with no new word: <i>in play</i> is Count up\'s, <i>44 buy-ins</i> is the chips block\'s. The figure is <code>balanceCheck().boughtIn</code>, the call both of those read.')}
<div style="display: flex; gap: 22px; align-items: flex-start">
${pcol('Today · Count up', 'keep', 'v3-dec12-05b', 'Balanced $39,000 in play', 'Where the host last sees it.')}
${pcol('Today · On table', 'keep', 'dec12-09t', 'CHIPS · In · 44 buy-ins · $39,000', 'The only place on the settled night, one menu away.')}
${sep}
${pcol('A · Deductions', 'fix', 'tA-06', 'A row: In play · $39,000 | 44 buy-ins', 'A TermBar row in the card with Rounding, under the scores. Quiet, never in the way.')}
${pcol('A · Settled', 'fix', 'tA-08', 'The same row, with Rounding and Ended', 'The record’s facts card: in play, the step, the end. Costs the list nothing — the eight-row budget is unchanged. On table already has the figure in CHIPS, so the row would be on the two Final views only.')}
${sep}
${pcol('B · Deductions', 'fix', 'tB-06', 'A label: IN PLAY · 44 BUY-INS | $39,000', 'A SectionLabel heading the screen, as THE BILL and the rule labels. The first thing read.')}
${pcol('B · Settled', 'fix', 'tB-08', 'The label above the list', '<b>Chosen, 20 December, without the buy-in count:</b> IN PLAY · $39,000. Built; the settled list’s eight-player budget (ui-journeys) still holds — the earlier warning was measured with the chips-out mark on this row, which is not here.')}
</div>`)];

/* What each piece is, and where the app already draws it. */
const REUSE = [
  ['Standings after the count', 'Count up\'s COUNTED · N list', '<code>app/count-up.tsx</code>', 'unchanged'],
  ['Final scores with deductions', '<code>SessionRow</code> over <code>settledRows(result, \'final\')</code>', '<code>/settled</code>, <code>/watch</code> (<code>NightResult</code>)', 'replaces Deductions\' own copy of the row'],
  ['Chips-out arrow on the game figure', '<code>Icon chipsOut</code>, as Deductions\' <code>TermMark</code> draws it', '<code>app/deductions.tsx</code>', 'added to SessionRow\'s game figure, so /settled gets it too'],
  ['Fork / coin and the fronter\'s − +', '<code>SpendPair</code>, <code>SPEND_GLYPH</code> inside SessionRow', '<code>/settled</code>', 'replaces the netted +1,240'],
  ['PREVIEW tag and the provisional line', 'Deductions\' own', '<code>app/deductions.tsx</code>', 'unchanged'],
  ['Nothing to deduct', 'the note <i>Nothing comes off tonight</i>', '<code>app/deductions.tsx</code>', 'moved to the top, shown in place of the scores'],
  ['Rules, each editable', '<code>Block</code> + Change pill', '<code>app/deductions.tsx</code>', 'unchanged'],
  ['A rule that took nothing', 'em-dash rows (B149)', '<code>app/deductions.tsx</code>', 'unchanged'],
  ['Add a spend', '<code>SpendList</code>', 'Deductions, Money rules', 'unchanged'],
  ['Add or change a rule', 'CardRow <i>Change a rule and look again</i> → <code>/money-rules</code>', '<code>app/deductions.tsx</code>', 'unchanged'],
  ['Rounding row', '<code>RoundingBar</code>, only when <code>rounding.on</code>', '<code>NightResult</code> on <code>/settled</code>', 'same condition as the settled night'],
  ['Close', 'bar <i>Close the session</i> + <code>closeNight()</code>', '<code>app/settle-up.tsx</code>', 'moved onto Deductions; hidden on the away phone and for a watcher'],
];
const DROPPED = ['the purple warning box', 'side-by-side + Add a spend / + Add a rule', 'the spend line inside the rule card', 'a "Standings" label', '"Share it as the bill" button', 'the "$X back to …" destinations line (the block totals already say it)'];
const th = (t) => `<th style="text-align: left; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: ${MUTED}; padding: 10px 14px; border-bottom: 2px solid ${LINE}">${t}</th>`;
const td = (t, extra = '') => `<td style="padding: 11px 14px; border-bottom: 1px solid ${LINE}; font-size: 14.5px; line-height: 1.4; vertical-align: top; ${extra}">${t}</td>`;
const [v3rW, v3rHtml] = [1500, page('v3 · every piece is one the app has', 1500, 1060, `${head('Proposed v3 · reuse', 'Every piece on the v3 phones is one the app already draws', 'The v2 phones were drawn by hand and approximated the app; five things on them did not exist anywhere. v3 is photographed, so this table is checkable: each row names the component and where it already ships.')}
<table style="border-collapse: collapse; background: ${CARD}; border-radius: 14px; overflow: hidden">
<tr>${th('On screen')}${th('Drawn by')}${th('Already on')}${th('In v3')}</tr>
${REUSE.map((r) => `<tr>${td(`<b>${r[0]}</b>`)}${td(r[1])}${td(r[2])}${td(r[3], `color: ${MUTED}`)}</tr>`).join('\n')}
</table>
<div style="display: flex; flex-direction: column; gap: 8px">${tag('rep', 'Dropped — the first five exist nowhere in the app; the last repeated the blocks')}<div style="font-size: 15px; color: ${MUTED}; line-height: 1.6">${DROPPED.map(esc).join(' · ')}</div></div>
<div style="display: flex; flex-direction: column; gap: 8px">${tag('fix', 'Strings')}<div style="font-size: 15px; color: ${MUTED}; line-height: 1.6">No new string on any v3 phone. Step labels change from <i>1 of 3 / 2 of 3</i> to <i>1 of 2 / 2 of 2</i>. Two lines need copy only if G1 and G3 are fixed (Cases).</div></div>`)];

/* The cases, each run through settle() off the 12 December night. */
const terms = (c, who) => { if (!c.out.ok) return `<span style="color: ${GAP}; font-weight: 700">refused</span> <span style="color: ${MUTED}">${esc(c.out.error)}</span>`; const r = c.out.rows?.find((x) => x.name === who); return r ? `${sgn(r.net)} <span style="color: ${MUTED}">${r.terms.map((t) => t.replace(':bill', ' 🍴').replace(':kitty', ' piggy').replace(':host_fee', ' host').replace(':next_pot', ' next pot')).join(' · ')}</span>` : '—'; };
const CASES = [
  ['base', 'ok', 'Vahicka', 'Reference: the night as played.'],
  ['fronter-lost', 'ok', 'Shono', 'A loser who fronted: the fork carries the back alone, +1,400, under −7,800.'],
  ['fronter-away', 'ok', 'Nino', 'Fronted by someone who never sat down: they get a row with +1,400 on it.'],
  ['two-fronters', 'ok', 'Rati', 'Two spends, two fronters: each gets their own back, in the same pair.'],
  ['bill-everyone', 'ok', 'Rati', 'Bill shared by everyone: losers get the fork too.'],
  ['manual-share', 'ok', 'Levani', 'A typed share: the others re-split, rows follow.'],
  ['rounding', 'ok', 'Levani', 'Rounding: shares come out rounded; the row is drawn because the night rounds.'],
  ['no-winners', 'ok', 'Vahicka', 'Nobody won: the engine charges the winners-only bill to everyone, rows read normally.'],
  ['host-fee', 'ok', 'Levani', 'A rule with no glyph: the pair says "host" in words, as /settled does.'],
  ['next-pot', 'ok', 'Levani', 'Likewise "next pot".'],
  ['bill-rule-no-spend', 'ok', 'Levani', 'Bill rule on, nothing spent: its block shows em-dash rows (B149); the piggy still comes off, so the scores show.'],
  ['nothing', 'ok', 'Levani', 'Nothing comes off: the scores are not shown (they would repeat Count up); the note and the two ways to add are.'],
  ['written-off', 'ok', 'Oto', 'Short 20, written off on E5 (still on /settle-up, still reached from Count up): Unaccounted is a row, as on /settled.'],
  ['covered-kitty', 'ok', 'Levani', 'Paid out of the piggy bank: no fork on anyone; the bill block says so.'],
  ['covered-unpaid', 'gap', 'Andro', '<b>G2.</b> Not paid yet: the bill rule\'s holder (Andro) reads +1,400 on the fork, the same as a fronter, though nobody has paid anything yet. Existing engine behaviour and existing on /settled — but a room will read it as "Andro paid for food".'],
  ['piggy-away', 'ok', 'Vahicka', '<b>Collected by someone not playing</b>, named when the night opened: they join the night off the table (<code>openNight</code>), are not a row, and the rule block and settled DEDUCTIONS block name them.'],
  ['collector-unset', 'gap', 'Levani', '<b>G5. Collected by, left unset.</b> The rule editor offers it and says "Leave it unset and it is held by the group"; the engine refuses the night. v3 shows the existing <i>A rule will not settle</i> screen with the engine\'s sentence — honest, but the editor promised it would work.'],
  ['collector-bill-unset', 'gap', 'Levani', '<b>G6. A bill rule added in the app.</b> The editor hides Collected by for bills, and <code>draftRule</code> starts it unset, so every bill rule made from <i>Change a rule and look again</i> stops the night the same way. This is exactly path B, adding the rules at the end.'],
  ['collector-late', 'gap', 'Levani', '<b>G7. A non-player collector on a rule added after the night opened.</b> Only <code>openNight</code> adds a collector who is not seated to the night, so one chosen later is unknown to the engine and the night refuses.'],
  ['spend-no-bill-rule', 'gap', 'Vahicka', '<b>G1.</b> A spend and no bill rule — 15 December as played. The money vanishes: no row, no line, no settled trace, nobody pays the fronter back. Deductions says "Nothing comes off tonight" right above "Vahicka fronted it ₾1,200".'],
];
const FLOW = [
  ['ok', 'Count does not balance', 'Count up still goes to E5 (It doesn\'t add up) on /settle-up; writing off goes on to Deductions (B148). Unchanged.'],
  ['ok', 'A rule the engine refuses', 'Deductions\' existing "A rule will not settle" screen. Unchanged.'],
  ['ok', 'Watcher, or the phone not recording', 'No close bar: the same two conditions Settle up used.'],
  ['ok', 'Nobody saw the transfers', 'PAYMENTS_HIDDEN is on (owner, 4 Dec), so Settle up showed only one sentence. If it is ever switched off, /settle-up comes back between Deductions and the close.'],
  ['gap', 'G3 · stale copy', 'The empty bill reads "Who pays it back is worked out at settle-up, never now." There is no settle-up step in v3. Needs one word changed — not invented here.'],
  ['gap', 'G4 · the piggy-bank sentence', 'Settle up\'s only line, "The piggy bank is set aside for the group.", has no home once the step is gone. The rule block already says who holds it; drop it, or the owner places it.'],
];
const verdict = (k) => tag(k === 'ok' ? 'keep' : 'gap', k === 'ok' ? 'covered' : 'gap');
const [v3cW, v3cHtml] = [1760, page('v3 · the cases', 1760, 2140, `${head('Proposed v3 · coverage check', 'Every case the end of the night can meet', 'Twenty money cases, each the 12 December night with one thing changed, run through <code>settle()</code> and read back with <code>settledRows()</code> — the call v3\'s score list makes (<code>cases.ts</code>, <code>cases.json</code>). Then six flow cases read off the screens. Seven gaps; five are in the money, and three of those are the <i>Collected by</i> states.')}
<table style="border-collapse: collapse; background: ${CARD}; border-radius: 14px; overflow: hidden">
<tr>${th('')}${th('Case')}${th('One row, from the engine')}${th('What v3 shows')}</tr>
${CASES.map(([id, k, who, body]) => { const c = C.find((x) => x.id === id); return `<tr>${td(verdict(k))}${td(`<b>${esc(c.what)}</b>`, 'width: 300px')}${td(`<b>${who}</b> ${terms(c, who)}`, 'width: 420px; white-space: nowrap')}${td(body, `color: ${MUTED}`)}</tr>`; }).join('\n')}
</table>
<table style="border-collapse: collapse; background: ${CARD}; border-radius: 14px; overflow: hidden">
<tr>${th('')}${th('Flow case')}${th('What v3 does')}</tr>
${FLOW.map(([k, t, b]) => `<tr>${td(verdict(k))}${td(`<b>${t}</b>`, 'width: 300px')}${td(b, `color: ${MUTED}`)}</tr>`).join('\n')}
</table>`)];

/* ═══ write the canvas ══════════════════════════════════════════════════ */
const files = [['Main.dc.html', mainW, 1500, mainHtml], ['RepeatMap.dc.html', mapW, 1000, mapHtml]];
for (const [f, w, html] of boards) files.push([f, w, 920, html]);
files.push(['Proposal.dc.html', propW, 1280, propHtml]);
files.push(['Total-InPlay.dc.html', totW, 1240, totHtml]);
files.push(['V3-RuleHead.dc.html', v3hW, 1180, v3hHtml]);
files.push(['V3-Recorded.dc.html', v3aW, 1180, v3aHtml], ['V3-AddedAtEnd.dc.html', v3bW, 1180, v3bHtml], ['V3-Reuse.dc.html', v3rW, 1060, v3rHtml], ['V3-Cases.dc.html', v3cW, 2140, v3cHtml]);
files.push(['ProposalV2-Rule.dc.html', 1840, 520, v2lHtml], ['ProposalV2-Recorded.dc.html', v2aW, 1240, v2aHtml], ['ProposalV2-AddedAtEnd.dc.html', v2bW, 1300, v2bHtml]);
for (const [f, , , html] of files) writeFileSync(join(out, f), html);

const layout = {}; const order = [];
const place = (f, x, y, w, h, title) => { layout[f] = { x, y, w, h, title }; order.push(f); };
const wOf = (f) => files.find((r) => r[0] === f)[1];
place('Main.dc.html', 0, 0, 1440, 1500, 'The audit');
place('RepeatMap.dc.html', 1520, 0, 1440, 1000, 'The repeat map');
place('Proposal.dc.html', 3040, 0, 2100, 1280, 'Proposed flow · v1');
place('V3-Recorded.dc.html', 0, -6500, v3aW, 1180, 'v3 · A · recorded during the game');
place('V3-AddedAtEnd.dc.html', 2220, -6500, v3bW, 1180, 'v3 · B · nothing or only a spend');
place('Total-InPlay.dc.html', 0, -8500, totW, 1240, 'The total in play · A or B');
place('V3-RuleHead.dc.html', 4440, -6500, v3hW, 1180, 'v3 · the rule head, redesigned');
place('V3-Reuse.dc.html', 0, -5200, v3rW, 1060, 'v3 · reuse');
place('V3-Cases.dc.html', 1580, -5200, v3cW, 2140, 'v3 · the cases');
place('ProposalV2-Rule.dc.html', 0, -2540, 1840, 520, 'v2 · the rule');
place('ProposalV2-Recorded.dc.html', 0, -1900, 2200, 1240, 'v2 · A · recorded during the game');
place('ProposalV2-AddedAtEnd.dc.html', 2280, -1900, 2560, 1300, 'v2 · B · nothing recorded');
let x = 0;
for (const f of ['Dec15-CountUp.dc.html', 'Dec15-Deductions.dc.html', 'Dec15-SettleUp.dc.html', 'Dec15-Settled.dc.html']) { place(f, x, 1900, wOf(f), 920, f.replace('.dc.html', '')); x += wOf(f) + 80; }
x = 0;
for (const f of ['Dec12-CountUp.dc.html', 'Dec12-Deductions.dc.html', 'Dec12-SettleUp.dc.html', 'Dec12-Settled.dc.html']) { place(f, x, 3260, wOf(f), 920, f.replace('.dc.html', '')); x += wOf(f) + 80; }
const canvas = {
  v: 3, createdOnFiles: { v: 1, at: new Date().toISOString() }, title: 'Game end audit — the last two real nights',
  launch: { view: 'canvas' }, pages: [], boards: layout, order,
  notes: {
    tt: { x: 0, y: -8800, text: 'The total in play — owner, 20 December', kind: 'title1', maxW: 2700 },
    tv3: { x: 0, y: -6800, text: 'Proposed v3 — photographed from the app, and every case checked, 18 December', kind: 'title1', maxW: 6260 },
    tv2: { x: 0, y: -2840, text: 'Proposed v2 — after the owner\u2019s comments, 18 December', kind: 'title1', maxW: 4840 },
    t0: { x: 0, y: -300, text: 'Game end — the audit and the proposal', kind: 'title1', maxW: 5140 },
    t1: { x: 0, y: 1640, text: '15 December — the last game, as the app draws it', kind: 'title1', maxW: 5140 },
    t2: { x: 0, y: 3000, text: '12 December — the one before', kind: 'title1', maxW: 5140 },
  },
  designSystems: [],
};
writeFileSync(join(out, 'canvas.json'), JSON.stringify(canvas, null, 1));
console.log('wrote', files.length, 'artboards to', out);
