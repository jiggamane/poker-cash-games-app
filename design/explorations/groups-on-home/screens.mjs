/**
 * Groups on Home — an exploration, not a handoff and not the app (owner, 2 December).
 *
 * THE ASK. Sessions and My stats read across every group the reader is in, with their own filter to
 * narrow to one. So Home stops being one group's home: the groups are shown in the open where the
 * single "The group" tile is today — loose while there are few, one card that expands once there
 * are more than three — and a group is a place you open, not a mode you switch the whole app into.
 * An admin gets one group's games from that group's own page.
 *
 * Drawn with the full board's kit so it is the approved look. Every string that is not the app's
 * own is in `flags`.
 *   node ../full-board/preview.mjs ../groups-on-home/screens.mjs <out.png>     (from full-board/)
 */
import { push, pushRaw, barMenu, label, card, row, art, tile, tileArt, ico, topDropdown } from '../full-board/kit.mjs';

const CSS = `<style>
.fb .g{background:var(--card);border-radius:14px;box-shadow:var(--lift);padding:9px 14px;display:flex;align-items:center;gap:10px;min-height:34px}
.fb .g .n{flex:1;min-width:0}
.fb .g .n b{display:block;font:700 17px/1.15 var(--head);letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fb .g .n small,.fb .gr small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px;color:var(--muted);margin-top:3px}
.fb .tag{font:700 10px/1 var(--body);letter-spacing:.09em;text-transform:uppercase;padding:4px 7px;border-radius:999px;background:var(--raised);color:var(--muted);flex:none}
.fb .lv{display:inline-flex;align-items:center;gap:6px;color:var(--win);font-size:12px}
.fb .lv i{width:7px;height:7px;border-radius:50%;background:var(--win)}
.fb .gs{display:flex;flex-direction:column;gap:8px}
.fb .gr{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)}
.fb .gr:last-child{border-bottom:0}
.fb .gr b{display:block;font:700 16px/1.15 var(--head);letter-spacing:-.01em}
.fb .gr .n{flex:1;min-width:0}
.fb .more{display:flex;align-items:center;justify-content:center;gap:6px;padding:11px 0;font:600 13px/1 var(--body);color:var(--muted)}
  .fb .tiles.s .tile{min-height:104px}
.fb .tiles.s .tile.wide{min-height:60px}
.fb .tile.wide{grid-column:1/-1;min-height:64px;display:flex;align-items:center}
.fb .cta .dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#7BE3AE;margin-right:8px;vertical-align:middle}
.fb .ttl{display:flex;align-items:center;gap:8px}
</style>`;

const GROUPS = [
  { name: 'The Thursday game', standing: 'admin', line: '6 players' },
  { name: 'Friday deep stack', standing: 'member', line: '9 players' },
  { name: 'Office game', standing: 'member', line: '4 players' },
  { name: 'Vake regulars', standing: 'admin', line: '11 players' },
  { name: 'Sunday short deck', standing: 'name only', line: '5 players' },
];
const live = (g) => ({ ...g, live: true });
const line = (g) => (g.live ? `<span class="lv"><i></i>a night is running</span>` : g.line);

/** ≤ 3 groups: each its own card straight on the sheet. No container, no header beyond the label. */
const loose = (list) => `<div class="gs">${list.map((g) => `<div class="g"><div class="n"><b>${g.name}</b><small>${line(g)}</small></div><span class="tag">${g.standing}</span></div>`).join('')}</div>`;

/** > 3 groups: ONE card. Closed it shows the two you were last in and how many more; open, all of them. */
const gathered = (list, { open = false, shown = 2 } = {}) => {
  const rows = (open ? list : list.slice(0, shown)).map((g) => `<div class="gr"><div class="n"><b>${g.name}</b><small>${line(g)}</small></div><span class="tag">${g.standing}</span></div>`).join('');
  const foot = open ? `<div class="more">Show fewer${ico('chevronUp', 14)}</div>` : `<div class="more">${list.length - shown} more groups${ico('chevronDown', 14)}</div>`;
  return `<div class="card" style="padding:2px 14px 0">${rows}${foot}</div>`;
};
/** The alternative: one row, nothing shown until it is opened. */
const folded = (list, liveIn = '') => `<div class="g"><div class="n"><b>${list.length} groups</b><small>${liveIn ? `<span class="lv"><i></i>a night is running in ${liveIn}</span>` : list.slice(0, 2).map((g) => g.name).join(', ') + ` +${list.length - 2}`}</small></div>${ico('chevronDown', 16)}</div>`;

