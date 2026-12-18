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
import { CSS, FONTS, push, sheet, bar, barSplit, label, card, row, note, pill, button, quiet, chips, toggle, ico, art, tile, drawerRow, topPill, topButton, topHero } from '../full-board/kit.mjs';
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

/*
 * C: the coach, made graphic and playable (owner's comment on the canvas, 17 December: "lets make these
 * more graphic and interactive"). Each step has one of the approved drawings, the control it names
 * pulses, and tapping that control does the thing: the figures on the screen move and the next step
 * arrives. The four segments at its head jump to a step. `live` adds the handlers for the canvas; the
 * same markup without them is the still frame in index.html.
 */
const on = (live, hole) => (live ? ` onClick="{{ ${hole} }}"` : '');
const coach = (step, place, title, text, live, extra = '') =>
  `<div class="card pad dn-in" style="margin-top:auto;margin-bottom:12px;box-shadow:inset 0 0 0 1.5px var(--text),0 14px 24px -16px rgba(20,26,42,.55);padding:12px 14px 14px"><div style="display:flex;align-items:center;gap:5px;margin-bottom:10px">${[1, 2, 3, 4].map((i) => `<button type="button" aria-label="Step ${i}"${on(live, `go${i}`)} style="padding:10px 0;margin:-10px 0"><i style="display:block;width:${i === step ? 30 : 18}px;height:5px;border-radius:3px;background:var(--${i <= step ? 'text' : 'line'})"></i></button>`).join('')}<span style="flex:1"></span><span class="muted" style="font:600 12.5px/1 var(--body)">${step} of 4</span></div><div style="display:flex;gap:12px;align-items:center"><span style="flex:none;width:64px;height:64px;border-radius:16px;background:var(--raised);display:grid;place-items:center;overflow:hidden">${art(place, 48)}</span><div style="min-width:0"><b style="display:block;font:700 17px/1.2 var(--head)">${title}</b><p class="note" style="margin-top:4px">${text}</p></div></div>${extra}</div>`;
/** What the coach is asking for, said again on the control itself: a pulsing ring. */
const hotRow = (name, meta, amount, live, hole) =>
  `<button type="button" class="row dn-hot"${on(live, hole)} style="width:calc(100% + 16px);margin:0 -8px;padding:8px;border-radius:10px;border-bottom:0"><span class="n">${name}<small>${meta}</small></span><span class="a">${amount}</span></button>`;
const hotBar = (label, live, hole, icon = '') =>
  `<div class="bar"><div class="acts"><button type="button" class="act dn-hot dn-ink"${on(live, hole)}>${icon ? ico(icon, 20) : ''}<span>${label}</span></button></div></div>`;
const WALK_CSS = `
.fb button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;text-align:left}
.fb .dn-hot{animation:dn-pulse 1.5s ease-out infinite}
.fb .dn-hot.dn-ink{animation-name:dn-pulse-ink}
.fb .dn-in{animation:dn-in .38s cubic-bezier(.2,.8,.2,1)}
.fb .dn-pop{animation:dn-pop .6s cubic-bezier(.2,.8,.2,1)}
.fb .dn-dim{opacity:.42}
@keyframes dn-pulse{0%{box-shadow:inset 0 0 0 1.5px var(--text),0 0 0 0 rgba(20,26,42,.35)}100%{box-shadow:inset 0 0 0 1.5px var(--text),0 0 0 10px rgba(20,26,42,0)}}
@keyframes dn-pulse-ink{0%{box-shadow:inset 0 0 0 2px rgba(255,255,255,.9),inset 0 0 0 2px rgba(255,255,255,.5)}50%{box-shadow:inset 0 0 0 2px rgba(255,255,255,.9),inset 0 0 0 9px rgba(255,255,255,.12)}100%{box-shadow:inset 0 0 0 2px rgba(255,255,255,.9),inset 0 0 0 2px rgba(255,255,255,0)}}
@keyframes dn-in{from{transform:translateY(18px);opacity:0}to{transform:none;opacity:1}}
@keyframes dn-pop{0%{transform:scale(.8);opacity:0}60%{transform:scale(1.12)}100%{transform:none;opacity:1}}
.dark .fb .dn-hot{animation-name:dn-pulse-ink}
.fb .dn-tap{position:absolute;right:16px;top:50%;width:34px;height:34px;margin-top:-17px;border-radius:50%;border:2px solid currentColor;opacity:0;animation:dn-tap 1.5s ease-out infinite;pointer-events:none}
@keyframes dn-tap{0%{transform:scale(.35);opacity:.9}70%{opacity:.25}100%{transform:scale(1.25);opacity:0}}
.fb .dn-hot-w{animation:dn-pulse-w 1.5s ease-out infinite;border-radius:12px}
@keyframes dn-pulse-w{0%{box-shadow:0 0 0 2px rgba(255,255,255,.9),0 0 0 2px rgba(255,255,255,.45)}100%{box-shadow:0 0 0 2px rgba(255,255,255,.9),0 0 0 12px rgba(255,255,255,0)}}
@media (prefers-reduced-motion:reduce){.fb .dn-hot,.fb .dn-hot-w,.fb .dn-in,.fb .dn-pop,.fb .dn-tap{animation:none}.fb .dn-hot-w{box-shadow:0 0 0 2px #fff}.fb .dn-hot{box-shadow:inset 0 0 0 2px currentColor}}
`;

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
const transfer = ([from, to, amount]) => `<div class="row"><span class="n">${from}${arrow}${to}</span><span class="a">${amount}</span></div>`;

