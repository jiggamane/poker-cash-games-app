/**
 * The review page for this exploration: every frame with its note and its open strings.
 *   node design/explorations/groups-on-home/build.mjs     → index.html beside this file
 */
import { writeFileSync } from 'node:fs';
import { CSS, FONTS } from '../full-board/kit.mjs';
import screens from './screens.mjs';

const by = Object.fromEntries(screens.map((s) => [s.id, s]));
const fig = (id) => { const s = by[id]; return `<figure><div class="ph">${s.html}</div><figcaption><b>${s.name}</b>${s.note ? `<p>${s.note}</p>` : ''}</figcaption></figure>`; };
const band = (title, lead, ids) => `<section><h2>${title}</h2><p class="lead">${lead}</p><div class="strip">${ids.map(fig).join('')}</div></section>`;
const flags = [...new Set(screens.flatMap((s) => s.flags ?? []))];

const html = `<title>Groups on Home</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="${FONTS}">
<style>
/* layout: one reading column of text, each section followed by a strip of phones that scrolls sideways on its own */
:root{--bg:#F4F5F7;--fg:#141A2A;--mut:#596171;--line:#DDE1E8;--panel:#FFFFFF;--chip:#141A2A;--onchip:#FFFFFF;
  --hd:'Libre Franklin',system-ui,sans-serif;--bd:'Inter',system-ui,sans-serif}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#10131A;--fg:#ECEEF2;--mut:#9AA2B1;--line:rgba(255,255,255,.12);--panel:#171C27;--chip:#ECEEF2;--onchip:#141A2A;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#10131A;--fg:#ECEEF2;--mut:#9AA2B1;--line:rgba(255,255,255,.12);--panel:#171C27;--chip:#ECEEF2;--onchip:#141A2A;color-scheme:dark}
body{background:var(--bg);color:var(--fg);font:400 15px/1.55 var(--bd)}
.wrap{max-width:1180px;margin:0 auto;padding-block:36px 64px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));display:flex;flex-direction:column;gap:44px}
header{display:flex;flex-direction:column;gap:10px}
.eye{font:700 11px/1 var(--bd);letter-spacing:.12em;text-transform:uppercase;color:var(--mut)}
h1{font:800 34px/1.05 var(--hd);letter-spacing:-.02em;margin:0;text-wrap:balance}
h2{font:700 21px/1.15 var(--hd);letter-spacing:-.01em;margin:0 0 6px;text-wrap:balance}
p{margin:0}.lead,header p,li{max-width:66ch}.lead{color:var(--mut)}
section{display:flex;flex-direction:column;min-width:0}
.strip{display:flex;gap:22px;overflow-x:auto;padding:18px 2px 10px;margin-top:6px}
figure{margin:0;flex:none;width:330px;display:flex;flex-direction:column;gap:10px}
figcaption b{font:700 14px/1.3 var(--hd)}figcaption p{font-size:12.5px;line-height:1.5;color:var(--mut);margin-top:3px}
.sw{align-self:flex-start;display:inline-flex;border:1px solid var(--line);border-radius:999px;padding:3px;background:var(--panel)}
.sw button{font:600 13px/1 var(--bd);padding:8px 14px;border:0;border-radius:999px;background:none;color:var(--mut);cursor:pointer}
.sw button[aria-pressed="true"]{background:var(--chip);color:var(--onchip)}
.sw button:focus-visible{outline:2px solid var(--fg);outline-offset:2px}
.rules{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:1px;background:var(--line);border:1px solid var(--line);border-radius:14px;overflow:hidden}
.rules div{background:var(--panel);padding:14px 16px;min-width:0}
.rules b{display:block;font:700 15px/1.2 var(--hd);margin-bottom:4px}.rules span{font-size:13px;color:var(--mut)}
ol,ul{margin:8px 0 0;padding-left:20px;display:flex;flex-direction:column;gap:8px}li{font-size:14px}
${CSS}
</style>
<div class="wrap">
<header>
  <div class="eye">Exploration · 2 December · second pass · nothing here is built</div>
  <h1>Groups on Home</h1>
  <p>Home keeps the shapes it has: the session card, the 128 tiles, the footer. Two or three groups are added as tiles of the same shape. More than that go into a selector, and the selector is Home’s title.</p>
  <div class="sw" role="group" aria-label="Phone theme"><button id="t-light" type="button">Light phones</button><button id="t-dark" type="button">Dark phones</button></div>
</header>

<div class="rules">
  <div><b>1 group</b><span>Home as it is today.</span></div>
  <div><b>2–3 groups</b><span>A tile per group where “The group” tile is, and one more row. Nothing else moves.</span></div>
  <div><b>4 or more</b><span>Today’s four tiles again. The title becomes “All groups” with a chevron, and the groups are inside it.</span></div>
</div>

<div id="phones">
${band('Two or three groups: added tiles', 'Each group gets the tile “The group” has today, with its own name on it. Sessions and My stats stay tiles and read across every group.', ['gh-1', 'gh-2', 'gh-3', 'gh-3-live'])}
${band('Four or more: the title is the selector', 'On “All groups” Home is the overview. Pick a group and Home is exactly what it is today for that group, so an admin reaches one group’s games through the same Sessions tile.', ['gh-sel', 'gh-sel-open', 'gh-sel-one', 'gh-sessions'])}
${band('Alternative: swipe the title', 'The same selector without a menu.', ['gh-swipe'])}
</div>

<section><h2>What I would pick</h2>
<ul>
  <li><b>The menu over the swipe.</b> It shows your standing and a running night for every group at once, and it has room for New group and the invite code.</li>
  <li><b>Switch to the selector at four.</b> Three groups fill the six-tile grid exactly. If you would rather switch at three, the selector frames are the same with three rows.</li>
</ul></section>

<section><h2>Decisions this needs from you</h2>
<ol>
  <li><b>Does picking a group on Home narrow My stats too?</b> Sessions and My stats share one remembered filter today, and the selector is drawn as that same filter. If My stats must always open on everything, it needs its own.</li>
  <li><b>Home’s title with two or three groups.</b> There is no selector there, so the title is a placeholder (“The Poker Club”). The other option is to use the selector from two groups up and drop the added tiles.</li>
  <li><b>Which group “Start a session” opens on the overview.</b> Drawn as the last group you hosted, named on the card.</li>
  <li><b>Long group names on a tile.</b> Drawn smaller than the other tile names and on two lines.</li>
  <li><b>Where New group goes at exactly three groups</b>, when the grid is full.</li>
</ol></section>

<section><h2>Words that are not in the app yet</h2>
<ul>${flags.map((f) => `<li>${f}</li>`).join('')}</ul></section>
</div>
<script>
(function(){var p=document.getElementById('phones'),l=document.getElementById('t-light'),d=document.getElementById('t-dark');
function set(dark){p.classList.toggle('dark',dark);l.setAttribute('aria-pressed',String(!dark));d.setAttribute('aria-pressed',String(dark));}
var t=document.documentElement.getAttribute('data-theme');
set(t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches);
l.onclick=function(){set(false)};d.onclick=function(){set(true)};})();
</script>`;
writeFileSync(new URL('./index.html', import.meta.url), html);
console.log('wrote index.html', (html.length / 1024).toFixed(0) + ' KB');
