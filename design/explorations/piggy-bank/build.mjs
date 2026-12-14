/**
 * The piggy bank board: the piggy bank as a place with a balance, who put in
 * how much, what came out, and a menu of further figures to choose from.
 *
 *   node design/explorations/piggy-bank/build.mjs
 *   node design/explorations/piggy-bank/build.mjs --canvas <dir>   # also one .dc.html artboard per phone
 *
 * Writes `index.html` beside this file. Every figure on the board is added up
 * here from BOOK below, so the phones agree with each other; none is typed in.
 * Nothing here is the app, and BOOK is a sample: only its last night is the
 * seeded canonical night.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CSS, FONTS, push, sheet, bar, label, card, row, note, chips, toggle, ico, topHero, seg } from '../full-board/kit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const $ = (n) => `${n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString('en-US')}`;
const plus = (n) => `+${$(n)}`;
const sum = (xs) => xs.reduce((a, b) => a + b, 0);

/* ── the sample book ──────────────────────────────────────────────────────
 * Six nights of a 5% piggy bank. `wins` is each winner's win; the piggy bank
 * takes 5% of each, to the dollar. 20 Nov is the canonical night ($126: Dana
 * 81, Andro 23, Lena 22). `extra` is other money in, `out` is a spend the
 * piggy bank covered, `owed` is a transfer to the holder not yet marked paid.
 */
const RATE = 5, HOLDER = 'Radka', GROUP = 'The Thursday game';
const PEOPLE = ['Dana', 'Andro', 'Lena', 'Tomáš', 'Ivo', 'Petr'];
const BOOK = [
  { date: 'Fri 16 Oct', wins: { Lena: 960, Andro: 320, Ivo: 220 } },
  { date: 'Fri 23 Oct', wins: { Dana: 1400, Ivo: 700 }, out: { note: 'Venue', amount: 120 } },
  { date: 'Fri 30 Oct', wins: { Andro: 1040, Tomáš: 540, Petr: 180 }, extra: { kind: 'Count written off', amount: 15 } },
  { date: 'Fri 6 Nov', wins: { Petr: 900, Dana: 600, Lena: 240 }, out: { note: 'Drinks', amount: 60 }, off: ['Ivo'] },
  { date: 'Fri 13 Nov', wins: { Tomáš: 1280, Ivo: 360 }, extra: { kind: 'Rounding', amount: 4 }, off: ['Petr'] },
  { date: 'Fri 20 Nov', wins: { Dana: 1620, Andro: 460, Lena: 430 }, owed: 'Tomáš' },
];
const cut = (win) => Math.round((win * RATE) / 100);
let running = 0;
const NIGHTS = BOOK.map((n) => {
  const paid = Object.entries(n.wins).map(([who, win]) => ({ who, win, put: cut(win) }));
  const fromWins = sum(paid.map((p) => p.put));
  const inn = fromWins + (n.extra?.amount ?? 0), out = n.out?.amount ?? 0;
  running += inn - out;
  return { ...n, paid, fromWins, inn, outAmt: out, balance: running };
});
const T = {
  fromWins: sum(NIGHTS.map((n) => n.fromWins)),
  extra: sum(NIGHTS.map((n) => n.extra?.amount ?? 0)),
  out: sum(NIGHTS.map((n) => n.outAmt)),
  won: sum(NIGHTS.flatMap((n) => n.paid.map((p) => p.win))),
};
T.inn = T.fromWins + T.extra;
T.balance = T.inn - T.out;
const LAST = NIGHTS.at(-1);
T.owed = LAST.fromWins;
const WHO = PEOPLE.map((name) => {
  const rows = NIGHTS.flatMap((n) => n.paid.filter((p) => p.who === name).map((p) => ({ ...p, date: n.date })));
  const put = sum(rows.map((r) => r.put));
  return { name, rows, put, nights: rows.length, share: Math.round((put / T.fromWins) * 100), avg: Math.round(put / rows.length) };
}).sort((a, b) => b.put - a.put);
const BIG = [...NIGHTS].sort((a, b) => b.inn - a.inn)[0];
const AVG = Math.round(T.inn / NIGHTS.length);
const nightsWord = (n) => `${n} night${n === 1 ? '' : 's'}`;
if (LAST.fromWins !== 126 || sum(WHO.map((w) => w.put)) !== T.fromWins) throw new Error('the sample book does not add up');

