/**
 * The demo night board: three ways to offer a night that is not saved to the
 * group, each drawn as three phones (the way in, the night running, the end).
 *
 *   node design/explorations/demo-night/build.mjs
 *   node design/explorations/demo-night/build.mjs --canvas <dir>   # also one .dc.html artboard per phone, light and dark
 *   node design/explorations/full-board/preview.mjs design/explorations/demo-night/build.mjs <out.png>   # fit check
 *
 * Writes `index.html` beside this file. Drawn with the approved look
 * (`../full-board/kit.mjs`); the kit is not edited, and the three parts it
 * lacks are in OWN below. Figures are the seeded canonical night's, copied
 * from the full board. Nothing here is the app.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CSS, FONTS, push, pushRaw, sheet, bar, barSplit, barMenu, label, card, row, note, terms, pill, quiet, toggle, ico, art, tile, topPill, topHero } from '../full-board/kit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const GROUP = 'The Thursday game';

/* ── parts the kit does not have ──────────────────────────────────────── */
const OWN = `
/* A: the door on Home. Dashed is the kit's "creates something" outline; here it reads "not for keeps". */
.fb .door{display:flex;align-items:center;gap:12px;border-radius:14px;border:1.5px dashed var(--outline);padding:11px 14px}
.fb .door .ic{width:38px;height:38px;border-radius:50%;background:var(--raised);display:grid;place-items:center;flex:none;color:var(--text)}
.fb .door b{display:block;font:700 16px/1.15 var(--head)}
.fb .door small{display:block;font-size:12.5px;line-height:1.35;color:var(--muted);margin-top:3px}
/* B: the night in pencil. The ink is hatched and every card loses its lift for a dashed edge. */
.fb .top.hatch{background-image:repeating-linear-gradient(135deg,rgba(255,255,255,.06) 0 5px,transparent 5px 13px)}
.fb .body.pencil .card{box-shadow:none;border:1.5px dashed var(--outline)}
.fb .dtag{font:700 10.5px/1 var(--body);letter-spacing:.14em;padding:6px 8px;border-radius:8px;border:1.5px dashed rgba(255,255,255,.62);color:#fff}
.fb .opt{display:flex;align-items:flex-start;gap:12px;border-radius:14px;padding:14px;background:var(--card);box-shadow:var(--lift)}
.dark .fb .opt{box-shadow:none}
.fb .opt.on{box-shadow:inset 0 0 0 2px var(--text)}
.fb .opt b{display:block;font:700 16px/1.2 var(--head)}
.fb .opt small{display:block;font-size:12.5px;line-height:1.4;color:var(--muted);margin-top:4px}
.fb .radio{width:20px;height:20px;border-radius:50%;box-shadow:inset 0 0 0 1.5px var(--outline);display:grid;place-items:center;flex:none;margin-top:1px}
.fb .radio.on{box-shadow:inset 0 0 0 1.5px var(--text)}.fb .radio.on i{width:10px;height:10px;border-radius:50%;background:var(--text);display:block}
/* C: the coach card. It floats over the sheet, in the bar's ink, and points at the control it names. */
.fb .coach{position:absolute;left:14px;right:14px;bottom:14px;border-radius:16px;background:var(--pri);color:var(--onpri);padding:12px 16px 13px;box-shadow:0 2px 4px rgba(20,26,42,.2),0 18px 30px -14px rgba(20,26,42,.6);z-index:2}
.fb .coach::after{content:"";position:absolute;left:62px;bottom:-7px;width:16px;height:16px;background:var(--pri);transform:rotate(45deg);border-radius:3px}
.fb .coach .k{display:flex;align-items:center;gap:8px;font:600 12px/1 var(--body);opacity:.72}
.fb .coach .k i{width:6px;height:6px;border-radius:50%;background:currentColor;opacity:.4;display:block}.fb .coach .k i.on{opacity:1}
.fb .coach .k span:last-child{margin-left:auto}
.fb .coach b{display:block;font:700 18px/1.15 var(--head);margin-top:8px}
.fb .coach p{margin:4px 0 0;font-size:13px;line-height:1.4;opacity:.8}
.fb .stepn{width:26px;height:26px;border-radius:50%;background:var(--raised);display:grid;place-items:center;font:700 13px/1 var(--head);color:var(--text)}
`;