const summary = card(
  `<div style="display:flex;align-items:center;gap:10px"><div style="flex:1;min-width:0"><div class="num" style="font:700 16px/1.2 var(--head)">$5 / $5 · $500 buy-in</div><div class="muted" style="font-size:12.5px;margin-top:3px">Kitchen &amp; drinks, Group piggy bank</div></div>${pill('Change')}</div>`, { pad: true });
const seat = (name, meta, amount) => row({ name, meta, trail: `<span class="num" style="font:700 16.5px/1.1 var(--head);padding-bottom:2px;border-bottom:1.5px dashed var(--outline);flex:none">${amount}</span><span style="flex:none">${ico('check', 16)}</span>` });
const leaves = (rows) => card(rows.map(([name, value]) => row({ name, value })));

/*
 * The walk-through's four frames. Its night is a short one of its own so the sums close with no bill
 * and no piggy bank: $5,500 in after the rebuy; Dana out 2,120, Lena out 1,430; 1,950 counted
 * (Petr 900, Andro 830, Ivo 220, Tomáš 0); five transfers clear it.
 */
function walk(step, live = false) {
  const wsub = '<b>Walk-through</b> · made-up table';
  const skip = `<button type="button" class="btnq"${on(live, 'go4')} style="width:100%;margin-top:6px">Skip the walk-through</button>`;
  if (step === 1) return push({ title: 'Tonight', trailing: topPill('3h 16m'), sub: wsub, extra: hero,
    body: [label('Still playing · 5'),
      `<div class="dn-dim">${card(playing.slice(0, 3).map(([name, amount]) => row({ name, amount })).concat(row({ name: 'Tomáš', meta: 'out of chips', amount: '$500' })))}</div>`,
      coach(1, 'session', 'Tomáš is out of chips', 'He wants another $500. Tap <b>Rebuy</b>.', live, skip)],
    bar: hotBar('Rebuy', live, 'go2', 'plus') });
  if (step === 2) return push({ title: 'Tonight', trailing: topPill('3h 18m'), sub: wsub,
    extra: topHero({ label: 'On the table', big: '<span class="dn-pop" style="display:inline-block">$5,000</span>', side: '$5,500 in play<br>5 seated · 1 out', shares: [1500, 1000, 1000, 1000, 500] }),
    body: [label('Still playing · 5'),
      card([row({ name: 'Petr', amount: '$1,500' }), hotRow('Lena', 'leaving · has 1,430 in chips', '$1,000', live, 'go3'), row({ name: 'Ivo', amount: '$1,000' }),
        row({ name: 'Tomáš', meta: 'buy-in + 1 rebuy', amount: '$1,000', under: '<span class="win dn-pop" style="display:inline-block;font-weight:700">+500</span>' })]),
      coach(2, 'group', 'Lena is leaving', 'She cashes out what is in front of her. Tap <b>her name</b>.', live)],
    bar: barSplit('Rebuy', { label: 'Bill', icon: 'receipt' }, { primaryIcon: 'plus', secondaryDead: true }).replace('class="act"', 'class="act dead"') });
  if (step === 3) return push({ title: 'Count up', sub: wsub,
    extra: topHero({ label: 'Left to count', big: '<span class="dn-pop" style="display:inline-block">$0</span>', side: '$5,500 bought in<br>$5,500 counted', shares: [2120, 1430, 900, 830, 220] }),
    body: [label('Counted · 4'),
      card([['Petr', '$900'], ['Andro', '$830'], ['Ivo', '$220'], ['Tomáš', '$0']].map(([name, amount]) => row({ name, amount, trail: `<span class="win" style="width:22px;height:22px;border-radius:50%;box-shadow:inset 0 0 0 1.6px currentColor;display:grid;place-items:center;flex:none">${ico('check', 13)}</span>` }))),
      coach(3, 'stats', 'It adds up', 'Every stack is counted against the money that came in. Tap <b>Close the count</b>.', live)],
    bar: hotBar('Close the count', live, 'go4') });
  return push({ title: 'Who pays whom', sub: 'Walk-through · 5 transfers',
    body: [card([['Tomáš', 'Dana', '$1,000'], ['Ivo', 'Dana', '$620'], ['Petr', 'Andro', '$330'], ['Petr', 'Lena', '$270'], ['Ivo', 'Lena', '$160']].map(transfer)),
      coach(4, 'sessions', 'That is a whole night', 'Money in, money out, the count, who pays whom. This table is gone when you leave.', live,
        `<button type="button" class="btnq"${on(live, 'go1')} style="width:100%;margin-top:6px">${ico('restart', 16)}Walk through it again</button>`)],
    bar: bar('Start a real session') });
}