/* ── this board's own parts, in the kit's variables ──────────────────── */
const OWN = `
.fb .body.scroll{overflow:hidden}
.fb .stat3 b .m{font-size:inherit;color:inherit}
.fb .pb-owed{display:flex;align-items:center;gap:7px;font-size:12.5px;color:var(--muted);margin-top:10px;padding-top:10px;border-top:1px solid var(--line)}
.fb .pb-owed b{color:var(--text);font-weight:700}
.fb .pb-who{padding:6px 0;border-bottom:1px solid var(--line)}
.fb .pb-who:last-child{border-bottom:0}
.fb .pb-who .t{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-weight:600;font-size:15.5px}
.fb .pb-who .t b{font:700 16.5px/1.1 var(--head);font-variant-numeric:tabular-nums}
.fb .pb-who .u{display:flex;justify-content:space-between;gap:10px;font-size:11.5px;color:var(--muted);margin-top:3px}
.fb .pb-track{height:4px;border-radius:2px;background:var(--raised);margin-top:4px}
.fb .pb-track i{display:block;height:100%;border-radius:2px;background:var(--text)}
.fb .pb-stack{display:flex;gap:2px;height:10px;border-radius:5px;overflow:hidden}
.fb .pb-stack i{display:block;background:var(--text)}
.fb .pb-tbl{display:grid;grid-template-columns:1fr 52px 56px 60px;gap:0 6px;align-items:baseline}
.fb .pb-tbl>span{padding:9px 0;border-bottom:1px solid var(--line);font-size:14.5px}
.fb .pb-tbl>span.h{font:700 10px/1 var(--body);letter-spacing:.1em;text-transform:uppercase;color:var(--muted);padding:2px 0 8px}
.fb .pb-tbl>span.r{text-align:right;font-family:var(--head);font-variant-numeric:tabular-nums}
.fb .pb-tbl>span.n{font-weight:600;display:flex;align-items:center;gap:7px}
.fb .pb-tbl>span.n i{width:8px;height:8px;border-radius:2px;background:var(--text);flex:none}
.fb .pb-tbl>span.b{font-weight:700}
.fb .pb-tbl>span.last{border-bottom:0}
.fb .pb-tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.fb .pb-tile{background:var(--card);border-radius:14px;box-shadow:var(--lift);padding:11px 12px 12px;min-width:0;position:relative}
.fb .pb-tile .c{font:700 10px/1.2 var(--body);letter-spacing:.1em;text-transform:uppercase;color:var(--muted);padding-right:26px}
.fb .pb-tile .f{font:700 22px/1.1 var(--head);letter-spacing:-.02em;font-variant-numeric:tabular-nums;margin-top:8px}
.fb .pb-tile .s{font-size:11.5px;line-height:1.35;color:var(--muted);margin-top:4px}
.fb .pb-tile .k{position:absolute;top:9px;right:9px;font:700 10px/1 var(--body);padding:4px 5px;border-radius:5px;background:var(--raised);color:var(--muted)}
.fb .pb-cap{font:700 10px/1 var(--body);letter-spacing:.1em;text-transform:uppercase;color:var(--muted);margin-bottom:6px}
.fb .pb-in{color:var(--text)}
`;

/* ── parts ────────────────────────────────────────────────────────────── */
const hero = (big, side) => topHero({ label: 'In the piggy bank', big, side });
const heroFull = hero($(T.balance), `${HOLDER} holds it<br>${nightsWord(NIGHTS.length)} since 16 Oct`);

/** In, out and what the holder has, then what is still on its way to them and from whom. */
const inOut = card(`<div class="stat3"><div><b class="num">${$(T.inn)}</b><span>put in</span></div><div><b class="num">${$(T.out)}</b><span>paid out</span></div><div><b class="num">${$(T.balance - T.owed)}</b><span>with ${HOLDER}</span></div></div><div class="pb-owed">${ico('clock', 14)}<span><b>${$(T.owed)}</b> still to reach ${HOLDER} · ${LAST.owed}</span></div>`, { pad: true });

