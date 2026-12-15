/**
 * The group menu board: The group opens a list of sections (Players is one of
 * them), Leaderboards is a new one, and the group's settings move in from the
 * app's Settings.
 *
 *   node design/explorations/group-menu/build.mjs
 *   node design/explorations/group-menu/build.mjs --canvas <dir>   # also one .dc.html artboard per phone
 *
 * Writes `index.html` beside this file. Every figure on the board is added up
 * here from BOOK below, so the phones agree with each other; none is typed in.
 * Nothing here is the app, and BOOK is a sample: only the winners of its last
 * night are the seeded canonical night's.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CSS, FONTS, push, sheet, bar, label, card, row, note, toggle, ico, topHero, seg, topDropdown, quiet } from '../full-board/kit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const $ = (n) => `${n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString('en-US')}`;
const signed = (n) => (n > 0 ? `+${$(n)}` : $(n));
const tone = (n) => (n > 0 ? 'win' : n < 0 ? 'red' : '');
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const ord = (n) => `${n}${['th', 'st', 'nd', 'rd'][n % 10 > 3 || (n > 10 && n < 14) ? 0 : n % 10]}`;
const hm = (m) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;

/* ── the sample book ──────────────────────────────────────────────────────
 * Six nights. `res` is each player's game result that night and sums to zero;
 * somebody missing from it did not play. The winners are the piggy bank
 * board's, so the two boards describe the same book. Everyone is drawn as
 * staying the whole night, so hours are nights times `mins`.
 */
const GROUP = 'The Thursday game', ME = 'Andro', SEASON = '2026', PIGGY = 402, HOLDER = 'Radka';
const PEOPLE = ['Andro', 'Dana', 'Lena', 'Tomáš', 'Ivo', 'Petr', 'Radka'];
const BOOK = [
  { date: 'Fri 16 Oct', mins: 250, res: { Lena: 960, Andro: 320, Ivo: 220, Dana: -600, Tomáš: -500, Petr: -400 } },
  { date: 'Fri 23 Oct', mins: 215, res: { Dana: 1400, Ivo: 700, Andro: -500, Lena: -700, Tomáš: -400, Radka: -500 } },
  { date: 'Fri 30 Oct', mins: 240, res: { Andro: 1040, Tomáš: 540, Petr: 180, Dana: -760, Lena: -500, Radka: -500 } },
  { date: 'Fri 6 Nov', mins: 205, res: { Petr: 900, Dana: 600, Lena: 240, Andro: -640, Tomáš: -600, Radka: -500 } },
  { date: 'Fri 13 Nov', mins: 260, res: { Tomáš: 1280, Ivo: 360, Dana: -540, Andro: -300, Lena: -500, Radka: -300 } },
  { date: 'Fri 20 Nov', mins: 196, res: { Dana: 1620, Andro: 460, Lena: 430, Tomáš: -900, Ivo: -500, Petr: -610, Radka: -500 } },
];
for (const n of BOOK) if (sum(Object.values(n.res)) !== 0) throw new Error(`${n.date} does not sum to zero`);

/** The table over the first `k` nights, best net first. */
function standings(k) {
  return PEOPLE.map((name) => {
    const played = BOOK.slice(0, k).filter((n) => name in n.res);
    const rs = played.map((n) => n.res[name]);
    const net = sum(rs);
    return { name, net, nights: rs.length, won: rs.filter((r) => r > 0).length, lost: rs.filter((r) => r < 0).length,
      avg: rs.length ? Math.round(net / rs.length) : 0, mins: sum(played.map((n) => n.mins)), best: Math.max(...rs, 0) };
  }).filter((p) => p.nights > 0).sort((a, b) => b.net - a.net).map((p, i) => ({ ...p, rank: i + 1 }));
}
const NOW = standings(BOOK.length), BEFORE = standings(BOOK.length - 1);
for (const p of NOW) p.moved = (BEFORE.find((b) => b.name === p.name)?.rank ?? p.rank) - p.rank;
if (sum(NOW.map((p) => p.net)) !== 0) throw new Error('the table does not sum to zero');
const LEAD = NOW[0];
const shown = (name) => (name === ME ? `You, ${name}` : name);

