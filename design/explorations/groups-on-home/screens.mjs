/**
 * Groups on Home — an exploration, not a handoff and not the app (owner, 2 December).
 *
 * THE ASK. Sessions and My stats read across every group the reader is in, with their own filter to
 * narrow to one. So Home stops being one group's home: the groups are shown in the open where the
 * single "The group" tile is today — loose while there are few, one card that expands once there
 * are more than three.
 *
 * SECOND PASS (owner, same day): "don't need to change the shapes on the home screen, rather add
 * elements. and come up with something more creative when there is 3+ groups (put them inside the
 * selector)". So the card, the 128 tiles and the footer are today's, untouched. Two or three groups
 * are ADDED tiles of the same shape. Past that the groups go into a selector that is Home's own
 * title, and it is the same scope Sessions and My stats already share (`bookStore`): "All groups"
 * is the overview, and picking a group gives back exactly today's Home for that group.
 *
 * Drawn with the full board's kit so it is the approved look. Every string that is not the app's
 * own is in `flags`.
 *   node ../full-board/preview.mjs ../groups-on-home/screens.mjs <out.png>     (from full-board/)
 */
import { push, pushRaw, barMenu, card, art, tile, ico, topDropdown } from '../full-board/kit.mjs';

const CSS = `<style>
.fb .lv{display:inline-flex;align-items:center;gap:5px;color:var(--win)}
.fb .lv i{width:7px;height:7px;border-radius:50%;background:var(--win);flex:none}
.fb .cta .dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#7BE3AE;margin-right:8px;vertical-align:middle}
.fb .tile.new{background:none;box-shadow:none;border:1.5px dashed var(--outline);display:grid;place-items:center;color:var(--muted);font:600 13px/1 var(--body)}
.fb .tile.new span{display:inline-flex;align-items:center;gap:6px}
.fb .tile.gt .tn{font-size:15.5px;line-height:1.14;letter-spacing:-.015em}.fb .tile.gt .tx{white-space:nowrap}
/* the selector: Home's title with a chevron, and the menu it opens */
.fb .top{z-index:3}
.fb .sel{display:inline-flex;align-items:center;gap:8px;max-width:100%}
.fb .sel h1{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fb .sel .chev{flex:none;width:26px;height:26px;border-radius:50%;background:rgba(255,255,255,.16);display:grid;place-items:center;color:#fff}
.fb .gmenu{position:absolute;left:18px;right:18px;top:132px;border-radius:16px;background:var(--card);color:var(--text);padding:4px 14px;box-shadow:0 0 0 1px rgba(20,26,42,.08),0 18px 40px -12px rgba(10,13,20,.55)}
.dark .fb .gmenu{background:var(--raised)}
.fb .mi{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)}
.fb .mi .n{flex:1;min-width:0}
.fb .mi b{display:block;font:700 16px/1.15 var(--head);letter-spacing:-.01em}
.fb .mi small{display:block;font-size:12px;color:var(--muted);margin-top:2px}
.fb .mi .ck{flex:none;color:var(--text)}
.fb .tag{font:700 10px/1 var(--body);letter-spacing:.09em;text-transform:uppercase;padding:4px 7px;border-radius:999px;background:var(--raised);color:var(--muted);flex:none}
.dark .fb .gmenu .tag{background:rgba(255,255,255,.1)}
.fb .mf{display:flex;gap:18px;padding:13px 0 11px;font:600 13px/1 var(--body);color:var(--text)}
.fb .mf span{display:inline-flex;align-items:center;gap:6px}
.fb .dim .body,.fb .dim .bar{opacity:.45}
/* the alternative: the title as pages you swipe */
.fb .swipe{display:flex;gap:22px;white-space:nowrap;overflow:hidden;margin-right:-18px}
.fb .swipe h1{flex:none}.fb .swipe h1+h1{opacity:.32}
.fb .pd{display:flex;gap:6px;margin-top:10px}.fb .pd i{height:6px;width:6px;border-radius:3px;background:rgba(255,255,255,.3)}.fb .pd i.on{width:18px;background:#fff}
</style>`;

const GROUPS = [
  { name: 'The Thursday game', standing: 'admin', n: 6 },
  { name: 'Friday deep stack', standing: 'member', n: 9 },
  { name: 'Office game', standing: 'member', n: 4 },
  { name: 'Vake regulars', standing: 'admin', n: 11 },
  { name: 'Sunday short deck', standing: 'name only', n: 5 },
];
const RUNNING = `<span class="lv"><i></i>a night is running</span>`;

const start = (sub) => `<div class="cta"><span class="art">${art('session', 76, { onInk: true })}</span><div><div class="t">Start a session</div><div class="s">${sub}</div></div></div>`;
const liveCard = (title, sub) => `<div class="cta"><span class="art">${art('session', 76, { onInk: true })}</span><div><div class="t"><span class="dot"></span>${title}</div><div class="s">${sub}</div></div></div>`;