const groupsLabel = (n) => label(`Your groups · ${n}`, { right: ico('plus', 16) });
const start = (sub) => `<div class="cta"><span class="art">${art('session', 76, { onInk: true })}</span><div><div class="t">Start a session</div><div class="s">${sub}</div></div></div>`;
const liveCard = (title, sub) => `<div class="cta"><span class="art">${art('session', 76, { onInk: true })}</span><div><div class="t"><span class="dot"></span>${title}</div><div class="s">${sub}</div></div></div>`;
/** Sessions and My stats keep their tiles; Poker tools becomes the short wide one under them. */
const places = (n) => `<div class="tiles s">${tile('Sessions', 'Fri 20 Nov', 'sessions')}${tile('My stats', n > 1 ? `across all ${n} groups` : 'across every group you play in', 'stats')}<div class="tile wide">${tileArt('tools', 'tools')}<div><div class="tn">Poker tools</div><div class="tx" style="max-width:none">calculator, rulings, boosters</div></div></div></div>`;

const HOME_TOP = `<div class="eyebrow">Signed in as Andro</div><h1 class="home">The Poker Club</h1>`;
const F_TITLE = 'New: Home’s title. With more than one group it cannot be a group’s name. “The Poker Club” (the app’s name) and “Signed in as Andro” are placeholders.';
const F_PLUS = 'New: the + beside “Your groups” (New group · Join with a code). No such control exists on Home today.';
const F_START = 'New: “Start a session” has to say which group. Drawn as the last group you hosted, named on the card; the group is then changeable on O1. Only groups you admin can be started.';
const F_TOOLS = 'Poker tools drops from a 128 tile to a 64 wide one to make room. Its words are unchanged.';
const F_SAMPLE = 'Every group but “The Thursday game” is a sample.';

const home = (body) => CSS + pushRaw({ topHtml: HOME_TOP, body, bar: barMenu() });

/* A night in the Sessions list — the board's own row (70-sessions-stats-group.mjs), copied. */
const night = ({ date, net, tone, players, time }) => `<div style="padding:9px 0"><div class="split" style="align-items:center"><span style="font-size:15.5px;font-weight:600">${date}</span><b class="num ${tone}" style="font-size:16.5px">${net}</b></div>
  <div class="muted" style="display:flex;align-items:center;gap:7px;font-size:11.5px;margin-top:4px;white-space:nowrap"><span style="display:inline-flex;align-items:center;gap:3px">${ico('people', 12)}${players} players</span><span style="display:inline-flex;align-items:center;gap:3px">${ico('clock', 12)}${time}</span></div></div>`;

export const section = { title: 'Groups on Home', blurb: 'Home as the person’s home rather than one group’s: Sessions and My stats across every group, the groups themselves in the open.' };