/*
 * A + C, joined (owner, 17 December, in chat: "demo + guide but the guide should point at where to click
 * and show step by step advice on how to work with this screen"). The demo table keeps its band; the
 * guide is a bubble with an arrow that points at one control at a time, says what it is for, and either
 * waits for that control to be tapped or offers Next.
 *
 * SECOND ROUND, 18 December. A real spotlight: a scrim covers the screen and the one thing being
 * explained is lifted above it, so there is no doubt where to look. A control that must be tapped
 * carries a tap ripple as well as its ring. Table admin opens: the drawer is a step of its own, with
 * Cash out a player lit. Eight steps over three screens, and every step is also a still on the canvas.
 */
const GUIDE_STEPS = 8;
const bubble = (n, title, text, live, { arrow = 'down', ax = 40, pos = 'bottom:12px', next = n + 1, tap = '' } = {}) =>
  `<div class="dn-in" style="position:absolute;left:14px;right:14px;${pos};z-index:5;background:var(--card);color:var(--text);border-radius:16px;padding:10px 14px 12px;box-shadow:0 0 0 1.5px var(--text),0 18px 30px -14px rgba(0,0,0,.6)"><i style="position:absolute;${arrow === 'up' ? 'top:-8px;box-shadow:-1.5px -1.5px 0 0 var(--text)' : 'bottom:-8px;box-shadow:1.5px 1.5px 0 0 var(--text)'};left:${ax}px;width:14px;height:14px;background:var(--card);transform:rotate(45deg);border-radius:2px"></i><div style="display:flex;align-items:center;gap:4px;margin-bottom:8px">${Array.from({ length: GUIDE_STEPS }, (_, k) => `<button type="button" aria-label="Step ${k + 1}"${on(live, `go${k + 1}`)} style="padding:9px 0;margin:-9px 0"><i style="display:block;width:${k + 1 === n ? 20 : 8}px;height:4px;border-radius:2px;background:var(--${k + 1 <= n ? 'text' : 'outline'})"></i></button>`).join('')}<span style="flex:1"></span><span class="muted" style="font:600 11.5px/1 var(--body)">${n} of ${GUIDE_STEPS}</span></div><b style="display:block;font:700 16px/1.2 var(--head)">${title}</b><p class="muted" style="margin:4px 0 0;font-size:13px;line-height:1.42">${text}</p><div style="display:flex;align-items:center;gap:10px;margin-top:10px;min-height:34px">${n < GUIDE_STEPS ? `<button type="button" class="muted"${on(live, `go${GUIDE_STEPS}`)} style="font:600 12.5px/1 var(--body);padding:10px 0;margin:-10px 0">Skip the guide</button>` : `<button type="button" class="muted"${on(live, 'go1')} style="font:600 12.5px/1 var(--body);padding:10px 0;margin:-10px 0;display:inline-flex;gap:6px;align-items:center">${ico('restart', 14)}Go through it again</button>`}<span style="flex:1"></span>${tap ? `<span style="font:700 12.5px/1 var(--body);display:inline-flex;align-items:center;gap:7px;padding:8px 12px;border-radius:999px;background:var(--raised)"><i style="width:8px;height:8px;border-radius:50%;background:var(--text);display:block"></i>${tap}</span>` : n < GUIDE_STEPS ? `<button type="button"${on(live, `go${next}`)} style="height:34px;padding:0 18px;border-radius:999px;background:var(--pri);color:var(--onpri);font:700 13.5px/1 var(--head);text-align:center">Next</button>` : ''}</div></div>`;
