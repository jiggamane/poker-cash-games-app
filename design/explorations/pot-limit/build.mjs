/**
 * The pot-limit board: a live phone to try the action entry on, then every
 * state drawn, then what the draft decides and what it leaves open.
 *
 *   node design/explorations/pot-limit/build.mjs
 *
 * Writes `index.html` beside this file. The drawn phones are made by playing
 * taps through `draw.mjs`'s own `step()`, the function the live phone runs, so
 * no figure on the board is typed in. Nothing here is the app.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CSS, FONTS, push, bar, ico, topButton, tile } from '../full-board/kit.mjs';
import { E, engineScript } from './load.mjs';
import { init, potScreen, step } from './draw.mjs';

init(E, ico);
const here = dirname(fileURLToPath(import.meta.url));
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const DONE = bar('Done'), DONE_BLOCKED = bar('Done', { blocked: true });
const fill = (s) => s.replace('%DONE_BLOCKED%', DONE_BLOCKED).replace('%DONE%', DONE);
const SUB = 'the most you can bet, pot limit';
const restart = `<span data-restart aria-label="New hand">${topButton('restart')}</span>`;

/* ── a hand, played by taps ───────────────────────────────────────────── */
const START = { middle: 0, acts: [], had: 0, typing: { field: 'middle', digits: '' } };
const keys = (s) => [...String(s)].map((k) => ({ k }));
const play = (...evs) => evs.flat(Infinity).reduce(step, START);
const phone = (h) => {
  const s = potScreen(h);
  return push({ title: 'Pot bet calculator', sub: SUB, subRight: topButton('restart'), extra: s.hero, body: s.body, bar: fill(s.foot) });
};
const pot = (n) => [keys(n), { done: true }];
const act = (a) => ({ act: a });
const bet = (n) => [act('other'), keys(n), { done: true }];

const SCREENS = [
  { id: 'open', name: '1 · Type the pot', h: START, note: 'It opens with the keypad up. Type what is in the middle, Done.' },
  { id: 'bet', name: '2 · Nobody has acted', h: play(pot(100)), note: 'The answer is the pot. If someone acted before you, add them: Bet. Before the flop: Blinds.' },
  { id: 'one', name: '3 · One player bet', h: play(pot(100), bet(50)), note: 'Player 1 bet 50, so you can raise to 250. To add another player before you: Call is one tap, Raise asks how much.' },
  { id: 'two', name: '4 · A bet and a call', h: play(pot(100), bet(50), act('call')), note: 'One tap added Player 2. The answer moved to 300. The × takes the last player off.' },
  { id: 'typing', name: '5 · Adding a raise', h: play(pot(100), bet(50), act('call'), act('other')), note: 'Raise opens the keypad for Player 3. Three shortcuts, one tap each: 2×, 3×, Pot. The top waits.' },
  { id: 'typing-live', name: '5a · The answer moves as you type', h: play(pot(100), bet(50), act('call'), act('other'), keys(120)), note: 'Each digit moves the big number. Whose amount it is, is said once, above the keypad.' },
  { id: 'typing-over', name: '5b · More than Player 3 may raise', h: play(pot(100), bet(50), act('call'), act('other'), keys(400)), note: 'No number, three words why, and Done is faint.' },
  { id: 'three', name: '6 · Bet, call, raise', h: play(pot(100), bet(50), act('call'), { to: 150 }), note: 'Three players before you. When one of the earlier bets could be yours, the screen asks.' },
  { id: 'mine', name: '7 · It was your bet', h: play(pot(100), bet(50), act('call'), { to: 150 }, { had: 50 }), note: 'You bet the 50, so your call is 100 and your pot bet is 600.' },
  { id: 'blinds', name: '8 · Before the flop', h: play({ done: true }, act('blinds'), keys(1), { done: true }, keys(2), { done: true }), note: 'Blinds takes two amounts. First to act can raise to 7.' },
];
for (const s of SCREENS) s.html = phone(s.h);

