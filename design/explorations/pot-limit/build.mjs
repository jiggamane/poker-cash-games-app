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
const SUB = 'what the next player can bet';
const restart = `<span data-restart aria-label="New hand">${topButton('restart')}</span>`;

/* ── a hand, played by taps ───────────────────────────────────────────── */
const START = { middle: 0, acts: [], had: 0, typing: { field: 'middle', digits: '' } };
const keys = (s) => [...String(s)].map((k) => ({ k }));
const play = (...evs) => evs.flat(Infinity).reduce(step, START);
const phone = (h) => {
  const s = potScreen(h);
  return push({ title: 'Pot limit', sub: SUB, subRight: topButton('restart'), extra: s.hero, body: s.body, bar: fill(s.foot) });
};
const pot = (n) => [keys(n), { done: true }];
const act = (a) => ({ act: a });
const other = (n) => [act('other'), keys(n), { done: true }];

const SCREENS = [
  { id: 'open', name: '1 · It opens on the pot', h: START,
    note: 'The keypad is already up on the money before the action, so the first touch is a digit. Before the flop, Post blinds is under the keypad’s place instead (phone 7).',
    flags: ['New: “Pot limit”, “what the next player can bet”, “Pot before the action”, “everything already in the middle”.'] },
  { id: 'bet', name: '2 · Nobody has bet', h: play(pot(100)),
    note: 'One number on the ink: the most the next player can bet. The foot is the action: three sizes at one tap each, Pot the strong one, Other for a typed amount.',
    flags: ['New: “Next player can bet up to”, “the whole pot”, “Bet”, “½ pot”, “¾ pot”, “Pot”, “Other”.'] },
  { id: 'raise', name: '3 · A bet: the number moves', h: play(pot(100), other(50)),
    note: 'The bet is a row in the hand and the ink now answers for the player behind it: call 50, then raise the 200 that makes. Call is the whole first row of the foot, one tap. Raise to: Min, ½ pot, Pot, Other.',
    flags: ['New: “Next player can raise to”, “call $50 + $200 raise”, “Call $50”, “Raise to”, “Min”, “Undo”, “Next round”.'] },
  { id: 'call', name: '4 · One tap: Call', h: play(pot(100), other(50), act('call')),
    note: 'A caller makes the pot bigger for whoever is next. Nothing was typed: the row, the running pot at its right, and the new maximum all come from the tap.' },
  { id: 'reraise', name: '5 · One tap: Pot', h: play(pot(100), other(50), act('call'), act('pot')),
    note: 'Tapping Pot logs the raise at the maximum and the ink moves on to the next player. The chips under the hand ask the one thing the table knows and the app does not: whether the next player already has chips in this round.',
    flags: ['New: “Next player already has in”, “Nothing”.'] },
  { id: 'had', name: '6 · The bettor, facing the raise', h: play(pot(100), other(50), act('call'), act('pot'), { had: 50 }),
    note: 'With $50 picked, the answer is for the player who bet 50: a smaller call, a smaller maximum, and the rule that says why under How it adds up.',
    flags: ['New: “A player with $50 in can raise to”.'] },
  { id: 'blinds', name: '7 · Before the flop', h: play({ done: true }, act('blinds'), keys(1), { done: true }, keys(2), { done: true }),
    note: 'Post blinds asks for two amounts and logs both. First to act can make it $7: 3½ big blinds, the small blind counted as it lies. The rule lines say so, and say what to do if your game counts it as a full blind.',
    flags: ['New: “Post blinds”, “Small blind”, “Big blind”.', 'Open question 2: a setting for “small blind counts as a full big blind” instead of the sentence.'] },
  { id: 'other', name: '8 · Other: a typed raise', h: play(pot(100), other(50), act('other'), keys(120)),
    note: 'The keypad takes the foot’s place. The line beside the figure gives the range: the least (the last bet again) and the most (the pot).',
    flags: ['New: “least $100 · most $250”.'] },
  { id: 'over', name: '9 · Over the pot', h: play(pot(100), other(50), act('other'), keys(300)),
    note: 'A raise above the maximum cannot be logged: Done goes faint and the line says what the most is.',
    flags: ['New: “over the pot: the most is $250”.'] },
  { id: 'street', name: '10 · Next round', h: play(pot(100), other(50), act('call'), act('street')),
    note: 'One tap gathers the bets into the pot and clears the action, so the same hand carries on to the turn without typing the pot again.' },
];
for (const s of SCREENS) s.html = phone(s.h);