/** Lifted above the scrim: the thing this step is about. */
const lift = (html) => `<div class="dn-hot" style="position:relative;z-index:3;border-radius:14px;background:var(--card)">${html}</div>`;
const hotHero = (o) => topHero(o).replace('class="big"', 'class="big dn-hot-w" style="position:relative;z-index:3;padding:2px 8px;margin-left:-8px"');
const FADE = 'opacity:.32';
const TAP = '<i class="dn-tap"></i>';
/** Tonight's bar, with one part lit and the rest faded: 'rebuy' | 'admin' | 'cashout' (the drawer open) | ''. */
function gBar(live, lit = '') {
  const disc = (open) => `${ico(open ? 'chevronDown' : 'chevronUp', 16)}<b>Table admin</b><span>${open ? '' : 'seat · cash out · end'}</span>`;
  const head = lit === 'admin'
    ? `<button type="button" class="disc dn-hot dn-ink"${on(live, 'go5')} style="width:100%;position:relative">${disc(false)}${TAP.replace('class="dn-tap"', 'class="dn-tap" style="right:auto;left:46%"')}</button>`
    : `<div class="disc" style="${lit === 'cashout' ? '' : FADE}">${disc(lit === 'cashout')}</div>`;
  const drawer = lit !== 'cashout' ? '' : [`<div style="${FADE}">${drawerRow('person', 'Seat a player')}</div>`,
    `<button type="button" class="drow dn-hot dn-ink"${on(live, 'go6')} style="width:100%;position:relative">${ico('cashOut', 18)}<span>Cash out a player</span>${TAP}</button>`,
    `<div style="${FADE}">${drawerRow('rules', 'Money rules')}${drawerRow('pass', 'Pass the game')}${drawerRow('clock', 'End this poker night', { hold: true, sub: 'Hold 1.5s · counting starts, no rebuys' })}</div>`].join('');
  const rebuy = lit === 'rebuy'
    ? `<button type="button" class="act dn-hot dn-ink"${on(live, 'go4')} style="position:relative">${ico('plus', 20)}<span>Rebuy</span>${TAP}</button>`
    : `<div class="act" style="${FADE}">${ico('plus', 20)}<span>Rebuy</span></div>`;
  return `<div class="bar">${head}${drawer}<div class="acts">${rebuy}<div class="act sec" style="${FADE}">${ico('receipt', 20)}<span>Bill</span></div></div></div>`;
}
function guide(n, live = false) {
  /* The scrim sits over the whole screen under the band, the lifted target and the bar; `over` is a bubble set against the screen rather than the sheet. */
  const frame = (o, over = '') => inTop(push(o), band.replace('margin:0 -18px 8px', 'position:relative;z-index:3;margin:0 -18px 8px'))
    .replace('<div class="scr">', `<div class="scr"><div style="position:absolute;inset:0;background:var(--scrim);z-index:2"></div>${over}`);
  const role = '<b>You’re recording</b> · started 14:07';
  const before = playing.map(([name, amount]) => row({ name, amount }));
  const after = [row({ name: 'Petr', amount: '$1,500' }), row({ name: 'Lena', amount: '$1,000' }), row({ name: 'Ivo', amount: '$1,000' }), row({ name: 'Andro', amount: '$500' }),
    row({ name: 'Tomáš', meta: 'buy-in + 1 rebuy', amount: '$1,000' })];
  const dana = row({ name: 'Dana', meta: '17:17 · out 2,120', amount: '+$1,620', tone: 'win' });
  const pot0 = { label: 'On the table', big: '$4,500', side: '$5,000 in play<br>5 seated · 1 out', shares: [1500, 1000, 1000, 500, 500] };
  const pot1 = { label: 'On the table', big: '$5,000', side: '$5,500 in play<br>5 seated · 1 out', shares: [1500, 1000, 1000, 500, 1000] };
  const tonight = (o) => ({ title: 'Tonight', trailing: topPill('3h 16m'), sub: role, ...o });
  if (n === 1) return frame(tonight({ extra: hotHero(pot0),
    body: [bubble(1, 'The pot', 'Everything bought in that is still on the table. It moves by itself as you record rebuys and cash-outs.', live, { arrow: 'up', ax: 36, pos: 'top:12px' }),
      label('Still playing · 5'), card(before)], bar: gBar(live) }));
  if (n === 2) return frame(tonight({ extra: topHero(pot0),
    body: [label('Still playing · 5'), lift(card(before.slice(0, 3))),
      bubble(2, 'One row, one player', 'The figure is what they are in for tonight. Tap a name to see their buy-ins and rebuys, or to fix a mistake.', live, { arrow: 'up', ax: 36, pos: 'top:198px' })], bar: gBar(live) }));
  if (n === 3) return frame(tonight({ extra: topHero(pot0),
    body: [label('Still playing · 5'), card(before.slice(0, 4).concat(row({ name: 'Tomáš', meta: 'out of chips', amount: '$500' }))),
      bubble(3, 'Rebuy is the big one', 'Tomáš is out of chips and wants another $500. Every chip sold goes through this button, the moment it happens.', live, { ax: 70, tap: 'Tap Rebuy' })], bar: gBar(live, 'rebuy') }));
  if (n === 4) return frame(tonight({ trailing: topPill('3h 18m'), extra: topHero({ ...pot1, big: '<span class="dn-pop" style="display:inline-block">$5,000</span>' }),
    body: [label('Still playing · 5'), card(after),
      bubble(4, 'Everything else is in Table admin', 'Seat a late player, cash one out, change the money rules, end the night. Lena is leaving, so open it.', live, { ax: 30, tap: 'Tap Table admin' })], bar: gBar(live, 'admin') }));
  if (n === 5) return frame(tonight({ trailing: topPill('3h 18m'), extra: topHero(pot1), body: [label('Still playing · 5'), card(after)], bar: gBar(live, 'cashout') }),
    bubble(5, 'Cash out a player', 'Pick Lena and type what she has in chips. The app works out what she won.', live, { ax: 30, pos: 'bottom:372px', tap: 'Tap Cash out' }));
  if (n === 6) return frame(tonight({ trailing: topPill('3h 21m'), extra: topHero({ label: 'On the table', big: '$4,000', side: '$5,500 in play<br>4 seated · 2 out', shares: [1500, 1000, 500, 1000] }),
    body: [bubble(6, 'Cashed out, and what they won', 'A player who leaves drops to this list with their result in green or grey. They are done; the rest play on.', live, { ax: 36, pos: 'top:12px' }),
      `<div style="height:170px"></div>`, label('Cashed out · 2'),
      lift(card([dana, `<div class="dn-pop">${row({ name: 'Lena', meta: '17:28 · out 1,430', amount: '+$430', tone: 'win' })}</div>`]))], bar: gBar(live) }));
  if (n === 7) return frame({ title: 'Count up', sub: 'Ended 17:40 · 4 stacks',
    extra: hotHero({ label: 'Left to count', big: '$0', side: '$5,500 bought in<br>$5,500 counted', shares: [2120, 1430, 900, 830, 220] }),
    body: [bubble(7, 'The count has to reach $0', 'Type each stack as it is counted. This figure is what is still missing; at $0 the money in matches the money out.', live, { arrow: 'up', ax: 36, pos: 'top:12px', tap: 'Tap the bar' }),
      `<div style="height:160px"></div>`,
      card([['Petr', '$900'], ['Andro', '$830'], ['Ivo', '$220'], ['Tomáš', '$0']].map(([name, amount]) => row({ name, amount })))],
    bar: `<div class="bar"><div class="acts"><button type="button" class="act dn-hot dn-ink"${on(live, 'go8')} style="position:relative"><span>Close the count</span>${TAP}</button></div></div>` });
  return frame({ title: 'Who pays whom', sub: '5 transfers',
    body: [lift(card([['Tomáš', 'Dana', '$1,000'], ['Ivo', 'Dana', '$620'], ['Petr', 'Andro', '$330'], ['Petr', 'Lena', '$270'], ['Ivo', 'Lena', '$160']].map(transfer))),
      bubble(8, 'The fewest transfers that clear it', 'Each row is one payment. Tap a row when the money has moved. That is a whole night, and nothing here was saved.', live, { arrow: 'up', ax: 36, pos: 'top:264px' })],
    bar: bar('Start a real session') });
}