/** Option A: one row a person, a bar for their share of everything put in. */
const whoRows = card(WHO.map((w) => `<div class="pb-who"><div class="t"><span>${w.name}</span><b>${$(w.put)}</b></div><div class="pb-track"><i style="width:${Math.round((w.put / WHO[0].put) * 100)}%"></i></div><div class="u"><span>${nightsWord(w.nights)} · ${$(w.avg)} a night</span><span>${w.share}%</span></div></div>`), { style: 'padding:2px 12px' });

/** Option B: one bar for the whole pot, then a table: nights, a night, total. */
const SHADE = [1, 0.78, 0.6, 0.45, 0.32, 0.2];
const whoTable = card([
  `<div class="pb-stack">${WHO.map((w, i) => `<i style="flex:${w.put};opacity:${SHADE[i]}"></i>`).join('')}</div>`,
  `<div class="pb-tbl" style="margin-top:14px"><span class="h">Player</span><span class="h r" style="font-family:var(--body)">Nights</span><span class="h r" style="font-family:var(--body)">A night</span><span class="h r" style="font-family:var(--body)">Put in</span>${WHO.map((w, i) => { const l = i === WHO.length - 1 ? ' last' : ''; return `<span class="n${l}"><i style="opacity:${SHADE[i]}"></i>${w.name}</span><span class="r muted${l}">${w.nights}</span><span class="r muted${l}">${$(w.avg)}</span><span class="r b${l}">${$(w.put)}</span>`; }).join('')}</div>`,
], { pad: true, style: 'padding:14px 12px 4px' });

/** One night in the book: what went in, what else moved, and the balance it left. */
const nightRows = [...NIGHTS].reverse().flatMap((n) => [
  row({ name: n.date, meta: n.paid.map((p) => p.who).join(', '), amount: plus(n.fromWins), under: n.extra || n.out ? '' : `balance ${$(n.balance)}` }),
  n.extra ? row({ lead: ico(n.extra.kind === 'Rounding' ? 'percent' : 'pencil', 16), name: n.extra.kind, meta: n.extra.kind === 'Rounding' ? 'the remainder' : 'a gap in the count', amount: plus(n.extra.amount), under: `balance ${$(n.balance)}` }) : '',
  n.out ? row({ lead: ico(n.out.note === 'Drinks' ? 'drinks' : 'receipt', 16), name: n.out.note, meta: 'from the piggy bank', amount: $(-n.out.amount), tone: 'loss', under: `balance ${$(n.balance)}` }) : '',
]).filter(Boolean);

const tile = (k, cap, fig, sub) => `<div class="pb-tile"><span class="k">${k}</span><div class="c">${cap}</div><div class="f">${fig}</div><div class="s">${sub}</div></div>`;
const offCount = PEOPLE.map((p) => [p, NIGHTS.filter((n) => n.off?.includes(p)).length]).filter(([, c]) => c);
const METRICS = [
  ['M1', 'A night', $(AVG), `on average, over ${nightsWord(NIGHTS.length)}`, 'Average going in per night. Simple, and it makes the pace of the pot obvious.'],
  ['M2', 'Biggest night', $(BIG.inn), `${BIG.date}`, 'The largest single night. Opens that night.'],
  ['M3', 'Put in most', WHO[0].name, `${$(WHO[0].put)} · ${WHO[0].share}% of it`, 'The leader, stated once at the top instead of read off the list.'],
  ['M4', 'Of all winnings', `${((T.fromWins / T.won) * 100).toFixed(1)}%`, `${$(T.fromWins)} of ${$(T.won)} won`, 'What the rule really takes: the rate against every dollar won. Differs from 5% only by rounding and people sitting out.'],
  ['M5', 'Where it came from', $(T.fromWins), `from wins · ${$(T.extra)} rounding and write-offs`, 'Money in by source: the cut of wins, rounding remainders, a count written off.'],
  ['M6', 'Paid out', $(T.out), `${NIGHTS.filter((n) => n.out).length} spends · ${NIGHTS.filter((n) => n.out).map((n) => n.out.note).join(', ')}`, 'What the piggy bank has bought. Already on the first screen as one of three figures; here with what it was.'],
  ['M7', 'Sat out', `${sum(offCount.map(([, c]) => c))} times`, offCount.map(([p, c]) => `${p} ${c}`).join(' · '), 'How often “Off for tonight” was used, and for whom. Answers “why is Petr so low?” before it is asked.'],
  ['M8', 'At this pace', $(T.balance + AVG * 4), 'in the pot four nights from now', 'A projection from the average night. Only worth it if the group saves towards something.'],
];
const metricTiles = `<div class="pb-tiles">${METRICS.map(([k, c, f, s]) => tile(k, c, f, s)).join('')}</div>`;