/** Where a player finished on one night. */
const placeOn = (n, name) => Object.entries(n.res).sort((a, b) => b[1] - a[1]).findIndex(([who]) => who === name) + 1;
/** The longest run of winning nights over the nights a player sat in. */
const longestRun = (name) => { let best = 0, run = 0; for (const n of BOOK) if (name in n.res) { run = n.res[name] > 0 ? run + 1 : 0; best = Math.max(best, run); } return best; };

const WINS = BOOK.flatMap((n) => Object.entries(n.res).map(([who, r]) => ({ who, r, date: n.date })));
const REC = {
  win: [...WINS].sort((a, b) => b.r - a.r)[0],
  long: [...BOOK].sort((a, b) => b.mins - a.mins)[0],
  full: [...BOOK].sort((a, b) => Object.keys(b.res).length - Object.keys(a.res).length)[0],
  run: PEOPLE.map((name) => ({ name, run: longestRun(name) })).sort((a, b) => b.run - a.run)[0],
};
const nightsWord = (n) => `${n} night${n === 1 ? '' : 's'}`;

/* ── this board's own parts, in the kit's variables ──────────────────── */
const OWN = `
.fb .stat3 b .m{font-size:inherit;color:inherit}
.fb .gm-t{display:grid;grid-template-columns:20px 1fr auto;gap:0 8px;align-items:center;padding:7px 12px;margin:0 -12px;border-bottom:1px solid var(--line)}
.fb .gm-t:last-child{border-bottom:0}
.fb .gm-t.me{background:var(--raised)}
.fb .gm-t:first-child.me{border-radius:14px 14px 0 0}.fb .gm-t:last-child.me{border-radius:0 0 14px 14px}
.fb .gm-t .k{font:700 13px/1 var(--head);color:var(--muted);text-align:center;font-variant-numeric:tabular-nums}
.fb .gm-t .n{font-weight:600;font-size:15px;line-height:1.2;min-width:0}
.fb .gm-t .n small{display:block;font-weight:400;font-size:11.5px;color:var(--muted);margin-top:2px}
.fb .gm-t .a{font:700 16px/1.1 var(--head);font-variant-numeric:tabular-nums;text-align:right}
.fb .gm-t .a small{display:block;font:500 11px/1.2 var(--body);color:var(--muted);margin-top:3px}
.fb .gm-d{display:grid;grid-template-columns:1fr auto 58px;gap:0 10px;align-items:center;padding:7px 0;border-bottom:1px solid var(--line);font-size:14.5px;font-weight:600}
.fb .gm-d:last-child{border-bottom:0}
.fb .gm-d .d{display:flex;gap:4px}
.fb .gm-d .d i{width:9px;height:9px;border-radius:50%;background:var(--text)}
.fb .gm-d .d i.o{background:none;box-shadow:inset 0 0 0 1.5px var(--outline)}
.fb .gm-d .h{font:500 12px/1 var(--head);color:var(--muted);text-align:right;font-variant-numeric:tabular-nums}
.fb .gm-tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.fb .gm-tile{background:var(--card);border-radius:14px;box-shadow:var(--lift);padding:10px 12px 11px;min-width:0}
.fb .gm-tile .c{font:700 10px/1.2 var(--body);letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
.fb .gm-tile .f{font:700 20px/1.1 var(--head);letter-spacing:-.02em;font-variant-numeric:tabular-nums;margin-top:6px}
.fb .gm-tile .s{font-size:11.5px;line-height:1.35;color:var(--muted);margin-top:3px}
.fb .gm-new{font:700 9.5px/1 var(--body);letter-spacing:.08em;text-transform:uppercase;padding:3px 5px;border-radius:5px;background:var(--raised);color:var(--muted);margin-left:7px;vertical-align:2px}
.fb .row .v{white-space:nowrap}
`;