/* ── the three concepts ───────────────────────────────────────────────── */

const GUIDE_NAMES = ['The pot', 'One row, one player', 'Rebuy', 'Table admin', 'Cash out a player', 'Cashed out', 'Count up', 'Who pays whom'];
export const CONCEPTS = [
  { id: 'a', title: 'A · Demo table', line: 'A sealed, made-up night. For someone who has not hosted yet.' },
  { id: 'b', title: 'B · Practice night', line: 'Your own group and rules, on a table that is never written to the book. For testing.' },
  { id: 'c', title: 'C · Guided night', line: 'The demo table with a coach: four tasks, then a real session.' },
  { id: 'g', title: 'The guided demo, step by step', line: 'The eight steps of row A’s playable artboard, as stills. Comment on the step you mean.' },
];

export const SCREENS = [
  /* Owner's comment on the canvas, 17 December: the option appears once the user opens the first session, not on Home. */
  { c: 'a', id: 'a-home', name: 'New session · the first time', note: 'The offer appears when the host opens their first session, at the head of the sheet, and is dashed because it creates something. Home stays as it is. After the first recorded session it leaves this sheet: three places it could go are drawn to the right.',
    flags: ['“Try a demo night first” and its line'],
    html: sheet({ behind: 'Friday at Andro’s', title: 'New session', sub: 'Friday at Andro’s',
      body: [dashed('Try a demo night first', 'Six made-up players, three hours in. Nothing is saved.'), summary.replace('Kitchen &amp; drinks, Group piggy bank', 'no money rules yet'),
        label('Who is playing', { quiet: true }), note('Tap a name to seat them at the standard buy-in.'),
        `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><span class="chip" style="justify-content:space-between">Andro<span class="muted">${ico('plus', 13)}</span></span><span class="chip dash">${ico('plus', 13)}Someone new</span></div>`],
      bar: bar('Pick who is playing', { blocked: true }) }) },
  { c: 'a', id: 'a-tonight', name: 'Demo night · guided, play it', frames: (live) => Array.from({ length: GUIDE_STEPS }, (_, k) => guide(k + 1, live)),
    note: 'Playable: press Play. The demo table with its band, and a guide that points: a bubble with an arrow at one control at a time, what it is for, and either Next or a tap on the control itself. A scrim covers the screen and the one thing being explained is lifted above it. Eight steps over Tonight, Count up and Who pays whom; each is a still in the last row. Decided by the owner, 17 December: demo plus guide.',
    flags: ['The band: “DEMO · nothing here is saved · Leave”', 'All eight bubbles’ words', '“Skip the guide”, “Next”, “Go through it again”', '“Close the count”'],
    html: guide(3) },
  { c: 'a', id: 'a-leave', name: 'Leave the demo?', note: 'One sheet, two ways out. It says in rows what the demo left behind, which is nothing.',
    flags: ['The whole sheet'],
    html: sheet({ behind: 'Tonight', title: 'Leave the demo?', sub: 'The demo night is thrown away. It was never in your group, your sessions or anybody’s stats.',
      body: [leaves([['Sent to the group', 'nothing'], ['Kept on this phone', 'nothing']]), button('Start it over', { icon: 'restart' })],
      bar: bar('Leave the demo') }) },

  /* After the first recorded session the demo moves somewhere deeper. Three places, to choose from. */
  { c: 'a', opt: 1, id: 'a-opt-tools', name: 'Option 1 · a tile in Poker tools', note: 'Beside the other things that never touch the ledger. Members reach it too, not only the host. One tap from Home.',
    flags: ['The “Demo night” tile and its line'],
    html: push({ title: 'Poker tools', sub: 'nothing here touches the ledger',
      body: `<div class="tiles">${tile('Calculator', 'hand and pot odds', 'calculator', 'tools')}${tile('Rulings', 'look up a ruling', 'rulings', 'tools')}${tile('Boosters', 'bomb pots and more', 'boosters', 'tools')}${tile('Demo night', 'a made-up table, nothing saved', 'session', 'tools')}</div>` }) },
  { c: 'a', opt: 2, id: 'a-opt-settings', name: 'Option 2 · a row in Settings', note: 'The deepest of the three: out of the way of every night, and found only by someone looking. Admin and member both see it.',
    flags: ['“Try it out”', 'The “Demo night” row and its value'],
    html: push({ title: 'Settings', sub: 'The Thursday game · you are admin',
      body: [label('The group', { quiet: true }), card([row({ name: 'Group name', value: 'The Thursday game' }), row({ name: 'Currency', value: 'USD · US Dollar' })]),
        label('The money', { quiet: true }), card([row({ name: 'Standard buy-in', value: '$500' }), row({ name: 'Money rules' })]),
        label('Try it out', { quiet: true }), card(row({ name: 'Demo night', value: 'nothing is saved' }))] }) },
  { c: 'a', opt: 3, id: 'a-opt-new', name: 'Chosen · a dashed pill in New session', note: 'Decided by the owner, 17 December: after the first recorded session the demo stays in New session, as a dashed pill under the seating. Dashed is the app’s mark for “creates something”, the same as Someone new.',
    flags: ['“Try a demo night”'],
    html: sheet({ behind: 'The Thursday game', title: 'New session', sub: 'The Thursday game',
      body: [summary, label('Who is playing', { quiet: true }),
        card([seat('Dana', '', '$500'), seat('Andro', 'host', '$500'), seat('Lena', '$300 above the standard', '$800')]),
        `<div style="display:flex;justify-content:center"><span class="chip dash">${ico('plus', 13)}Try a demo night</span></div>`],
      bar: bar('Open the table · 3 seated', { line: '$1,800 on the table' }) }) },
  /* Owner's third comment, on option 3's quiet line: "this layout but try more buttyon styles for demo". Same sheet, four more ways to draw the control. */
  ...[
    ['a-btn-outline', '3a · outlined button', 'The kit’s secondary button, full width, with the spade card. The loudest of the four in the content: it reads as a second way to start, level with the seating.', button('Try a demo night instead', { icon: 'spadeCard' }), null],
    ['a-btn-dashed', '3b · dashed pill, chosen', 'Chosen by the owner, 17 December. Dashed is the app’s mark for “creates something”, the same as Someone new. Small and centred, so it reads as an extra, not a step.', `<div style="display:flex;justify-content:center"><span class="chip dash">${ico('plus', 13)}Try a demo night</span></div>`, null],
    ['a-btn-card', '3c · lifted row with the drawing', 'A card like every other group on the sheet, with the session drawing and the ink plus. It explains itself in a second line, at the cost of the most height.', `<div class="card" style="display:flex;align-items:center;gap:10px;padding:8px 12px 8px 6px"><span style="flex:none;width:44px;height:44px;display:grid;place-items:center;overflow:hidden">${art('session', 44)}</span><div style="flex:1;min-width:0"><b style="display:block;font:700 15.5px/1.2 var(--head)">Try a demo night</b><span class="muted" style="font-size:12.5px">made-up · nothing is saved</span></div><span style="width:28px;height:28px;border-radius:50%;background:var(--pri);color:var(--onpri);display:grid;place-items:center;flex:none">${ico('plus', 15)}</span></div>`, null],
    ['a-btn-bar', '3d · beside the action, on the bar', 'Nothing in the content: the bar splits, as Tonight’s does for Rebuy and Bill, and Demo is the named secondary. Closest to the thumb, and closest to a mis-tap.', '', barSplit('Open the table · 3', { label: 'Demo', icon: 'spadeCard' }).replace('<div class="acts">', '<div class="line">$1,800 on the table</div><div class="acts">')],
  ].map(([id, name, why, foot, foot2], k) => ({ c: 'a', opt: 4 + k, id, name: `Option ${name}`, note: why, flags: ['The control’s words'],
    html: sheet({ behind: 'The Thursday game', title: 'New session', sub: 'The Thursday game',
      body: [summary, label('Who is playing', { quiet: true }), card([seat('Dana', '', '$500'), seat('Andro', 'host', '$500'), seat('Lena', '$300 above the standard', '$800')]), foot],
      bar: foot2 ?? bar('Open the table · 3 seated', { line: '$1,800 on the table' }) }) })),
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
  { c: 'c', id: 'c-step', name: 'Walk-through · play it', frames: (live) => [1, 2, 3, 4].map((n) => walk(n, live)), note: 'Playable: press Play on this artboard. Each step has a drawing, the control it names pulses, and tapping it does the thing: the figures move and the next step arrives. The segments at the head of the card jump between steps.',
    flags: ['The four coach cards’ words', '“Walk-through · made-up table”', '“Skip the walk-through”', '“Close the count”'],
    html: walk(1) },
  { c: 'c', id: 'c-done', name: 'Who pays whom · step 4 of 4', note: 'The last step hands over. The bar, which is always the action, becomes the real one.',
    flags: ['The coach card’s words', '“Walk through it again”', '“Start a real session”'],
    html: walk(4) },
  ...GUIDE_NAMES.map((name, k) => ({ c: 'g', id: `g-step-${k + 1}`, name: `Step ${k + 1} · ${name}`, note: '', flags: [], html: guide(k + 1) })),
];

