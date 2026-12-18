/**
 * Walk the built app through the end of one real night and photograph every
 * screen on the way: Tonight → Count up → Deductions → Settle up → the settled
 * night in its three views. Same mechanics as scripts/ui-shots.mjs.
 *
 *   node seed-swap.mjs dec12 && bash ../../../scripts/ui-build.sh
 *   node ../../../scripts/ui-serve.mjs ../../../apps/mobile/.web 4321 &
 *   node shoot.mjs dec12 [--light]
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const require_ = createRequire(import.meta.url);
const { chromium } = require_('playwright');

const key = process.argv[2];
const light = process.argv.includes('--light');
/* --v3: the prototype (prototype.py) is applied, so Deductions closes the night itself. */
const v3 = process.argv.includes('--v3');
const tag = v3 ? 'v3-' + key : key;
const night = JSON.parse(fs.readFileSync(path.join(here, 'nights.json'), 'utf8')).nights.find((n) => n.key === key);
const BASE = process.env.UI_CHECK_BASE ?? 'http://127.0.0.1:4321';
const OUT = path.join(here, 'shots');
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, colorScheme: light ? 'light' : 'dark', deviceScaleFactor: 2 });
const page = await ctx.newPage();
const log = [];
async function shot(name) {
  await page.waitForTimeout(700);
  const file = path.join(OUT, `${tag}-${name}${light ? '-light' : ''}.png`);
  await page.screenshot({ path: file });
  /* Every visible word on the screen, for the audit's inventory. */
  const text = await page.evaluate(() => document.body.innerText);
  log.push({ name, text });
  console.log('  ' + path.basename(file));
}
async function scroller(to) {
  return page.evaluate((to) => {
    const s = [...document.querySelectorAll('div')].filter((el) => el.scrollHeight > el.clientHeight + 40 && el.clientHeight > 200);
    const el = s[s.length - 1]; if (!el) return 0;
    el.scrollTop = to === 'end' ? el.scrollHeight : to; return el.scrollHeight - el.clientHeight;
  }, to);
}
/** The whole of a scrolling screen, in as many frames as it takes. */
async function shotAll(name) {
  await shot(name);
  const range = await scroller(0);
  let n = 1;
  for (let y = 600; range > 0 && y < range + 600; y += 600) { await scroller(Math.min(y, range)); await shot(`${name}-${++n}`); if (y >= range) break; }
  await scroller(0); await page.waitForTimeout(300);
}
const tap = async (words, opts = {}) => {
  const all = page.getByText(words, { exact: typeof words === 'string' });
  await (opts.last ? all.last() : all.first()).click({ timeout: 15_000 });
  await page.waitForTimeout(opts.wait ?? 800);
};
const punch = async (digits) => { for (const d of digits) { await page.getByText(d, { exact: true }).last().click({ timeout: 10_000 }); await page.waitForTimeout(50); } };
async function count(name, amount) { await tap(name, { last: true }); await punch(String(amount)); await tap(/^Save .*count$/, { last: true, wait: 900 }); }

await page.goto(BASE + '/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1800);
await page.evaluate(() => { history.pushState({}, '', '/session'); window.dispatchEvent(new PopStateEvent('popstate')); });
await page.waitForTimeout(1800);
await shotAll('01-tonight');
await tap('Table admin');
await shot('02-dock');
const end = page.getByText('End this poker night', { exact: true }).first();
const box = await end.boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.down(); await page.waitForTimeout(2200); await page.mouse.up(); await page.waitForTimeout(1600);
await shotAll('03-count-up-empty');
const order = Object.entries(night.counts);
for (const [i, [nm, amt]] of order.entries()) {
  await count(nm, amt);
  if (i === 0) await shot('04-count-up-one');
}
await shotAll('05-count-up-done');
await tap('Next', { wait: 1500 });
await shotAll('06-deductions');
if (!v3) {
  for (const w of ['Settle up', 'See who pays whom']) { if (await page.getByText(w, { exact: true }).count()) { await tap(w, { last: true, wait: 1500 }); break; } }
  await shotAll('07-settle-up');
}
await tap('Close the session', { wait: 2200 });
await shotAll('08-settled');
const views = ['Final, grouped', 'On table'];
for (const [i, v] of views.entries()) {
  try {
    await page.locator('[data-testid="session-view-control"]').first().click(); await page.waitForTimeout(500);
    if (i === 0) await shot('08b-view-menu');
    await page.getByText(v, { exact: true }).first().click(); await page.waitForTimeout(900);
    await shotAll(`09-settled-${v.toLowerCase().replace(/[^a-z]+/g, '-')}`);
  } catch (e) { console.log('  view', v, 'failed:', e.message.split('\n')[0]); }
}
fs.writeFileSync(path.join(OUT, `${tag}${light ? '-light' : ''}-text.json`), JSON.stringify(log, null, 1));
await browser.close();
console.log('done');