export default [
  { id: 'gh-1', route: '/', name: 'One group · as today', nav: 'root',
    note: 'Nothing changes with one group: the title is the group, and “The group” is a tile.',
    html: pushRaw({ topHtml: `<div class="eyebrow">Your group</div><h1 class="home">The Thursday game</h1>`,
      body: [start('$500 buy-in · same rules as last time'),
        `<div class="tiles">${tile('The group', '6 on the roster', 'group')}${tile('Sessions', 'Fri 20 Nov', 'sessions')}${tile('My stats', 'across every group you play in', 'stats')}${tile('Poker tools', 'calculator, rulings, boosters', 'tools')}</div>`],
      bar: barMenu() }) },

  { id: 'gh-2', route: '/', name: 'Two groups · in the open', nav: 'root',
    note: 'Each group is its own card on the sheet, under one label. Tapping one opens that group; it does not switch the app.',
    flags: [F_TITLE, F_PLUS, F_START, F_TOOLS, F_SAMPLE],
    html: home([start('The Thursday game · $500 buy-in'), places(2), groupsLabel(2), loose(GROUPS.slice(0, 2))]) },

  { id: 'gh-3', route: '/', name: 'Three groups · in the open', nav: 'root',
    note: 'Three still fit without a scroll. This is the most Home holds loose.',
    flags: [F_TITLE, F_PLUS, F_START, F_TOOLS, F_SAMPLE],
    html: home([start('The Thursday game · $500 buy-in'), places(3), groupsLabel(3), loose(GROUPS.slice(0, 3))]) },

  { id: 'gh-3-live', route: '/', name: 'Three groups · a night running in one', nav: 'root',
    note: 'The live card names the group it is in, and that group’s card says so too. No “Start a session” while a night runs, as today.',
    flags: [F_TITLE, F_PLUS, F_TOOLS, F_SAMPLE, 'New: the group’s name on the live card’s second line. Today the card names the table only.'],
    html: home([liveCard('Tonight', 'Friday deep stack · you’re in for $500'), places(3), groupsLabel(3), loose([GROUPS[0], live(GROUPS[1]), GROUPS[2]])]) },

  { id: 'gh-5', route: '/', name: 'Five groups · gathered, closed', nav: 'root',
    note: 'Past three, the groups become ONE card: the two you were last in, then a row that opens the rest. Home is the same height as with three.',
    flags: [F_TITLE, F_PLUS, F_START, F_TOOLS, F_SAMPLE, 'New: “3 more groups”. Which two show first (last played, or a live one) is a rule to decide.'],
    html: home([start('The Thursday game · $500 buy-in'), places(5), groupsLabel(5), gathered(GROUPS)]) },

  { id: 'gh-5-open', route: '/', name: 'Five groups · gathered, open', nav: 'root', allowOverflow: true,
    note: 'Opened in place. The sheet scrolls; the title and the footer stay put, which is how Home already behaves with several live cards.',
    flags: [F_TITLE, F_PLUS, F_START, F_TOOLS, F_SAMPLE, 'New: “Show fewer”.'],
    html: home([start('The Thursday game · $500 buy-in'), places(5), groupsLabel(5), gathered(GROUPS, { open: true })]) },

  { id: 'gh-5-folded', route: '/', name: 'Five groups · alternative: one row', nav: 'root',
    note: 'The stricter reading of “grouped”: one row, nothing named until it is opened. Shortest Home, and one tap further from every group.',
    flags: [F_TITLE, F_PLUS, F_START, F_TOOLS, F_SAMPLE, 'New: “5 groups”, and the names line under it.'],
    html: home([start('The Thursday game · $500 buy-in'), places(5), groupsLabel(5), folded(GROUPS)]) },

  { id: 'gh-first', route: '/', name: 'Alternative order · groups first', nav: 'root',
    note: 'The groups where “The group” tile is today, above Sessions and My stats. Reads group-first; opening a long list pushes the two cross-group places off the screen.',
    flags: [F_TITLE, F_PLUS, F_START, F_TOOLS, F_SAMPLE],
    html: home([start('The Thursday game · $500 buy-in'), groupsLabel(3), loose(GROUPS.slice(0, 3)), places(3)]) },

  { id: 'gh-group', route: '/group', name: 'A group, opened', nav: 'push',
    note: 'Where an admin pulls up only this group’s games: a Sessions row that opens Sessions already narrowed to it. The rest is the 1 December plan’s group page (§ 3.4).',
    flags: ['New route. “14 nights”, “Hosted by you” and the row values are drafts; the page itself is § 3.4 of docs/ux-account-groups-settings.md, not built.'],
    html: push({ title: 'The Thursday game', sub: 'Hosted by you',
      body: [
        label('Who plays'), card([row({ name: 'Players', value: '6 · 1 invited' }), row({ name: 'Invite a player' })]),
        label('What was played'), card([row({ name: 'Sessions', value: '14 nights' })]),
        label('How it plays'), card([row({ name: 'Name', value: 'The Thursday game' }), row({ name: 'Currency', value: 'USD' }), row({ name: 'Standard buy-in', value: '$500' }), row({ name: 'Money rules', value: 'bill · piggy bank' })]),
      ] }) },

  { id: 'gh-sessions', route: '/games', name: 'Sessions · narrowed from the group', nav: 'push',
    note: 'The same Sessions screen and the same dropdown as today, arriving set to the group. Back out to “All groups” from the control. Opened from Home’s tile it starts on “All groups”.',
    flags: ['The nights are samples. Open: does arriving from a group change the remembered filter (it is shared with My stats today), or apply to this visit only?'],
    html: push({ title: 'Sessions', subRight: topDropdown('The Thursday game'),
      body: [card([
        night({ date: 'Fri 20 Nov', net: '+$526', tone: 'win', players: 6, time: '3h 16m' }),
        night({ date: 'Thu 12 Nov', net: '−$210', tone: 'red', players: 7, time: '4h 02m' }),
        night({ date: 'Thu 5 Nov', net: '+$90', tone: 'win', players: 5, time: '2h 48m' }),
        night({ date: 'Thu 29 Oct', net: '−$340', tone: 'red', players: 6, time: '3h 31m' }),
      ], { style: 'padding:4px 12px' })] }) },
];