const whyPhone = (() => {
  const s = potScreen(play(pot(100), other(50), act('call'), act('pot'), { had: 50 }));
  return push({ title: 'Pot limit', sub: SUB, subRight: topButton('restart'), extra: s.hero, body: [s.body[2]], bar: '' });
})();
const tools = push({ title: 'Poker tools', sub: 'nothing here touches the ledger', body: `<div class="tiles">${
  [tile('Calculator', 'hand and pot odds', 'calculator', 'tools'), tile('Rulings', 'look up a ruling', 'rulings', 'tools'), tile('Boosters', 'bomb pots and more', 'boosters', 'tools'), tile('Pot limit', 'the biggest raise', 'session', 'tools')].join('')}</div>` });

const DECIDED = [
  ['The answer is on the ink', 'One figure, the largest thing on the screen: the most the next player to act can bet or raise to, with the call and the raise that make it beside it. It changes with every action logged.'],
  ['The hand is the input', 'Two things go in: the money before the action, and what players do. Every action is a row under the pot with the running pot at its right, so the table can check the app against the felt.'],
  ['Call is one tap', 'Facing a bet, Call is the whole first row of the foot. Raise to has three one-tap sizes (Min, ½ pot, Pot) and Other for a typed amount. With no bet the row is Bet: ½ pot, ¾ pot, Pot, Other.'],
  ['No seats, no folds', 'A fold moves no chips, so it is not an action here. A player is known only by what they already have in this round, and the app asks for that only when somebody could: the chips “Next player already has in”.'],
  ['Next round, Undo, New hand', 'Next round gathers the bets into the pot. Undo takes back the last action. The round button on the ink clears the hand and brings the keypad back.'],
  ['The rule, where the number is', 'How it adds up writes the sum as the rule is said aloud (call first, the pot with that call, raise by up to that) with this hand’s figures, then only the sentences of the rule this hand uses.'],
  ['The rule itself', 'Read on 13 December in Robert’s Rules of Poker (pot-limit), the TDA rules and the BARGE rulebook § 1.3, which agree: no bet, the most is the pot; facing a bet, the most you can raise by is the pot after your call. The least raise is the size of the last bet or raise.'],
  ['Every figure is the engine’s', 'potLimit() in packages/core, with tests on the rulebooks’ own examples (blinds 100/200: the first raise is to 700). The drawn phones are made by playing taps through the live phone’s own code.'],
];
const OPEN = [
  ['1 · Where it lives', 'Drawn as a fourth tile on Poker tools, in the half Boosters left empty. Its drawing is borrowed (the chip stack) and wants the icon board. Should Tonight’s tools sheet get it too? It would by default.'],
  ['2 · The small blind before the flop', 'Tournaments count it as it lies (open to 3½ big blinds); many cash games count it as a full big blind (open to 4). Drawn as a rule sentence. Alternative: a switch on Post blinds, remembered.'],
  ['3 · Who is “next”', 'The answer assumes a player with nothing in, and offers the amounts others have in as chips. Is one extra tap acceptable for the blinds and for a re-raise coming back, or should the app track seats (more to set up, every fold becomes a tap)?'],
  ['4 · The sizes', 'Min, ½ pot, Pot for a raise; ½, ¾, Pot for a bet. Different ones? ⅓ and ⅔ are in the engine.'],
  ['5 · Part-pot rounding', 'Half a pot of $75 is shown as $37, rounded down, never over. Or round to the table’s smallest chip?'],
  ['6 · Stacks and all-ins', 'Not modelled: a player with less than the maximum is all in for less, and a short all-in that does not reopen the betting is not marked.'],
  ['7 · Every new string', 'Listed under each phone. None is from a handoff.'],
];
const list = (items) => `<div class="pg-rules">${items.map(([b, t]) => `<div><b>${esc(b)}</b>${esc(t)}</div>`).join('')}</div>`;
const cell = (s) => `<figure class="cell" id="s-${s.id}"><div class="pg-ph">${s.html}</div>
  <figcaption><b>${esc(s.name)}</b>${s.note ? `<span class="pg-nt">${esc(s.note)}</span>` : ''}${(s.flags ?? []).map((f) => `<span class="pg-flag">${esc(f)}</span>`).join('')}</figcaption></figure>`;