/** A sheet drawn over a real screen: the modal of `sheet()` set into the phone of `behindHtml`. */
const over = (behindHtml, sheetHtml) => {
  const modal = sheetHtml.slice(sheetHtml.indexOf('<div class="scrim">')).replace(/<\/div><\/div>\s*$/, '');
  return behindHtml.replace(/<\/div><\/div>\s*$/, `${modal}</div></div>`);
};
const radio = (on) => `<span class="radio${on ? ' on' : ''}">${on ? '<i></i>' : ''}</span>`;
const option = (on, title, body) => `<div class="opt${on ? ' on' : ''}">${radio(on)}<div><b>${title}</b><small>${body}</small></div></div>`;

/* ── the canonical night, as the full board draws it ──────────────────── */
const homeTop = `<div class="eyebrow">Your group</div><h1 class="home">${GROUP}</h1>`;
const startCta = `<div class="cta"><span class="art">${art('session', 76, { onInk: true })}</span><div><div class="t">Start a session</div><div class="s">$500 buy-in · same rules as last time</div></div></div>`;
const tiles = `<div class="tiles">${tile('The group', '6 on the roster', 'group')}${tile('Sessions', 'Fri 20 Nov', 'sessions')}${tile('My stats', 'across every group you play in', 'stats')}${tile('Poker tools', 'calculator, rulings, boosters', 'tools')}</div>`;
const home = pushRaw({ topHtml: homeTop, body: [startCta, tiles], bar: barMenu() });

const playing = [['Petr', '$1,500'], ['Lena', '$1,000'], ['Ivo', '$1,000'], ['Andro', '$500'], ['Tomáš', '$500']];
const hero = topHero({ label: 'On the table', big: '$4,500', side: '$5,000 in play<br>5 seated · 1 out', shares: [1500, 1000, 1000, 500, 500] });
const tonightBody = [
  label('Still playing · 5'),
  card(playing.map(([name, amount]) => row({ name, amount }))),
  label('Cashed out · 1'),
  card(row({ name: 'Dana', meta: '17:17 · out 2,120', amount: '+$1,620', tone: 'win' })),
];
const tonightBar = barSplit('Rebuy', { label: 'Bill', icon: 'receipt' }, { primaryIcon: 'plus', disc: { label: 'Table admin', hint: 'seat · cash out · end' } });
const results = card([
  row({ name: 'Dana', meta: '+1,620', amount: '+$1,429', tone: 'win', under: terms(`${ico('food', 12)} −110 ${ico('piggy', 12)} −81`) }),
  row({ name: 'Andro', meta: '+460', amount: '+$526', tone: 'win', under: terms(`${ico('food', 12)} −31 +120 ${ico('piggy', 12)} −23`) }),
  row({ name: 'Lena', meta: '+430', amount: '+$429', tone: 'win', under: terms(`${ico('food', 12)} −29 +50 ${ico('piggy', 12)} −22`) }),
  row({ name: 'Tomáš', meta: '−500', amount: '−$500', tone: 'loss' }),
  row({ name: 'Ivo', meta: '−780', amount: '−$780', tone: 'loss' }),
  row({ name: 'Petr', meta: '−1,230', amount: '−$1,230', tone: 'loss' }),
]);

/* New session, three seated: the parts of `full-board/screens/30-opening-a-game.mjs`, which does not export them. */
const summary = card(
  `<div style="display:flex;align-items:center;gap:10px"><div style="flex:1;min-width:0"><div class="num" style="font:700 16px/1.2 var(--head)">$5 / $5 · $500 buy-in</div><div class="muted" style="font-size:12.5px;margin-top:3px">Kitchen &amp; drinks, Group piggy bank</div></div>${pill('Change')}</div>`,
  { pad: true });
const seat = (name, amount) => row({ name, trail: `<span class="num" style="font:700 16.5px/1.1 var(--head);padding-bottom:2px;border-bottom:1.5px dashed var(--outline);flex:none">${amount}</span>` });
const rest = (names) => `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${names.map((n) => `<span class="chip" style="justify-content:space-between">${n}<span class="muted">${ico('plus', 13)}</span></span>`).join('')}<span class="chip dash">${ico('plus', 13)}Someone new</span></div>`;