/* ── index.html: every phone, light above dark ────────────────────────── */

const strip = (cls) => CONCEPTS.map((c) => `<section class="${cls}" style="padding:18px;background:${cls ? '#10131A' : '#F4F5F7'}"><h2 style="font:700 18px Inter,sans-serif;margin:0 0 4px;color:${cls ? '#fff' : '#141A2A'}">${esc(c.title)}</h2><p style="font:400 13px Inter,sans-serif;margin:0 0 12px;color:#8a90a0">${esc(c.line)}</p><div style="display:flex;gap:18px;flex-wrap:wrap">${SCREENS.filter((s) => s.c === c.id).map((s) => `<figure style="margin:0;width:330px"><div>${s.html}</div><figcaption style="font:400 12.5px/1.4 Inter,sans-serif;color:#8a90a0;padding:8px 4px"><b>${esc(s.name)}</b><br>${esc(s.note)}</figcaption></figure>`).join('')}</div></section>`).join('');
const stepsOf = (cls, head, frames) => `<section class="${cls}" style="padding:18px;background:${cls ? '#10131A' : '#F4F5F7'}"><h2 style="font:700 18px Inter,sans-serif;margin:0 0 12px;color:${cls ? '#fff' : '#141A2A'}">${head}</h2><div style="display:flex;gap:18px;flex-wrap:wrap">${frames.map((html, k) => [k + 1, html]).map(([n, html]) => `<figure style="margin:0;width:330px"><div>${html}</div><figcaption style="font:400 12.5px Inter,sans-serif;color:#8a90a0;padding:8px 4px"><b>Step ${n}</b></figcaption></figure>`).join('')}</div></section>`;
const steps = (cls) => stepsOf(cls, 'C · the earlier walk-through, step by step', [1, 2, 3, 4].map((n) => walk(n)));
writeFileSync(join(here, 'index.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Demo night — concepts</title><link rel="stylesheet" href="${FONTS}"><style>body{margin:0}${CSS}${WALK_CSS}</style>${strip('')}${steps('')}${strip('dark')}${steps('dark')}</html>\n`);
console.log('wrote index.html', SCREENS.length, 'phones');

/* ── the canvas: one artboard a phone, one row a concept ──────────────── */
const at = process.argv.indexOf('--canvas');
if (at > 0) {
  const root = join(process.argv[at + 1], 'project');
  mkdirSync(root, { recursive: true });
  const W = 330, H = 760, GAP = 80, ROW = H + 640;
  if (/\{\{|\}\}/.test(SCREENS.map((s) => s.html).join(''))) throw new Error('a phone holds a template hole');
  const liveHtml = (s) => s.frames(true).map((html, k) => `<sc-if value="{{ is${k + 1} }}" hint-placeholder-val="{{ ${k === 0} }}">${html}</sc-if>`).join('\n');
  const css = (CSS + WALK_CSS).replace(/\}\}/g, '} }');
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
<div class="{{theme}}" style="width: ${W}px; height: ${H}px">${s.frames ? liveHtml(s) : s.html}</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"dark":{"editor":"boolean","default":false},"$preview":{"width":${W},"height":${H}}}'>
class Component extends DCLogic {
renderVals() {
${s.frames ? `const at = (this.state && this.state.step) || 1;
const v = { theme: this.props.dark ? 'dark' : '' };
for (let n = 1; n <= ${s.frames(false).length}; n++) { v['is' + n] = at === n; v['go' + n] = () => this.setState({ step: n }); }
return v;` : `return { theme: this.props.dark ? 'dark' : '' };`}
}
}
</script>
</body>
</html>
`;
  const boards = {}, order = [], notes = {};
  CONCEPTS.forEach((c, r) => {
    const y = r * ROW;
    notes[`t-${c.id}`] = { x: 0, y: y - 260, text: c.title, kind: 'title1', maxW: (c.id === 'g' ? GUIDE_STEPS : 3) * (W + GAP) - GAP };
    SCREENS.filter((s) => s.c === c.id).forEach((s, k) => {
      const i = s.opt ? 3 + s.opt : k; // options sit past the concept's sticky, which is at column 3
      const name = s.id === 'a-home' ? 'Main.dc.html' : `${s.id}.dc.html`;
      writeFileSync(join(root, name), file(s));
      boards[name] = { x: i * (W + GAP), y, w: W, h: H, title: s.name, radius: 46, ...(s.frames ? { is_interactive: true } : {}) };
      order.push(name);
      if (s.note) notes[`n-${s.id}`] = { x: i * (W + GAP), y: y + H + 40, w: W, text: s.flags.length ? `${s.note}\n\nNew words, draft: ${s.flags.join('; ')}.` : s.note, size: 's' };
    });
    if (SCREENS.some((s) => s.c === c.id && s.opt)) notes[`o-${c.id}`] = { x: 4 * (W + GAP), y: y - 260, text: 'After the first recorded session: where it goes', kind: 'title1', maxW: 3 * (W + GAP) - GAP };
    if (SCREENS.some((s) => s.c === c.id && s.opt > 3)) notes[`o2-${c.id}`] = { x: 7 * (W + GAP), y: y - 260, text: 'Option 3, the control drawn four more ways', kind: 'title1', maxW: 4 * (W + GAP) - GAP };
    notes[`c-${c.id}`] = { x: (c.id === 'g' ? GUIDE_STEPS : 3) * (W + GAP), y, w: 330, text: c.line, fill: ['gray', 'blue', 'green', 'orange'][r] };
  });
  writeFileSync(join(root, 'canvas.json'), JSON.stringify({ v: 3, createdOnFiles: { v: 1, at: new Date().toISOString() }, title: 'Demo night — concepts', launch: { view: 'canvas' }, pages: [], boards, order, notes, designSystems: [] }, null, 1));
  console.log('wrote canvas', root, order.length, 'artboards');
}