const dana = WHO.find((w) => w.name === 'Dana');
const TOP = { title: 'Piggy bank', sub: GROUP, subRight: `<span class="tbtn">${ico('rules', 18)}</span>` };

/* ── the phones ───────────────────────────────────────────────────────── */
const SCREENS = [
  { id: 'place', sec: 'place', name: '1 · The piggy bank', nav: 'push',
    note: 'A place, so it is pushed and has no bar. The balance is the one big figure, on the ink. Under it: what went in, what was paid out, and how much of it the holder actually has. Then everyone who put in, largest first.',
    html: push({ ...TOP, extra: heroFull, body: [inOut, label('Who put in', { right: $(T.fromWins) }), whoRows] }) },
  { id: 'place-nights', sec: 'place', name: '2 · Scrolled: night by night', nav: 'push', allowOverflow: true,
    note: 'The same screen further down. Every night with who paid in, anything else that moved (rounding, a count written off, a spend the piggy bank covered), and the balance it left. A night opens its settled page.',
    html: push({ ...TOP, extra: heroFull, body: [label('Night by night', { right: nightsWord(NIGHTS.length) }), card(nightRows)] }) },
  { id: 'who-b', sec: 'who', name: '3 · Who put in, option B: a table', nav: 'push',
    note: 'Instead of a bar per person: one bar for the whole pot, shaded by share, and a table with nights, the average and the total. More figures in less height; the bar per person in option A reads faster at a glance.',
    html: push({ ...TOP, extra: heroFull, body: [inOut, label('Who put in', { right: $(T.fromWins) }), whoTable] }) },
  { id: 'person', sec: 'who', name: '4 · One player', nav: 'sheet',
    note: 'Tapping a name. Each night they won, the win and what came off it. A night they lost or sat out is not listed: the piggy bank is charged on wins.',
    html: sheet({ behind: 'Piggy bank', title: 'Dana', sub: `put in ${$(dana.put)}, ${dana.share}% of everything from wins`,
      body: [
        card(`<div class="stat3"><div><b class="num">${$(dana.put)}</b><span>put in</span></div><div><b class="num">${dana.nights} of ${NIGHTS.length}</b><span>nights</span></div><div><b class="num">${$(dana.avg)}</b><span>a night</span></div></div>`, { pad: true }),
        label('Night by night', { quiet: true }),
        card([...dana.rows].reverse().map((r) => row({ name: r.date, meta: `won +${r.win.toLocaleString('en-US')} · ${RATE}%`, amount: $(r.put) }))),
        card(row({ name: 'Pays into the piggy bank', trail: toggle(true) })),
      ] }) },
  { id: 'metrics', sec: 'metrics', name: '5 · More figures to choose from', nav: 'push', allowOverflow: true,
    note: 'Eight candidates, lettered so they can be picked by name. Not a screen to build as drawn: choose two to four and they join screen 1 as a row of tiles.',
    html: push({ ...TOP, extra: heroFull, body: [metricTiles] }) },
  { id: 'tonight', sec: 'tonight', name: '6 · Tonight’s sheet, with the balance', nav: 'sheet',
    note: 'Today’s sheet, unchanged except for one row: what is already in the piggy bank, which opens screen 1. Tonight’s own take is still not shown, because it does not exist until the count. The sheet’s closing note is left off the drawing for height; it stays.',
    html: sheet({ behind: 'Tonight', tall: true, title: 'The piggy bank',
      body: [
        card(`<div class="muted" style="font-size:12.5px;font-weight:600">Charged on every win</div><div class="split" style="align-items:flex-end;margin-top:6px"><span class="fig">${RATE}%</span><span class="muted" style="text-align:right;font-size:12.5px;line-height:1.5">winners only<br><span class="dimt">counted at settle-up</span></span></div>`, { pad: true }),
        card([
          row({ lead: ico('piggy', 18), name: 'In it before tonight', meta: `${nightsWord(NIGHTS.length)} · ${HOLDER} holds it`, amount: $(T.balance) }),
        ]),
        card([
          row({ name: 'Piggy bank on tonight', trail: toggle(true) }),
          row({ name: 'Charge', value: `${RATE}% of each win` }),
          row({ name: 'Who collects', value: HOLDER }),
        ]),
        label('Off for tonight', { quiet: true }),
        chips(PEOPLE.map((text) => ({ text, on: text === 'Petr' }))),
      ],
      bar: bar('Save for tonight') }) },
  { id: 'empty', sec: 'tonight', name: '7 · Nothing in it yet', nav: 'push',
    note: 'A group with a piggy bank rule and no settled night. The shapes of the two lists are not drawn: one sentence says when it fills.',
    html: push({ ...TOP, extra: hero('$0', `${HOLDER} holds it<br>no nights yet`), body: [note('Nothing in it yet. The first settled night with a winner puts something in, and it shows here with who it came from.')] }) },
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

/* ── the page ─────────────────────────────────────────────────────────── */
const SECTIONS = [
  ['place', 'The piggy bank as a place', 'Today the piggy bank is one sheet of rules. This makes it a screen you can open any day: what is in it, who holds it, who put in how much, and every night it grew or was spent from.'],
  ['who', 'Who put in how much', 'Two ways to draw the same list, and the sheet behind a name.'],
  ['metrics', 'Other figures', 'Suggestions. Each is one tile; pick by letter.'],
  ['tonight', 'Tonight’s sheet and the empty state', 'What changes on the sheet that exists today, and the screen before the first night.'],
];
const DECIDED = [
  ['It is a pushed screen', 'A place you can stay in, so Chrome A: back, no bar. Its rules stay on today’s sheet, reached from the round button at the top right.'],
  ['The balance is the headline', 'One big figure on the ink. docs/01-product-logic.md always said the piggy bank “carries over” with a balance; no screen showed it.'],
  ['Who put in, largest first', 'Per player: the total, their share of everything that came from wins, how many nights they paid in and the average.'],
  ['The balance is not the same as what the holder has', 'A transfer to the piggy bank that nobody marked paid is counted in the balance and shown apart, with who owes it.'],
  ['No figure for tonight', 'The sheet during a game shows what was in before tonight and nothing about tonight’s take. That rule of 11-bill-and-piggy-bank.md stands.'],
];
const OPEN = [
  ['Option A or B for the list', 'A bar per person (screen 1) or one bar and a table (screen 3).'],
  ['Which of M1 to M8', 'Two to four of the tiles on screen 5, or none.'],
  ['Where it opens from', 'Candidates: a fifth tile on the main menu; a row on The group; the “Group piggy bank” line on a settled night; the row on tonight’s sheet (drawn, screen 6).'],
  ['Who can see it', 'Drawn as open to every member, like the settled nights it is added up from. The alternative is the admin and the holder only.'],
  ['Paying out without a bill', 'Today money leaves the piggy bank only as a spend on a night’s bill. A withdrawal between nights has no entry to write, and is not drawn.'],
  ['Every word here is new', 'In the piggy bank, put in, paid out, with Radka, still to reach Radka, Who put in, Night by night, balance, from the piggy bank, Rounding, the remainder, Count written off, a gap in the count, In it before tonight, the empty-state sentence, and all eight tiles. None is from a handoff. “Piggy bank on tonight”, “Charge”, “Who collects”, “Off for tonight”, “Save for tonight” and “Pays into the piggy bank” are the app’s own.'],
  ['The figures are a sample', 'Only Fri 20 Nov ($126: Dana 81, Andro 23, Lena 22) is the seeded night. The five nights before it are made up so the lists have something to show; they add up, but they are not in the app.'],
];
const list = (items) => `<div class="pg-rules">${items.map(([b, t]) => `<div><b>${esc(b)}</b>${esc(t)}</div>`).join('')}</div>`;
const cell = (s) => `<figure class="cell" id="s-${s.id}"><div class="pg-ph">${s.html}</div>
  <figcaption><b>${esc(s.name)}</b><span class="pg-nt">${esc(s.note)}</span></figcaption></figure>`;
const metricList = `<div class="pg-rules">${METRICS.map(([k, c, , , why]) => `<div><b>${k} · ${esc(c)}</b>${esc(why)}</div>`).join('')}</div>`;

const page = `<title>Piggy bank</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="${FONTS}">
<style>
/* Layout: brief, a sticky strip, then one section per question, each a wrapping row of phones with captions; decided and open at the foot. */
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
${CSS}
${OWN}
</style>
<div class="pg-wrap">
<header>
  <div class="pg-eyebrow">Design exploration · 14 December 2026 · not a handoff</div>
  <h1>Piggy bank</h1>
  <p>The piggy bank gets a screen of its own: the balance, who holds it, who put in how much, and what it paid for. Then eight further figures to choose from. <b>No app screen has changed.</b></p>
</header>
<nav class="pg-strip" aria-label="Board">
  <b>Piggy bank</b>${SECTIONS.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('')}<a href="#decided">Decided</a><a href="#open">Open</a>
  <span class="pg-mode" role="group" aria-label="Phone theme"><button type="button" data-ph="light" aria-pressed="true">Light</button><button type="button" data-ph="dark" aria-pressed="false">Dark</button></span>
</nav>
${SECTIONS.map(([id, t, blurb]) => `<section id="${id}"><h2>${esc(t)}</h2><p>${esc(blurb)}</p>
  <div class="pg-grid phones">${SCREENS.filter((s) => s.sec === id).map(cell).join('')}</div>${id === 'metrics' ? metricList : ''}</section>`).join('\n')}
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
console.log('wrote index.html', SCREENS.length, 'phones ·', `balance ${$(T.balance)} = ${$(T.inn)} in − ${$(T.out)} out`);

/* ── the canvas: one artboard a phone ─────────────────────────────────── */
const at = process.argv.indexOf('--canvas');
if (at > 0) {
  const root = join(process.argv[at + 1], 'project');
  mkdirSync(root, { recursive: true });
  const W = 330, H = 760, GAP = 80;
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
  SCREENS.forEach((s, i) => {
    writeFileSync(join(root, names[i]), file(s));
    boards[names[i]] = { x: i * (W + GAP), y: 0, w: W, h: H, title: s.name, radius: 46 };
    order.push(names[i]);
    notes[`n-${s.id}`] = { x: i * (W + GAP), y: H + 40, w: W, text: s.note, size: 's' };
  });
  const wide = SCREENS.length * (W + GAP) - GAP;
  notes.title = { x: 0, y: -300, text: 'Piggy bank', kind: 'title1', maxW: wide };
  const sticky = (id, x, head, items, fill) => { notes[id] = { x, y: H + 520, w: 620, text: `${head}\n\n${items.map(([b, t]) => `${b}. ${t}`).join('\n\n')}`, size: 's', fill }; };
  sticky('decided', 0, 'What this draft decides', DECIDED, 'green');
  sticky('open', 700, 'Open questions', OPEN, 'orange');
  sticky('metrics', 1400, 'The eight figures on screen 5', METRICS.map(([k, c, , , why]) => [`${k} ${c}`, why]), 'blue');
  writeFileSync(join(root, 'canvas.json'), JSON.stringify({ v: 3, createdOnFiles: { v: 1, at: new Date().toISOString() }, title: 'Piggy bank — design board', launch: { view: 'canvas' }, pages: [], boards, order, notes, designSystems: [] }, null, 1));
  console.log('wrote canvas', root, order.length, 'artboards');
}