/* ── the nine phones ──────────────────────────────────────────────────── */
const ALL_DRAFT = 'Every word that names the demo is draft copy. The rest is the app’s own.';
const SCREENS = [
  /* A · a door on Home */
  { id: 'a1-home', c: 'a', step: 'The way in', name: 'A1 · Main menu', route: '/',
    note: 'One dashed row under Start a session. Dashed is already the app’s mark for something that is not there yet; here it marks something that will not stay. One tap opens a table that is already running.',
    flags: [ALL_DRAFT, 'The row is there for everyone, every day. Should it go away after a group’s first real night, or move to Settings?'],
    html: pushRaw({ topHtml: homeTop, bar: barMenu(),
      body: [startCta,
        `<div class="door"><span class="ic">${ico('spadeCard', 20)}</span><div><b>Try a demo night</b><small>A practice table, already playing. Nothing is saved.</small></div></div>`,
        tiles] }) },
  { id: 'a2-tonight', c: 'a', step: 'The night', name: 'A2 · Demo night, running', route: '/session',
    note: 'The title is the marker: Demo night where Tonight would be, and the role line says nothing is saved. Everything else is the real screen, so what you learn here is true of a real night.',
    flags: [ALL_DRAFT, 'The six players are the sample cast (B141 keeps them off a real roster). The person holding the phone is Andro, as on the seeded night.'],
    html: push({ title: 'Demo night', trailing: topPill('3h 16m'), sub: '<b>Practice table</b> · nothing is saved', extra: hero,
      body: [...tonightBody, `<p class="note" style="text-align:center;margin-top:2px">Sample players. Log anything you like.</p>`], bar: tonightBar }) },
  { id: 'a3-end', c: 'a', step: 'The end', name: 'A3 · The demo, settled', route: '/settled',
    note: 'The settled night reads as it always does, then says where it went: nowhere. One action, and it clears the table. There is no way to keep it.',
    flags: [ALL_DRAFT, 'Who pays whom is one tap away on a real night. Here the bar is Finish instead, so that screen is reached from the row above it or not at all: open.'],
    html: push({ title: 'Demo night', sub: 'Not saved · 14:07 → 17:23',
      body: [results,
        `<div class="door" style="align-items:flex-start"><span class="ic">${ico('trash', 18)}</span><div><b>This night was practice</b><small>It is not in Sessions, in anyone’s stats or in the piggy bank. Finish and it is gone.</small></div></div>`],
      bar: bar('Finish the demo', { line: 'Nothing from this night is kept' }) }) },

  /* B · a switch on New session */
  { id: 'b1-new-session', c: 'b', step: 'The way in', name: 'B1 · New session, demo on', route: '/new-night',
    note: 'No new door. The real New session gains one switch, so a demo is your own players, your own buy-in and your own rules. The bar says what kind of table it will open.',
    flags: [ALL_DRAFT, 'A demo night does not spend a Regular’s host night and needs no membership (drawn that way; a server decision).'],
    tall: true,
    html: over(home, sheet({ title: 'New session', sub: GROUP, tall: true,
      body: [summary,
        card(row({ name: 'Demo night', meta: 'Not saved to the group. No stats, nothing to pay.', wrapMeta: true, trail: toggle(true) })),
        label('Who is playing', { quiet: true }),
        card([seat('Dana', '$500'), seat('Andro', '$500'), seat('Lena', '$800')]),
        rest(['Tomáš', 'Ivo', 'Petr'])],
      bar: bar('Open a demo table · 3 seated', { line: '$1,800 on the table · not saved' }) })) },
  { id: 'b2-tonight', c: 'b', step: 'The night', name: 'B2 · Tonight, in pencil', route: '/session',
    note: 'The whole screen is the marker. The ink is hatched and every card has a dashed edge where a saved night has a shadow, so a glance at the phone across the table tells you this one is not being kept.',
    flags: [ALL_DRAFT, 'Watchers: a demo night is on this phone only, so there is nothing to watch or pass. Table admin would lose Pass the game.'],
    html: push({ title: 'Tonight', trailing: `<span class="dtag">DEMO</span>${topPill('3h 16m')}`, sub: '<b>Demo</b> · not saved to the group', extra: hero, body: tonightBody, bar: tonightBar })
      .replace('<div class="top">', '<div class="top hatch">').replace('<div class="body">', '<div class="body pencil">') },
  { id: 'b3-end', c: 'b', step: 'The end', name: 'B3 · Keep this night?', route: '/settled',
    note: 'The decision moves to the end, when you know whether the night was worth keeping. Throwing it away is chosen for you; saving turns the same night into a real one.',
    flags: [ALL_DRAFT, 'Saving a demo makes it a real night after the fact: it would have to queue everything it skipped, and for a Regular it would spend the host night then. Is that wanted, or is a demo always thrown away?'],
    html: over(
      push({ title: 'Tonight', trailing: `<span class="dtag">DEMO</span>`, sub: '<b>Demo</b> · 14:07 → 17:23', body: [results], bar: bar('Who pays whom') })
        .replace('<div class="top">', '<div class="top hatch">').replace('<div class="body">', '<div class="body pencil">'),
      sheet({ title: 'Keep this night?', sub: 'It was a demo, so nothing has been saved yet.',
        body: [
          option(true, 'Throw it away', 'No session, no stats, nothing to pay. The piggy bank is untouched.'),
          option(false, `Save it to ${GROUP}`, 'It becomes Fri 20 Nov in Sessions, with its 6 transfers to pay.'),
          note('This cannot be changed afterwards.')],
        bar: bar('Throw it away') })) },

  /* C · a guided night */
  { id: 'c1-intro', c: 'c', step: 'The way in', name: 'C1 · A night in four steps', route: '/',
    note: 'The demo is a lesson with a start and an end. A sheet says what you will do before you do it, which is the right promise for someone trying the app the day before a game.',
    flags: [ALL_DRAFT, 'Where the sheet opens from is open: a row on Home as in A, the last page of the empty-groups walkthrough, or Settings.'],
    html: over(home, sheet({ title: 'Try a night', sub: 'Run a sample table from the first buy-in to who pays whom. About two minutes.',
      body: [
        card([
          row({ lead: '<span class="stepn">1</span>', name: 'Seat the table', meta: 'Six sample players' }),
          row({ lead: '<span class="stepn">2</span>', name: 'Log a rebuy', meta: 'One tap, one name, one amount' }),
          row({ lead: '<span class="stepn">3</span>', name: 'Count up', meta: 'The app checks the table adds up' }),
          row({ lead: '<span class="stepn">4</span>', name: 'See who pays whom', meta: 'As few transfers as possible' }),
        ].map((r) => r.replace('class="lead"', 'class="lead" style="width:26px"'))),
        note('Nothing you do here is saved to the group.')],
      bar: bar('Start the demo') })) },
  { id: 'c2-coach', c: 'c', step: 'The night', name: 'C2 · Tonight, with a coach', route: '/session', allowOverflow: true,
    note: 'One card floats over the real screen, says the next thing to do and points at the control that does it. It is the only marker; take it away and this is Tonight.',
    flags: [ALL_DRAFT, 'The card covers the foot of the list while it is up. Skip leaves the lesson but keeps the demo table, which then behaves like A.'],
    html: push({ title: 'Demo night', trailing: topPill('3h 16m'), sub: '<b>Step 2 of 4</b> · nothing is saved', extra: hero,
      body: [...tonightBody,
        `<div class="coach"><div class="k"><span>2 of 4</span><i class="on"></i><i class="on"></i><i></i><i></i><span>Skip</span></div><b>Log a rebuy</b><p>Tap Rebuy, then Ivo’s name.</p></div>`],
      bar: tonightBar }) },
  { id: 'c3-done', c: 'c', step: 'The end', name: 'C3 · That’s a whole night', route: '/settled',
    note: 'The end is a hand-off. It reads back what you did in the app’s own figures, then the bar is the real thing: the same Start a session the main menu has.',
    flags: [ALL_DRAFT, 'The four figures are the seeded night’s. If the lesson lets you type your own amounts, they are whatever you made them.'],
    html: push({ title: 'Demo night', sub: 'Finished · nothing was saved',
      body: [
        `<div style="display:flex;align-items:center;gap:6px;margin:2px 0 0"><span style="flex:none;margin-left:-8px">${art('session', 84)}</span><div><div class="h2">That’s a whole night</div><p class="note" style="margin-top:5px">Four steps, start to finish. A real one is the same, with your players.</p></div></div>`,
        label('What you did', { quiet: true }),
        card([
          row({ lead: ico('check', 16), name: 'Seated the table', value: '6 players' }),
          row({ lead: ico('check', 16), name: 'Logged buy-ins', amount: '$5,000' }),
          row({ lead: ico('check', 16), name: 'Counted up', value: 'to the dollar' }),
          row({ lead: ico('check', 16), name: 'Settled', value: '6 transfers' }),
        ]),
        quiet('Play the demo again', { icon: 'restart' })],
      bar: bar('Start a session', { sub: '$500 buy-in · your own players' }) }) },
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
for (const s of SCREENS) { s.html = moneyFont(s.html); s.nav = s.id.includes('new-session') || s.id === 'b3-end' || s.id === 'c1-intro' ? 'sheet' : 'push'; }

/** For `full-board/preview.mjs`, which reads a default export of screens and needs the OWN parts in the page. */
export default SCREENS.map((s) => ({ ...s, html: `<style>${OWN}</style>${s.html}` }));

/* ── what the board says ──────────────────────────────────────────────── */
const CONCEPTS = [
  { id: 'a', letter: 'A', title: 'A door on the main menu', line: 'One tap from Home to a table that is already playing.',
    blurb: 'A dashed row under Start a session opens a practice table with the six sample players seated and a night in progress. The marker is the title: Demo night. When it is settled there is one action, and it clears the table.',
    best: 'Somebody curious, with ten seconds. Nothing to set up and nothing to decide.',
    cost: 'It is somebody else’s table. The owner cannot test their own group’s rules with it, and Home carries a row most people use once.' },
  { id: 'b', letter: 'B', title: 'A switch on New session', line: 'Your players, your rules, and a choice at the end.',
    blurb: 'New session gains one switch. A demo night is opened exactly like a real one and drawn in pencil for as long as it runs: hatched ink, dashed cards. When it ends you are asked once whether to throw it away or save it to the group.',
    best: 'The owner testing without leaving records, and a host rehearsing tonight’s real table an hour early.',
    cost: 'A first-time visitor has to seat people before seeing anything. Saving a demo afterwards is real work on the server.' },
  { id: 'c', letter: 'C', title: 'A guided night', line: 'A two-minute lesson with a start, four steps and an end.',
    blurb: 'A sheet promises four steps. A coach card floats over the real screens, names the next thing to do and points at it. The end reads back what you did and hands you the real Start a session.',
    best: 'Trying the app before a game. It is the only one that makes sure you reach count up and who pays whom.',
    cost: 'The most to build and to keep true: every step is tied to a screen, so a screen change can break the lesson. Little use to the owner as a test tool.' },
];
const OPEN = [
  ['One concept, or two', 'They are not exclusive. B is the owner’s test tool and A or C is the visitor’s; B plus one of the others covers both needs.'],
  ['Can a demo be kept', 'Only B offers it. A and C always throw the night away, which is simpler and cannot leave a record by accident.'],
  ['Membership', 'Drawn as free of the gates: a demo needs no plan and spends no host night. If B can save a demo, the gate would have to apply at that moment.'],
  ['Other phones', 'A demo night lives on one phone. No watch link, no passing the game, no late changes. Table admin would hide Pass the game.'],
  ['The piggy bank and stats', 'Drawn as untouched by a demo in all three. The settled screen still shows what would have gone in.'],
  ['The words', 'Demo night, Practice table, Try a night, Throw it away and the rest are draft. “Copy is final” in the repo, so each needs your yes before it is built.'],
];
const list = (items) => `<div class="pg-rules">${items.map(([b, t]) => `<div><b>${esc(b)}</b>${esc(t)}</div>`).join('')}</div>`;
const cell = (s) => `<figure class="cell" id="s-${s.id}"><div class="pg-ph">${s.html}</div>
  <figcaption><span class="pg-step">${esc(s.step)}</span><b>${esc(s.name)}</b><span>${esc(s.note)}</span>${s.flags.map((f) => `<span class="pg-flag">${esc(f)}</span>`).join('')}</figcaption></figure>`;

const page = `<title>Demo night</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="${FONTS}">
<style>
/* Layout: brief, a sticky strip, one section per concept with its three phones in a row, then the comparison and what is open. */
:root{--bg:#F4F5F7;--panel:#FFFFFF;--fg:#141A2A;--muted:#596171;--line:#DDE1E7;
  --head:'Libre Franklin',system-ui,sans-serif;--body:'Inter',system-ui,sans-serif}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--bg:#10131A;--panel:#191D27;--fg:#ECEEF2;--muted:#A0A7B4;--line:#2A303C;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#10131A;--panel:#191D27;--fg:#ECEEF2;--muted:#A0A7B4;--line:#2A303C;color-scheme:dark}
body{background:var(--bg);color:var(--fg);font:400 15px/1.55 var(--body);margin:0}
.pg-wrap{max-width:1180px;margin:0 auto;padding-block:36px 64px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
.pg-eyebrow{font:600 12px/1 var(--body);letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.pg-wrap>header>h1{font:800 clamp(30px,4vw,42px)/1.05 var(--head);letter-spacing:-.025em;margin:10px 0 12px;text-wrap:balance}
.pg-wrap>section>h2{font:800 24px/1.15 var(--head);letter-spacing:-.02em;margin:0;text-wrap:balance}
.pg-wrap>header>p,.pg-wrap>section>p{margin:0;max-width:74ch;color:var(--muted)}
.pg-wrap>section{margin-top:56px;display:flex;flex-direction:column;gap:14px}
.pg-strip{position:sticky;top:env(safe-area-inset-top,0px);z-index:20;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;background:var(--fg);color:var(--bg);border-radius:14px;padding:10px 14px;margin-top:18px}
.pg-strip b{font:800 14px var(--body)}
.pg-strip a{color:inherit;font-weight:600;font-size:13.5px;opacity:.8}
.pg-mode{display:inline-flex;background:rgba(127,127,127,.28);border-radius:999px;padding:3px;margin-left:auto}
.pg-mode button{font:700 12.5px var(--body);color:inherit;background:none;border:0;border-radius:999px;padding:6px 12px;cursor:pointer}
.pg-mode button[aria-pressed="true"]{background:var(--bg);color:var(--fg)}
.pg-mode button:focus-visible{outline:2px solid #2B6CDF;outline-offset:2px}
.pg-grid{display:flex;flex-wrap:wrap;gap:30px 40px;margin-top:8px}
.cell{margin:0;width:330px;max-width:100%;display:flex;flex-direction:column;gap:12px}
.cell figcaption{display:flex;flex-direction:column;gap:6px;font-size:13px;color:var(--muted)}
.cell figcaption b{color:var(--fg);font-size:14.5px}
.pg-step{font:700 11px/1 var(--body);letter-spacing:.12em;text-transform:uppercase}
.pg-flag{border-top:1px solid var(--line);padding-top:6px;font-size:12.5px}
.pg-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;max-width:800px}
.pg-rules{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px}
.pg-rules div,.pg-two div{background:var(--panel);border-radius:12px;padding:12px 14px;font-size:13.5px;color:var(--muted)}.pg-rules b,.pg-two b{display:block;color:var(--fg);font-size:14px;margin-bottom:2px}
@media (max-width:380px){.pg-ph{transform:scale(.9);transform-origin:top left;margin-bottom:-76px}}
${CSS}
${OWN}
</style>
<div class="pg-wrap">
<header>
  <div class="pg-eyebrow">Design exploration · 15 December 2026 · not a handoff</div>
  <h1>Demo night</h1>
  <p>A night that is not saved to the group: to try the app before a game, and to test without leaving records. Three concepts, each as three phones: the way in, the night running, the end. <b>No app screen has changed.</b></p>
</header>
<nav class="pg-strip" aria-label="Board">
  <b>Demo night</b>${CONCEPTS.map((c) => `<a href="#${c.id}">${c.letter} · ${esc(c.title)}</a>`).join('')}<a href="#open">Open</a>
  <span class="pg-mode" role="group" aria-label="Phone theme"><button type="button" data-ph="light" aria-pressed="true">Light</button><button type="button" data-ph="dark" aria-pressed="false">Dark</button></span>
</nav>
${CONCEPTS.map((c) => `<section id="${c.id}"><div class="pg-eyebrow">Concept ${c.letter} · ${esc(c.line)}</div><h2>${esc(c.title)}</h2><p>${esc(c.blurb)}</p>
  <div class="pg-two"><div><b>Best for</b>${esc(c.best)}</div><div><b>What it costs</b>${esc(c.cost)}</div></div>
  <div class="pg-grid phones">${SCREENS.filter((s) => s.c === c.id).map(cell).join('')}</div></section>`).join('\n')}
<section id="open"><h2>Open questions</h2>${list(OPEN)}</section>
</div>
<script>
document.querySelectorAll('[data-ph]').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('[data-ph]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  document.querySelectorAll('.phones').forEach((p) => p.classList.toggle('dark', b.dataset.ph === 'dark'));
}));
</script>
`;

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  writeFileSync(join(here, 'index.html'), page);
  console.log('wrote index.html', SCREENS.length, 'phones');

  /* ── the canvas: one artboard a phone, a row a concept, light and dark as two pages ── */
  const at = process.argv.indexOf('--canvas');
  if (at > 0) {
    const root = join(process.argv[at + 1], 'project');
    mkdirSync(root, { recursive: true });
    const W = 330, H = 760, GAP = 80, X0 = 700, PITCH = 1560;
    if (/\{\{|\}\}/.test(SCREENS.map((s) => s.html).join(''))) throw new Error('a phone holds a template hole');
    const css = (CSS + OWN).replace(/\}\}/g, '} }');
    const file = (s, dark) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(s.name)}${dark ? ' · dark' : ''}</title>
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
<script type="text/x-dc" data-dc-script data-props='{"dark":{"editor":"boolean","default":${dark}},"$preview":{"width":${W},"height":${H}}}'>
class Component extends DCLogic {
renderVals() {
return { theme: (this.props.dark ?? ${dark}) ? 'dark' : '' };
}
}
</script>
</body>
</html>
`;
    const boards = {}, order = [], notes = {};
    for (const [page, dark] of [['light', false], ['dark', true]]) {
      CONCEPTS.forEach((c, r) => {
        const y = r * PITCH;
        notes[`t-${c.id}-${page}`] = { x: 0, y: y - 250, text: `${c.letter} · ${c.title}`, kind: 'title1', maxW: X0 + 3 * (W + GAP) - GAP, page };
        notes[`c-${c.id}-${page}`] = { x: 0, y, w: 600, text: `${c.line}\n\n${c.blurb}\n\nBest for. ${c.best}\n\nWhat it costs. ${c.cost}`, size: 'm', fill: 'blue', page };
        SCREENS.filter((s) => s.c === c.id).forEach((s, i) => {
          const name = s === SCREENS[0] && !dark ? 'Main.dc.html' : `${s.id}${dark ? '-dark' : ''}.dc.html`;
          const x = X0 + i * (W + GAP);
          writeFileSync(join(root, name), file(s, dark));
          boards[name] = { x, y, w: W, h: H, title: `${s.name}${dark ? ' · dark' : ''}`, radius: 46, page };
          order.push(name);
          notes[`n-${s.id}-${page}`] = { x, y: H + 40 + y, w: W, text: `${s.step}. ${s.note}\n\nOpen: ${s.flags.slice(1).join(' ')}`, size: 's', page };
        });
      });
      notes[`open-${page}`] = { x: X0 + 3 * (W + GAP), y: 0, w: 620, text: `Open questions\n\n${OPEN.map(([b, t]) => `${b}. ${t}`).join('\n\n')}`, size: 's', fill: 'orange', page };
    }
    writeFileSync(join(root, 'canvas.json'), JSON.stringify({ v: 3, createdOnFiles: { v: 1, at: new Date().toISOString() }, title: 'Demo night concepts', launch: { view: 'canvas' },
      pages: [{ id: 'light', name: 'Light' }, { id: 'dark', name: 'Dark' }], boards, order, notes, designSystems: [] }, null, 1));
    console.log('wrote canvas', root, order.length, 'artboards');
  }
}