const tools = push({ title: 'Poker tools', sub: 'nothing here touches the ledger', body: `<div class="tiles">${
  [tile('Calculator', 'hand and pot odds', 'calculator', 'tools'), tile('Rulings', 'look up a ruling', 'rulings', 'tools'), tile('Boosters', 'bomb pots and more', 'boosters', 'tools'), tile('Pot bet', 'calculator', 'session', 'tools')].join('')}</div>` });

const DECIDED = [
  ['Three things on the screen', 'The answer at the top. The pot. The players who acted before you, in order.'],
  ['Adding a player is one or two taps', 'Call: one tap. Raise or Bet: a tap, then a shortcut (2×, 3×, Pot) or a typed amount.'],
  ['The reason is two lines', 'Under the players, in small text: the pot-limit rule in one sentence, and the sum with this hand’s numbers.'],
  ['The rule', 'No bet yet: the most is the pot. Facing a bet: you call, then raise by everything in the pot including your call. Same in Robert’s Rules of Poker, the TDA rules and the BARGE rulebook.'],
];
const OPEN = [
  ['The tile', 'The screen is “Pot bet calculator” (owner, 13 December). The tile reads “Pot bet” over “calculator”, because a half-width tile cuts the full name, as it cut “Poker calculator”.'],
  ['Small blind', 'Counted as posted (first raise to 3½ big blinds). Many cash games count it as a full big blind (4). One sentence says so; a switch is the alternative.'],
  ['All the words are new', 'None is from a handoff: You can raise to, Before you, Did anyone act before you?, Add Player 2, before you, Do you already have chips in this round?'],
  ['Not in it', 'Stacks and all-ins. The smallest raise allowed.'],
];
const list = (items) => `<div class="pg-rules">${items.map(([b, t]) => `<div><b>${esc(b)}</b>${esc(t)}</div>`).join('')}</div>`;
const cell = (s) => `<figure class="cell" id="s-${s.id}"><div class="pg-ph">${s.html}</div>
  <figcaption><b>${esc(s.name)}</b>${s.note ? `<span class="pg-nt">${esc(s.note)}</span>` : ''}${(s.flags ?? []).map((f) => `<span class="pg-flag">${esc(f)}</span>`).join('')}</figcaption></figure>`;

const live = push({ title: 'Pot bet calculator', sub: SUB, subRight: restart, extra: '<div data-hero></div>', body: '', bar: '<div data-foot></div>' }).replace('<div class="fb">', '<div class="fb lv">');
const drawSource = readFileSync(join(here, 'draw.mjs'), 'utf8').replace(/^export /gm, '');