/* ── parts ────────────────────────────────────────────────────────────── */
const NEW = '<span class="gm-new">new</span>';
const place = (icon, name, meta, isNew = false) => row({ lead: ico(icon, 20), name: `${name}${isNew ? NEW : ''}`, meta });
const set = (name, value, isNew = false) => row({ name: `${name}${isNew ? NEW : ''}`, value });
const arrow = (m) => (m > 0 ? `up ${m}` : m < 0 ? `down ${-m}` : 'no change');

/** The sections: the places a group has. Each says where it stands in one line. */
const places = (admin = true) => card([
  place('people', 'Players', admin ? `${PEOPLE.length} on the roster · 6 not invited yet` : `${PEOPLE.length} on the roster`),
  place('bars', 'Leaderboards', `${LEAD.name} leads ${SEASON} · ${nightsWord(BOOK.length)}`, true),
  place('piggy', 'Piggy bank', `${$(PIGGY)} · ${HOLDER} holds it`, true),
  place('calendar', 'Sessions', `${nightsWord(BOOK.length)} · last ${BOOK.at(-1).date}`),
]);
const gameCard = card([set('Standard buy-in', '$500'), set('Money rules', 'bill · piggy bank 5%'), set('Table rules', '1 of 14 set')]);
const lbCard = card([set('Ranked on', 'Net', true), set('Counts from', '3 nights', true), set('More boards', 'none on', true)]);
const groupCard = (admin = true) => card([set('Group name', GROUP), set('Currency', 'USD · US Dollar'), set('Admin', admin ? 'You, Andro' : 'Andro')]);

/** The season table: rank, name, nights and wins, the net, and the move since the last night. */
const tableRow = (p) => `<div class="gm-t${p.name === ME ? ' me' : ''}"><span class="k">${p.rank}</span><span class="n">${shown(p.name)}<small>${nightsWord(p.nights)} · ${p.won} W ${p.lost} L</small></span><span class="a ${tone(p.net)}">${signed(p.net)}<small>${arrow(p.moved)}</small></span></div>`;
const table = card(NOW.map(tableRow));
const rankSeg = seg(['Net', 'A night', 'Wins', 'Nights'], 0);
const hero = topHero({ label: `Leading ${SEASON}`, big: LEAD.name, side: `${signed(LEAD.net)}<br>${nightsWord(BOOK.length)} played` });
const LB_TOP = { title: 'Leaderboards', trailing: topDropdown(SEASON), sub: GROUP };

/** Showing up: one dot a night, filled when they sat in, and the hours. Most nights first. */
const byNights = [...NOW].sort((a, b) => b.nights - a.nights || b.mins - a.mins);
const dots = card(byNights.map((p) => `<div class="gm-d"><span>${shown(p.name)}</span><span class="d">${BOOK.map((n) => `<i${p.name in n.res ? '' : ' class="o"'}></i>`).join('')}</span><span class="h">${hm(p.mins)}</span></div>`), { style: 'padding:2px 12px' });
const tile = (cap, fig, sub) => `<div class="gm-tile"><div class="c">${cap}</div><div class="f">${fig}</div><div class="s">${sub}</div></div>`;
const records = `<div class="gm-tiles">${[
  tile('Biggest win', signed(REC.win.r), `${REC.win.who} · ${REC.win.date}`),
  tile('Winning streak', nightsWord(REC.run.run), `${REC.run.name} · the longest`),
  tile('Longest night', hm(REC.long.mins), REC.long.date),
  tile('Fullest table', `${Object.keys(REC.full.res).length} players`, REC.full.date),
].join('')}</div>`;

/** One player: their line in the table, then every night with where they finished. */
const one = NOW.find((p) => p.name === 'Dana');
const oneNights = [...BOOK].reverse().filter((n) => one.name in n.res).map((n) => row({ name: n.date, meta: `${ord(placeOn(n, one.name))} of ${Object.keys(n.res).length}`, amount: signed(n.res[one.name]), tone: tone(n.res[one.name]) }));
const shared = BOOK.filter((n) => one.name in n.res && ME in n.res);
const ahead = shared.filter((n) => n.res[one.name] > n.res[ME]).length;