/** A group as a tile: the shape, the drawing and the line of today's "The group" tile, with the group's own name. */
const groupTile = (g) => tile(g.name, g.live ? RUNNING : `${g.n} on the roster`, 'group').replace('class="tile"', 'class="tile gt"');
const SESSIONS = tile('Sessions', 'Fri 20 Nov', 'sessions');
const STATS = tile('My stats', 'across every group you play in', 'stats');
const TOOLS = tile('Poker tools', 'calculator, rulings, boosters', 'tools');
const NEW = `<div class="tile new"><span>${ico('plus', 16)}New group</span></div>`;
const tiles = (...t) => `<div class="tiles">${t.join('')}</div>`;

const chev = (open = false) => `<span class="chev">${ico(open ? 'chevronUp' : 'chevronDown', 16)}</span>`;
const selector = (eyebrow, title, open = false) => `<div class="eyebrow">${eyebrow}</div><div class="sel"><h1 class="home">${title}</h1>${chev(open)}</div>`;
const item = (name, sub, { on = false, tag = '' } = {}) => `<div class="mi"><div class="n"><b>${name}</b><small>${sub}</small></div>${tag ? `<span class="tag">${tag}</span>` : ''}${on ? `<span class="ck">${ico('check', 18)}</span>` : ''}</div>`;
const menu = (on) => `<div class="gmenu">${item('All groups', '5 groups', { on: on === 'all' })}${GROUPS.map((g) => item(g.name, g.live ? RUNNING : `${g.n} players`, { tag: g.standing, on: on === g.name })).join('')}<div class="mf"><span>${ico('plus', 15)}New group</span><span>${ico('qr', 15)}I have a code</span></div></div>`;

const PLAIN_TOP = `<div class="eyebrow">Your groups</div><h1 class="home">The Poker Club</h1>`;
const F_TITLE = 'New: Home’s title with two or three groups. It cannot be one group’s name; “The Poker Club” (the app’s name) is a placeholder. “Your groups” is the app’s.';
const F_START = 'New: on a Home that covers several groups, “Start a session” names the group it would open (the last one you hosted).';
const F_SAMPLE = 'Every group but “The Thursday game” is a sample.';
const F_ALL = '“All groups” is the app’s own word, from the Sessions and My stats control. “5 groups” under it is new.';

const night = ({ date, net, tone, players, time }) => `<div style="padding:9px 0"><div class="split" style="align-items:center"><span style="font-size:15.5px;font-weight:600">${date}</span><b class="num ${tone}" style="font-size:16.5px">${net}</b></div>
  <div class="muted" style="display:flex;align-items:center;gap:7px;font-size:11.5px;margin-top:4px;white-space:nowrap"><span style="display:inline-flex;align-items:center;gap:3px">${ico('people', 12)}${players} players</span><span style="display:inline-flex;align-items:center;gap:3px">${ico('clock', 12)}${time}</span></div></div>`;

const allHome = (topHtml, extra = '') => CSS + pushRaw({ topHtml: topHtml + extra,
  body: [start('The Thursday game · $500 buy-in'), tiles(tile('Your groups', '5 groups', 'group'), SESSIONS, STATS, TOOLS)], bar: barMenu() });

export const section = { title: 'Groups on Home', blurb: 'Home’s shapes as they are. Two or three groups are added tiles; more than that go into a selector that is Home’s title.' };