const page = `<title>Pot bet calculator</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="${FONTS}">
<style>
/* Layout: brief, then a live phone beside how it works, then the states as a wrapping grid of phones, then decided and open. */
:root{--bg:#F4F5F7;--panel:#FFFFFF;--fg:#141A2A;--muted:#596171;--line:#DDE1E7;--flag:#8A5A00;--flagbg:#FFF4D6;
  --head:'Libre Franklin',system-ui,sans-serif;--body:'Inter',system-ui,sans-serif}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--bg:#10131A;--panel:#191D27;--fg:#ECEEF2;--muted:#A0A7B4;--line:#2A303C;--flag:#F2CD7A;--flagbg:#3A2F12;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#10131A;--panel:#191D27;--fg:#ECEEF2;--muted:#A0A7B4;--line:#2A303C;--flag:#F2CD7A;--flagbg:#3A2F12;color-scheme:dark}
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
.pg-try{display:flex;flex-wrap:wrap;gap:28px;align-items:flex-start}
.pg-try .pg-how{display:flex;flex-direction:column;gap:14px;max-width:52ch;min-width:0}
.pg-try ol{margin:0;padding-left:20px;color:var(--muted);display:grid;gap:8px}.pg-try ol b{color:var(--fg)}
.pg-grid{display:flex;flex-wrap:wrap;gap:22px}
.cell{margin:0;width:330px;max-width:100%;display:flex;flex-direction:column;gap:10px}
.cell figcaption{display:flex;flex-direction:column;gap:6px;font-size:13px;color:var(--muted)}
.cell figcaption b{color:var(--fg);font-size:14.5px}
.pg-flag{background:var(--flagbg);color:var(--flag);border-radius:8px;padding:6px 9px;font-size:12.5px}
.pg-rules{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px}
.pg-rules div{background:var(--panel);border-radius:12px;padding:12px 14px;font-size:13.5px;color:var(--muted)}.pg-rules b{display:block;color:var(--fg);font-size:14px;margin-bottom:2px}
@media (max-width:380px){.pg-ph{transform:scale(.9);transform-origin:top left;margin-bottom:-76px}}
${CSS}
/* ── this board's own parts, in the kit's variables ── */
.fb .body{overflow-y:auto}
.fb .pl-hero{padding-top:8px}
.fb .pl-hl{font-size:14px;color:rgba(255,255,255,.8);font-weight:600}
.fb .pl-hero .big{font-size:56px;margin-top:2px}
.fb .pl-hero.preview .pl-hl{color:#fff;text-wrap:balance}
.fb .pl-sub{font-size:13.5px;color:rgba(255,255,255,.8);margin-top:6px}
.fb .pl-pot{display:flex;align-items:center;justify-content:space-between;gap:10px;padding-top:12px;padding-bottom:12px}
.fb .pl-pot b{display:block;font:700 16px/1.2 var(--body)}
.fb .pl-pot small,.fb .pl-typed small{font-size:12px;color:var(--muted)}
.fb .pl-box{font:700 19px/1.1 var(--head);border:2px solid transparent;border-radius:9px;padding:3px 7px;margin-right:-9px}
.fb .pl-box.on{border-color:var(--text)}
.fb .pl-box.big{font-size:22px;margin-right:0}
.fb .pl-list{padding-top:0;padding-bottom:0}
.fb .pl-list .row:last-child{border-bottom:0}
.fb .pl-list .row .a{font-size:17px}
.fb .pl-who{width:26px;height:26px;border-radius:50%;background:var(--raised);display:grid;place-items:center;font:700 12.5px/1 var(--head);flex:none}
.fb .pl-x{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;color:var(--muted);background:var(--raised);flex:none}
.fb .pl-x.none{background:none}
.fb .pl-had{display:flex;flex-direction:column;gap:8px;font-size:13px;font-weight:600;margin:2px 2px 0}
.fb .pl-had .chip{height:36px;box-shadow:inset 0 0 0 1.5px var(--outline)}
.fb .pl-had .chip.on{box-shadow:none}
.fb .pl-why{display:grid;gap:5px;margin:2px 2px 0}
.fb .pl-why p{margin:0;font-size:12px;line-height:1.45;color:var(--muted)}
.fb .pl-why b{color:var(--text)}
.fb .pl-dock{flex:none;background:var(--sheet);border-top:1px solid var(--line);padding:12px 18px 14px;display:flex;flex-direction:column;gap:10px}
.fb .pl-add{font:600 13px/1 var(--body);color:var(--muted);text-align:center}
.fb .pl-btns{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.fb .pl-btn{height:56px;border-radius:16px;background:var(--pri);color:var(--onpri);display:flex;align-items:center;justify-content:center;gap:8px;font:700 17px/1 var(--head)}
.fb .pl-btn+.pl-btn{background:none;color:var(--text);box-shadow:inset 0 0 0 2px var(--text)}
.fb .pl-btn.dead{opacity:.35}
.fb .pl-typed{display:flex;align-items:center;justify-content:space-between;gap:10px}
.fb .pl-typed b{display:block;font:700 16px/1.2 var(--body)}
.fb .pl-quick{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:8px}
.fb .pl-quick>span{height:48px;border-radius:12px;box-shadow:inset 0 0 0 1.5px var(--outline);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px}
.fb .pl-quick small{font:600 11px/1 var(--body);color:var(--muted)}
.fb .pl-quick b{font:700 15px/1 var(--head)}
.fb .pl-dock .kp{margin:0 -18px -14px}
.lv [data-to]{cursor:pointer}
.lv [data-act],.lv [data-k],.lv [data-had],.lv [data-edit],.lv [data-done],.lv [data-restart]{cursor:pointer;user-select:none}
.lv [data-act]:active,.lv [data-k]:active{opacity:.6}
</style>
<div class="pg-wrap">
<header>
  <div class="pg-eyebrow">Design exploration · 13 December 2026 · second take · not a handoff</div>
  <h1>Pot bet calculator</h1>
  <p>Type the pot. Add the players who acted before you. The big number is the most you can bet. <b>No app screen exists yet.</b></p>
</header>
<nav class="pg-strip" aria-label="Board">
  <b>Pot bet calculator</b><a href="#try">Try it</a><a href="#states">Step by step</a><a href="#decided">Decided</a><a href="#open">Open</a>
  <span class="pg-mode" role="group" aria-label="Phone theme"><button type="button" data-ph="light" aria-pressed="true">Light</button><button type="button" data-ph="dark" aria-pressed="false">Dark</button></span>
</nav>

<section id="try">
  <h2>Try it</h2>
  <div class="pg-try">
    <div class="pg-ph phones">${live}</div>
    <div class="pg-how">
      <ol>
        <li><b>Tap Call</b> to add a player who called. One tap.</li>
        <li><b>Tap Raise</b> to add a player who raised: pick 2×, 3× or Pot, or type the amount.</li>
        <li><b>The big number</b> is your pot bet. It changes with every player you add.</li>
        <li><b>The ×</b> takes the last player off. <b>Tap the pot</b> to change it.</li>
        <li><b>The round button</b> starts a new hand.</li>
      </ol>
    </div>
  </div>
</section>

<section id="states">
  <h2>Step by step</h2>
  <div class="pg-grid phones">${SCREENS.map(cell).join('')}${cell({ id: 'tools', name: 'Where it lives', html: tools, note: 'A fourth tile on Poker tools. The drawing is borrowed.' })}</div>
</section>

<section id="decided"><h2>What this draft decides</h2>${list(DECIDED)}</section>
<section id="open"><h2>Open questions</h2>${list(OPEN)}</section>
</div>
<script>${engineScript()}</script>
<script>
(() => {
${drawSource}
  const ICONS = ${JSON.stringify({ backspace: ico('backspace', 22), close: ico('close', 14) })};
  init(ENGINE, (n) => ICONS[n]);
  const DONE = ${JSON.stringify(DONE)}, DONE_BLOCKED = ${JSON.stringify(DONE_BLOCKED)};
  let h = { middle: 100, acts: [{ kind: 'bet', to: 50, had: 0 }], had: 0, typing: null };
  const el = document.querySelector('.lv');
  document.querySelectorAll('[data-ph]').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('[data-ph]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    document.querySelectorAll('.phones').forEach((p) => p.classList.toggle('dark', b.dataset.ph === 'dark'));
  }));
  function render() {
    const s = potScreen(h);
    el.querySelector('[data-hero]').innerHTML = s.hero;
    const body = el.querySelector('.body');
    body.innerHTML = s.body.join('');
    if (!h.typing) body.scrollTop = 0;
    el.querySelector('[data-foot]').innerHTML = s.foot.replace('%DONE_BLOCKED%', DONE_BLOCKED).replace('%DONE%', DONE);
  }
  el.addEventListener('click', (e) => {
    const q = (a) => e.target.closest('[' + a + ']');
    let n, ev;
    if (q('data-restart')) ev = { restart: true };
    else if ((n = q('data-k'))) ev = { k: n.dataset.k };
    else if ((n = q('data-done'))) { if (n.hasAttribute('data-blocked')) return; ev = { done: true }; }
    else if ((n = q('data-to'))) ev = { to: Number(n.dataset.to) };
    else if ((n = q('data-act'))) ev = { act: n.dataset.act };
    else if ((n = q('data-had'))) ev = { had: Number(n.dataset.had) };
    else if (q('data-edit')) ev = { edit: true };
    else return;
    h = step(h, ev);
    render();
  });
  render();
})();
</script>`;

writeFileSync(join(here, 'index.html'), page);
console.log('wrote index.html,', SCREENS.length, 'phones');