const appSettingsLeft = [
  label('Account', { quiet: true }),
  card([row({ name: 'Name', value: 'Andro' }), row({ name: 'Signed in as', value: 'andro@mail.com' }), row({ name: 'Plan', value: 'Regular' }), row({ name: 'Sync now' }), row({ name: 'Sign out' })]),
  label('This phone', { quiet: true }),
  card([row({ name: 'Copy a backup' }), row({ name: 'Restore from a backup' })]),
  card(row({ name: '<span class="red">Delete your account</span>' })),
];

/* ── the phones ───────────────────────────────────────────────────────── */
const SCREENS = [
  { id: 'group', sec: 'menu', name: '1 · The group', nav: 'push',
    note: 'Home’s tile The group opens this instead of the roster. Four places first, each saying where it stands in one line; Players is the first of them and is today’s screen unchanged. Under them, what a new night starts from.',
    html: push({ title: 'The group', sub: `${GROUP} · you are admin`, body: [places(), label('New nights start with', { quiet: true }), gameCard, label('Leaderboards', { quiet: true }), lbCard] }) },
  { id: 'group-more', sec: 'menu', name: '2 · Scrolled: the group’s settings', nav: 'push',
    note: 'The same screen further down. The group’s settings are rows here, not a screen behind a row: each opens the sheet or screen it opens today. Hand over admin and leaving are the last two things on it.',
    html: push({ title: 'The group', sub: `${GROUP} · you are admin`, body: [label('Leaderboards', { quiet: true }), lbCard, label('The group', { quiet: true }), groupCard(), card([row({ name: 'Hand over admin', meta: 'Makes someone else the group’s admin' }), row({ name: 'Your groups', meta: 'Switch to another group, or start one' })]), quiet('Leave this group', { red: true })] }) },
  { id: 'group-member', sec: 'menu', name: '3 · A member reading', nav: 'push',
    note: 'Somebody who is not the admin sees the same places and the same settings as values. Nothing opens for editing, and the roster line drops the invite count.',
    html: push({ title: 'The group', sub: `${GROUP} · Andro is admin`, body: [places(false), label('New nights start with', { quiet: true }), gameCard, label('The group', { quiet: true }), groupCard(false), note('Only Andro can change these.')] }) },

  { id: 'boards', sec: 'boards', name: '4 · Leaderboards', nav: 'push',
    note: 'A place, so it is pushed and has no bar. The leader is the one name on the ink. The table is everyone who has played, best net first; the small line under each figure is the move since the last night. Your own row is tinted. The four segments re-sort the same list.',
    html: push({ ...LB_TOP, extra: hero, body: [rankSeg, table] }) },
  { id: 'boards-more', sec: 'boards', name: '5 · Scrolled: showing up, and records', nav: 'push',
    note: 'Further down the same screen. Showing up is one dot a night, filled when the player sat in, with their hours at the table. Records are single-night bests, each with a name and a date. Nothing here ranks losing.',
    html: push({ ...LB_TOP, extra: hero, body: [label('Showing up', { right: nightsWord(BOOK.length) }), dots, label('Records'), records] }) },
  { id: 'player', sec: 'boards', name: '6 · One player', nav: 'sheet',
    note: 'Tapping a name. Their line of the table as three figures, every night with where they finished, and how often they finished ahead of you on the nights you both played. “Finished ahead”, never “beat”: the app does not know whose money went where.',
    html: sheet({ behind: 'Leaderboards', tall: true, title: one.name, sub: `${ord(one.rank)} in ${SEASON} · ${signed(one.net)}`,
      body: [
        card(`<div class="stat3"><div><b class="num">${one.nights} of ${BOOK.length}</b><span>nights</span></div><div><b class="num">${one.won} W ${one.lost} L</b><span>won and lost</span></div><div><b class="num">${signed(one.avg)}</b><span>a night</span></div></div>`, { pad: true }),
        label('Night by night', { quiet: true }),
        card(oneNights),
        card(row({ name: 'Finished ahead of you', meta: `on the ${nightsWord(shared.length)} you both played`, amount: `${ahead} of ${shared.length}` })),
      ] }) },
  { id: 'boards-empty', sec: 'boards', name: '7 · Before the first night', nav: 'push',
    note: 'A group with no settled night. No ghost table: one sentence says when it fills.',
    html: push({ ...LB_TOP, extra: topHero({ label: `Leading ${SEASON}`, big: 'Nobody yet', side: 'no nights<br>played' }), body: [note('No nights yet. The table fills in the moment the first night is settled, and everyone who played is on it.')] }) },

  { id: 'lb-settings', sec: 'settings', name: '8 · Leaderboard settings', nav: 'sheet',
    note: 'The three Leaderboards rows on the group screen open this one sheet. Ranked on is the net a player was handed, or the game result before the bill and the piggy bank. Counts from keeps a one-night visitor off the top of the averages. The three boards that rank losing are off until the group turns them on.',
    html: sheet({ behind: 'The group', tall: true, title: 'Leaderboards',
      body: [
        label('Ranked on', { quiet: true }),
        seg(['Net', 'Game result'], 0),
        note('Net is what each player was handed after the bill and the piggy bank.'),
        card(row({ name: 'Counts from', meta: 'before that, a player is listed but not ranked on averages', value: '3 nights', wrapMeta: true })),
        label('More boards', { quiet: true }),
        card([row({ name: 'Rebuys', meta: 'most in a season, most in a night', trail: toggle(false) }), row({ name: 'Biggest loss', meta: 'a record, with a name and a date', trail: toggle(false) }), row({ name: 'Slowest to pay', meta: 'how long a transfer waits', trail: toggle(false) })]),
        card(row({ name: 'Who sees them', value: 'Everyone' })),
      ],
      bar: bar('Save') }) },
  { id: 'app-settings', sec: 'settings', name: '9 · Settings, with the group moved out', nav: 'push',
    note: 'What is left on the app’s Settings once Group name, Currency, Standard buy-in, Money rules and Hand over admin live on the group screen: the account and this phone. Nothing about a group.',
    html: push({ title: 'Settings', sub: 'Signed in', body: appSettingsLeft }) },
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
  ['menu', 'The group is a list of sections', 'Today Home’s tile The group opens the roster and nothing else. Here it opens the group: its places, then its settings, on one screen.'],
  ['boards', 'Leaderboards', 'The season table, who shows up, and the records. Every figure is a read over settled nights; nothing is typed in by anybody.'],
  ['settings', 'The settings behind it', 'The one new sheet, and what the app’s Settings keeps.'],
];
const DECIDED = [
  ['The group opens a menu, not the roster', 'Players, Leaderboards, Piggy bank and Sessions are four rows, each with a one-line status. Players is today’s screen, one tap further in.'],
  ['The group’s settings are on the group', 'Standard buy-in, Money rules, Table rules, Group name, Currency and Hand over admin leave the app’s Settings and are rows on this screen. Settings keeps the account and this phone.'],
  ['Leaderboards is a pushed screen with one table', 'Best net first, for the year, with nights, wins and losses, and the move since the last night. The segments re-sort it by average, wins or nights instead of adding more tables.'],
  ['The first cut is the cheap one', 'Season table, showing up, records: items 1 to 3 of docs/leaderboards-and-prizes.md § 5. No points, no prizes, no pot ledger on this board.'],
  ['Nothing ranks losing unless the group asks', 'Rebuys, Biggest loss and Slowest to pay are switches, all off.'],
  ['Head-to-head is “finished ahead”', 'On one player’s sheet, counted over the nights both played. The ledger cannot say who won whose money.'],
  ['A member sees everything and edits nothing', 'Same screen, values only.'],
];
const OPEN = [
  ['Net or game result as the default', 'Drawn as Net (what My stats uses). § 4.1 of the leaderboards doc has the case for each. The sample figures are game results, because those are what sum to zero.'],
  ['Is Sessions a section here', 'Home already has a Sessions tile across all groups. Drawn here as this group’s nights; it could be left to Home.'],
  ['The period control', 'Drawn as a dropdown on the ink reading 2026. Month, year and all time exist on My stats today; the doc proposes the book as the season, and closing the book is not built.'],
  ['Counts from 3 nights', 'A number picked for the drawing. It only matters for A night and Wins.'],
  ['Who sees the leaderboards', 'Drawn as everyone in the group. Whether Free sees them is a pricing question (§ 4.7).'],
  ['Home’s tile', 'Its second line says “6 on the roster” today. With a menu behind it, it could name the sections instead.'],
  ['Leave this group, and Your groups here', 'Neither is on the group’s screens today: Your groups is under Settings, and leaving does not exist for a member. Both are drawn as suggestions.'],
  ['Piggy bank as a section', 'This assumes the 14 December piggy bank board goes ahead; the row is where that screen would open from.'],
  ['Every word marked new is new', 'Leaderboards, Leading 2026, A night, Wins, Nights, up 3, down 1, no change, Showing up, Records, Biggest win, Winning streak, the longest, Longest night, Fullest table, Finished ahead of you, on the 6 nights you both played, won and lost, Ranked on, Game result, Counts from, More boards, none on, Rebuys, Biggest loss, Slowest to pay, Who sees them, New nights start with, Only Andro can change these, Leave this group, the status line under each section, and both empty-state sentences. None is from a handoff.'],
  ['The figures are a sample', 'Six made-up nights that sum to zero; only the three winners on Fri 20 Nov are the seeded night’s. Everyone is drawn as staying the whole night.'],
  ['Not checked against the engine', 'That the table, the dots and the records can each be read off settled nights by one function in packages/core. myStats.ts holds the per-person version; the group-wide read is not written.'],
];
const list = (items) => `<div class="pg-rules">${items.map(([b, t]) => `<div><b>${esc(b)}</b>${esc(t)}</div>`).join('')}</div>`;
const cell = (s) => `<figure class="cell" id="s-${s.id}"><div class="pg-ph">${s.html}</div>
  <figcaption><b>${esc(s.name)}</b><span class="pg-nt">${esc(s.note)}</span></figcaption></figure>`;