export default [
  { id: 'gh-1', route: '/', name: 'One group · as today', nav: 'root',
    note: 'Nothing changes with one group.',
    html: pushRaw({ topHtml: `<div class="eyebrow">Your group</div><h1 class="home">The Thursday game</h1>`,
      body: [start('$500 buy-in · same rules as last time'), tiles(tile('The group', '6 on the roster', 'group'), SESSIONS, STATS, TOOLS)], bar: barMenu() }) },

  { id: 'gh-2', route: '/', name: 'Two groups · two tiles', nav: 'root',
    note: 'The one “The group” tile becomes a tile per group, same shape and drawing, the group’s name on it. A third row is added; nothing else moves. The sixth cell is the way to a new group.',
    flags: [F_TITLE, F_START, F_SAMPLE, 'New: the dashed “New group” cell. The words are the app’s; a tile for it is not.', 'A group’s name is set at 15.5 on its tile and takes two lines; today’s tile names are 19 on one line (B114). Names longer than two lines need a rule.'],
    html: CSS + pushRaw({ topHtml: PLAIN_TOP, body: [start('The Thursday game · $500 buy-in'), tiles(groupTile(GROUPS[0]), groupTile(GROUPS[1]), SESSIONS, STATS, TOOLS, NEW)], bar: barMenu() }) },

  { id: 'gh-3', route: '/', name: 'Three groups · three tiles', nav: 'root',
    note: 'Six tiles fill the grid exactly and still fit the phone. This is the most Home shows in the open.',
    flags: [F_TITLE, F_START, F_SAMPLE, 'With six tiles there is no cell left for “New group”; it would live on the footer’s invite or on You.'],
    html: CSS + pushRaw({ topHtml: PLAIN_TOP, body: [start('The Thursday game · $500 buy-in'), tiles(...GROUPS.slice(0, 3).map(groupTile), SESSIONS, STATS, TOOLS)], bar: barMenu() }) },

  { id: 'gh-3-live', route: '/', name: 'Three groups · a night running', nav: 'root',
    note: 'The live card names its group, and that group’s tile says so in the words Your groups already uses.',
    flags: [F_TITLE, F_SAMPLE, 'New: the group’s name on the live card’s second line.'],
    html: CSS + pushRaw({ topHtml: PLAIN_TOP, body: [liveCard('Tonight', 'Friday deep stack · you’re in for $500'), tiles(groupTile(GROUPS[0]), groupTile({ ...GROUPS[1], live: true }), groupTile(GROUPS[2]), SESSIONS, STATS, TOOLS)], bar: barMenu() }) },

  { id: 'gh-sel', route: '/', name: 'Four or more · the title is the selector', nav: 'root',
    note: 'Home is today’s four tiles again, at any number of groups. The title says what you are looking at: on “All groups”, Sessions and My stats cover everything and the first tile opens the list.',
    flags: [F_ALL, F_START, F_SAMPLE, 'New: the first tile reads “Your groups · 5 groups” while the selector is on “All groups”.', 'The eyebrow “Signed in as Andro” is a placeholder.'],
    html: allHome(selector('Signed in as Andro', 'All groups')) },

  { id: 'gh-sel-open', route: '/', name: 'The selector, open', nav: 'root', allowOverflow: true,
    note: 'Every group with your standing in it and whether a night is running, “All groups” first, and the two ways to get another at the foot. Tap outside to close, as the Sessions control does.',
    flags: [F_ALL, F_SAMPLE, '“New group” and “I have a code” are the app’s; having them in this menu is new.'],
    html: (CSS + pushRaw({ topHtml: selector('Signed in as Andro', 'All groups', true) + menu('all'),
      body: [start('The Thursday game · $500 buy-in'), tiles(tile('Your groups', '5 groups', 'group'), SESSIONS, STATS, TOOLS)], bar: barMenu() })).replace('class="scr"', 'class="scr dim"') },

  { id: 'gh-sel-one', route: '/', name: 'A group picked', nav: 'root',
    note: 'Exactly today’s Home for that group, with the chevron added. Sessions now opens on this group’s games, which is the admin’s way to one group’s nights; My stats follows the same scope.',
    flags: [F_SAMPLE, 'New: My stats’ line when one group is picked (“in this group”).', 'Open: the selector is the filter Sessions and My stats already share. Picking a group here would narrow both until you go back to “All groups”. If My stats must always open on everything, it has to stop sharing that filter.'],
    html: CSS + pushRaw({ topHtml: selector('Your group', 'The Thursday game'),
      body: [start('$500 buy-in · same rules as last time'), tiles(tile('The group', '6 on the roster', 'group'), tile('Sessions', 'Fri 20 Nov', 'sessions'), tile('My stats', 'in this group', 'stats'), TOOLS)], bar: barMenu() }) },

  { id: 'gh-swipe', route: '/', name: 'Alternative · swipe the title', nav: 'root',
    note: 'No menu: the title is a row of pages, “All groups” first, and you flick sideways through your groups. Fast between two or three, slow to reach the ninth, and nowhere to put New group.',
    flags: [F_ALL, F_START, F_SAMPLE, 'The page marks are the walkthrough’s.'],
    html: CSS + pushRaw({ topHtml: `<div class="eyebrow">Signed in as Andro</div><div class="swipe"><h1 class="home">All groups</h1><h1 class="home">The Thursday game</h1></div><div class="pd"><i class="on"></i><i></i><i></i><i></i><i></i><i></i></div>`,
      body: [start('The Thursday game · $500 buy-in'), tiles(tile('Your groups', '5 groups', 'group'), SESSIONS, STATS, TOOLS)], bar: barMenu() }) },

  { id: 'gh-sessions', route: '/games', name: 'Sessions, from a picked group', nav: 'push',
    note: 'The screen and the control that exist today, opening on the group Home is on. From “All groups” it opens on “All groups”.',
    flags: ['The nights are samples.'],
    html: push({ title: 'Sessions', subRight: topDropdown('The Thursday game'),
      body: [card([
        night({ date: 'Fri 20 Nov', net: '+$526', tone: 'win', players: 6, time: '3h 16m' }),
        night({ date: 'Thu 12 Nov', net: '−$210', tone: 'red', players: 7, time: '4h 02m' }),
        night({ date: 'Thu 5 Nov', net: '+$90', tone: 'win', players: 5, time: '2h 48m' }),
        night({ date: 'Thu 29 Oct', net: '−$340', tone: 'red', players: 6, time: '3h 31m' }),
      ], { style: 'padding:4px 12px' })] }) },
];