const live = push({ title: 'Pot limit', sub: SUB, subRight: restart, extra: '<div data-hero></div>', body: '', bar: '<div data-foot></div>' }).replace('<div class="fb">', '<div class="fb lv">');
const drawSource = readFileSync(join(here, 'draw.mjs'), 'utf8').replace(/^export /gm, '');

const page = `<title>Pot limit calculator</title>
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
.fb .pl-hero{padding-top:10px}
.fb .pl-hl{font-size:12.5px;color:rgba(255,255,255,.72);font-weight:500}
.fb .pl-hero .big{font-size:46px}
.fb .pl-hand{padding-top:0;padding-bottom:0}
.fb .pl-hand .row:last-child{border-bottom:0}
.fb .pl-n{width:14px;flex:none;font:700 12px/1 var(--head);color:var(--dim)}
.fb .pl-box{display:inline-block;border:2px solid transparent;border-radius:9px;padding:3px 7px;margin-right:-9px}
.fb .pl-box.on{border-color:var(--text)}
.fb .pl-box.big{font:700 22px/1.1 var(--head);margin-right:0}
.fb .pl-had{display:flex;flex-direction:column;gap:8px;font-size:12.5px;color:var(--muted);margin:0 2px}
.fb .pl-had .chip{height:34px;font-size:13.5px;box-shadow:inset 0 0 0 1.5px var(--line)}
.fb .pl-had .chip.on{box-shadow:none}
.fb .pl-step{display:flex;gap:8px;align-items:flex-start;padding:4px 0;font-size:13.5px}
.fb .pl-step i{width:12px;flex:none;font:700 12px/1.5 var(--head);color:var(--dim);font-style:normal}
.fb .pl-step div{flex:1;min-width:0;font-weight:500}
.fb .pl-step small{display:block;font-weight:400;font-size:11.5px;color:var(--muted)}
.fb .pl-step b{font:700 14.5px/1.35 var(--head);font-variant-numeric:tabular-nums}
.fb .pl-step.tot{border-top:1px solid var(--line);margin-top:4px;padding-top:8px}
.fb .pl-step.tot div{font-weight:800}
.fb .pl-rules{border-top:1px solid var(--line);margin-top:8px;padding-top:8px;display:grid;gap:6px}
.fb .pl-rules p{margin:0;font-size:11.5px;line-height:1.45;color:var(--muted)}
.fb .pl-dock{flex:none;background:var(--sheet);border-top:1px solid var(--line);padding:10px 18px 8px;display:flex;flex-direction:column;gap:8px}
.fb .pl-call{height:50px;border-radius:14px;background:var(--pri);color:var(--onpri);display:flex;align-items:center;justify-content:center;gap:8px;font:700 16px/1 var(--head)}
.fb .pl-call b{font-weight:800}
.fb .pl-row{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;position:relative}
.fb .pl-row em{grid-column:1/-1;font:700 10.5px/1 var(--body);letter-spacing:.12em;text-transform:uppercase;color:var(--muted);font-style:normal;margin:2px 2px -1px}
.fb .pl-sz{height:50px;border-radius:12px;box-shadow:inset 0 0 0 1.5px var(--outline);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-width:0}
.fb .pl-sz small{font:500 11px/1 var(--body);color:var(--muted)}
.fb .pl-sz b{font:700 14px/1 var(--head);font-variant-numeric:tabular-nums}
.fb .pl-sz.strong{box-shadow:inset 0 0 0 2px var(--text)}
.fb .pl-sz.strong small{color:var(--text);font-weight:700}
.fb .pl-quiet{display:flex;justify-content:space-between;font:600 13px/1 var(--body);color:var(--muted);padding:6px 4px 4px}
.fb .pl-quiet span:only-child{margin:0 auto}
.fb .pl-empty{margin:4px 0 0;text-align:center;font-size:13px;color:var(--muted)}
.fb .pl-typed{display:flex;align-items:center;justify-content:space-between;gap:10px}
.fb .pl-typed b{display:block;font:700 15px/1.2 var(--body)}
.fb .pl-typed small{font-size:12px;color:var(--muted)}
.fb .pl-dock .kp{margin:2px -18px -8px}
.lv [data-act],.lv [data-k],.lv [data-had],.lv [data-edit],.lv [data-done],.lv [data-restart]{cursor:pointer;user-select:none}
.lv [data-act]:active,.lv [data-k]:active{opacity:.6}
</style>
<div class="pg-wrap">
<header>
  <div class="pg-eyebrow">Design exploration · 13 December 2026 · not a handoff</div>
  <h1>Pot limit: what can the next player bet?</h1>
  <p>A tool for pot-limit games. The money before the action goes in once; after that every action is a tap, and the largest thing on the screen is the most the next player can bet or raise to. Drawn in the approved look (the full board’s kit). <b>No app screen exists yet.</b> Approve or redirect here first.</p>
</header>
<nav class="pg-strip" aria-label="Board">
  <b>Pot limit</b><a href="#try">Try it</a><a href="#states">The states</a><a href="#why">The rule</a><a href="#decided">Decided</a><a href="#open">Open</a>
  <span class="pg-mode" role="group" aria-label="Phone theme"><button type="button" data-ph="light" aria-pressed="true">Light</button><button type="button" data-ph="dark" aria-pressed="false">Dark</button></span>
</nav>

<section id="try">
  <h2>Try it</h2>
  <p>A working phone on the app’s own arithmetic. It opens mid-hand; the round button starts a new one.</p>
  <div class="pg-try">
    <div class="pg-ph phones">${live}</div>
    <div class="pg-how">
      <ol>
        <li><b>The number on the ink</b> is the answer: the most the next player can bet or raise to.</li>
        <li><b>Call</b> is one tap. So are <b>Min</b>, <b>½ pot</b> and <b>Pot</b>; <b>Other</b> opens the keypad for a typed amount.</li>
        <li><b>Each tap adds a row</b> to the hand and moves the number on to the next player.</li>
        <li><b>Next player already has in</b> appears when somebody has chips in this round and could act again (a blind, an earlier bet). Tap what they have.</li>
        <li><b>Next round</b> gathers the bets into the pot. <b>Undo</b> takes back the last action.</li>
        <li><b>New hand</b> (the round button): type the pot, or <b>Post blinds</b>.</li>
      </ol>
    </div>
  </div>
</section>

<section id="states">
  <h2>The states</h2>
  <p>One hand followed tap by tap, then the blinds, a typed raise and the next round. The yellow notes are strings that are new and not from any handoff.</p>
  <div class="pg-grid phones">${SCREENS.map(cell).join('')}</div>
</section>

<section id="why">
  <h2>The rule, under the hand</h2>
  <p>Scrolling the sheet shows why the number is what it is: the sum in the order the rule is said, and in small text only the sentences of the rule this hand uses. Beside it, where the tool sits.</p>
  <div class="pg-grid phones">${cell({ id: 'why', name: 'How it adds up', html: whyPhone, note: 'Phone 6, scrolled. The third sentence is there because this player already has $50 in; a player with nothing in would not see it.' })}${cell({ id: 'tools', name: 'Poker tools', html: tools, note: 'A fourth tile, in the empty half.', flags: ['New: “Pot limit”, “the biggest raise”. The drawing is borrowed from Session.'] })}</div>
</section>

<section id="decided"><h2>What this draft decides</h2>${list(DECIDED)}</section>
<section id="open"><h2>Open questions</h2>${list(OPEN)}</section>
</div>
<script>${engineScript()}</script>
<script>
(() => {
${drawSource}
  const ICON = ${JSON.stringify(ico('backspace', 22))};
  init(ENGINE, () => ICON);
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