const page = `<title>Group menu and leaderboards</title>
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
  <div class="pg-eyebrow">Design exploration · 15 December 2026 · not a handoff</div>
  <h1>Group menu and leaderboards</h1>
  <p>The group opens a list of sections instead of the roster, Leaderboards is one of them, and the group’s settings move onto the same screen. <b>No app screen has changed.</b></p>
</header>
<nav class="pg-strip" aria-label="Board">
  <b>Group menu</b>${SECTIONS.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('')}<a href="#decided">Decided</a><a href="#open">Open</a>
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
console.log('wrote index.html', SCREENS.length, 'phones ·', NOW.map((p) => `${p.name} ${signed(p.net)}`).join(' · '));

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
    notes[`h-${sec}`] = { x: 0, y: y - 150, w: 700, text: title, size: 'xl', bold: true, fill: 'gray' };
    SCREENS.map((s, i) => [s, names[i]]).filter(([s]) => s.sec === sec).forEach(([s, name], c) => {
      const x = c * (W + GAP);
      writeFileSync(join(root, name), file(s));
      boards[name] = { x, y, w: W, h: H, title: s.name, radius: 46 };
      order.push(name);
      notes[`n-${s.id}`] = { x, y: y + H + 40, w: W, text: s.note, size: 's' };
    });
  });
  const side = 4 * (W + GAP) + 80;
  notes.title = { x: 0, y: -520, text: 'Group menu and leaderboards', kind: 'title1', maxW: side + 620 };
  const sticky = (id, y, head, items, fill) => { notes[id] = { x: side, y, w: 620, text: `${head}\n\n${items.map(([b, t]) => `${b}. ${t}`).join('\n\n')}`, size: 's', fill }; };
  sticky('decided', 0, 'What this draft decides', DECIDED, 'green');
  sticky('open', ROW, 'Open questions', OPEN, 'orange');
  writeFileSync(join(root, 'canvas.json'), JSON.stringify({ v: 3, createdOnFiles: { v: 1, at: new Date().toISOString() }, title: 'Group menu and leaderboards', launch: { view: 'canvas' }, pages: [], boards, order, notes, designSystems: [] }, null, 1));
  console.log('wrote canvas', root, order.length, 'artboards');
}
