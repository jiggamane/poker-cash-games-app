/*
 * Draw the app icon — RS8, "Paper poster", chosen 1 December — and write every
 * file the app ships from it into apps/mobile/assets.
 *
 *   NODE_PATH="$(npm root -g)" node scripts/app-icon.mjs
 *
 * This file is the source of the icon. The PNGs are its output and are not to be
 * edited by hand: change the drawing here and run it again. The options it was
 * chosen from are in design/app-icon/, with the reasons.
 *
 * The drawing is SVG rendered by Chromium, with the lettering set in the app's
 * own Libre Franklin ExtraBold loaded from apps/mobile/assets/fonts — so the
 * PNGs do not depend on any font installed on the machine, and the script stops
 * if that face did not load rather than writing out a fallback.
 *
 * The chip: a cream disc printed twice, a green plate first and the ink plate
 * 2 x 1.6 units out of register on top of it, "POKER CLUB" twice round the rim
 * with a star exactly between the two (each word centred in its half of the
 * circle, so the gaps are equal), the spade in an ink centre, paper grain over
 * it all. The spade is the app's original outline with the foot widened to
 * "Wider still" (foot 10.5, neck 4.2 half-widths on the 100-unit square).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { launchOptions } from './chromium.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assets = path.join(root, 'apps/mobile/assets');
const font = path.join(assets, 'fonts/LibreFranklin_800ExtraBold.ttf');

let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
  console.error('playwright is not installed. See scripts/ui-check.mjs:\n  NODE_PATH="$(npm root -g)" node scripts/app-icon.mjs');
  process.exit(1);
}

// ---------- the palette: tokens.ts values, plus the poster's paper ----------
const INK = '#171C27';      // dark ground
const PAPER = '#ECEEF2';    // the spade
const WIN = '#5CCB93';      // the green plate — money, as everywhere in the app
const CREAM = '#F3F1EA';    // the poster paper; also Android's adaptive background colour

// ---------- the spade ----------
function spadePath(F = 10.5, N = 4.2) {
  const f = (v) => +v.toFixed(2), nx = 50 - N, c1 = f(43 + (nx - 43) * 0.37), c2 = f(43 + (nx - 43) * 0.75);
  return `M50 16 C40 31 19 41 19 58 C19 71 32 77 43 70 C${c1} 69 ${c2} 67.5 ${f(nx)} 66 L${f(50 - F)} 84 L${f(50 + F)} 84 L${f(50 + N)} 66 C${f(100 - c2)} 67.5 ${f(100 - c1)} 69 57 70 C68 77 81 71 81 58 C81 41 60 31 50 16 Z`;
}
const SPADE = spadePath();
const spadeAt = (cx, cy, s, fill) => `<path d="${SPADE}" fill="${fill}" transform="translate(${cx - 50 * s} ${cy - 50 * s}) scale(${s})"/>`;

// ---------- the rim lettering ----------
const star = (x, y, r, rot, fill) => {
  const p = Array.from({ length: 10 }, (_, i) => {
    const a = rot + (i * Math.PI) / 5 - Math.PI / 2, rr = i % 2 ? r * 0.42 : r;
    return `${(x + rr * Math.cos(a)).toFixed(2)},${(y + rr * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
  return `<polygon points="${p}" fill="${fill}"/>`;
};
// Each word centred in an equal slice of the circle, a star exactly between: every gap the same.
// The path runs twice round so a word centred near its start never runs off it.
function ringWords(id, r, words, size, fill, ls = 0.6) {
  const n = words.length, half = `A${r} ${r} 0 0 1 ${50 + r} 50 A${r} ${r} 0 0 1 ${50 - r} 50`;
  const band = r + size * 0.36;
  const text = words.map((w, i) => {
    const f = 0.25 + i / n, off = (f < 0.5 ? f + 1 : f) * 50;
    return `<text font-family="Icon Franklin" font-weight="800" font-size="${size}" letter-spacing="${ls}" fill="${fill}" text-anchor="middle"><textPath href="#${id}" startOffset="${off.toFixed(3)}%">${w}</textPath></text>`;
  }).join('');
  const stars = words.map((_, i) => {
    const a = Math.PI + 2 * Math.PI * (0.25 + (i + 0.5) / n);
    return star(50 + band * Math.cos(a), 50 + band * Math.sin(a), size * 0.36, a + Math.PI / 2, fill);
  }).join('');
  return `<path id="${id}" d="M${50 - r} 50 ${half} ${half}" fill="none"/>${text}${stars}`;
}
const WORDS = ['POKER CLUB', 'POKER CLUB'];

// ---------- the chip, on a 100-unit square centred at 50,50 ----------
const DX = 2, DY = 1.6;
function chip(id, { face = CREAM } = {}) {
  return `<circle cx="${50 + DX}" cy="${50 + DY}" r="38" fill="${WIN}"/>`
    + `<circle cx="50" cy="50" r="38" fill="${face}"/>`
    + ringWords(id, 27, WORDS, 8.6, INK)
    + `<circle cx="${50 + DX}" cy="${50 + DY}" r="19" fill="${WIN}"/><circle cx="50" cy="50" r="19" fill="${INK}"/>`
    + spadeAt(50 + DX, 50.5 + DY, 0.29, WIN) + spadeAt(50, 50.5, 0.29, PAPER)
    + `<circle cx="50" cy="50" r="38" fill="none" stroke="${INK}" stroke-width="1.6"/>`;
}
// One colour for Android's themed icon: the disc with the words and the centre cut out, the spade solid.
function mono(id, color) {
  return `<mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><circle cx="50" cy="50" r="38" fill="#fff"/>${ringWords(id + 'w', 27, WORDS, 8.6, '#000')}<circle cx="50" cy="50" r="19" fill="#000"/></mask>`
    + `<circle cx="50" cy="50" r="38" fill="${color}" mask="url(#${id}m)"/>${spadeAt(50, 50.5, 0.29, color)}`;
}
const GRAIN = `<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="1" seed="5" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -1.6 .9"/></filter>`;
const grain = (w = 100, o = 0.18) => `<rect width="${w}" height="${w}" filter="url(#grain)" opacity="${o}"/>`;

// Android draws adaptive layers on 108 units: 72 show after the launcher's mask, 66 are safe.
// The chip (radius 38 + its plate) is scaled to sit inside the safe circle.
const K = 0.8 * 1.08, onAndroid = (inner) => `<g transform="translate(${54 - 50 * K} ${54 - 50 * K}) scale(${K})">${inner}</g>`;

const FILES = [
  // iOS and the App Store: full bleed, opaque, no rounding — iOS applies its own mask.
  { file: 'icon.png', px: 1024, view: 100, opaque: true, body: `<defs>${GRAIN}</defs><rect width="100" height="100" fill="${CREAM}"/>${chip('i')}${grain()}` },
  // Android adaptive: the chip alone on transparency, the paper behind it, and the one-colour mark.
  { file: 'android-icon-foreground.png', px: 512, view: 108, body: onAndroid(chip('a')) },
  { file: 'android-icon-background.png', px: 512, view: 108, body: `<defs>${GRAIN}</defs><rect width="108" height="108" fill="${CREAM}"/>${grain(108)}` },
  { file: 'android-icon-monochrome.png', px: 432, view: 108, body: onAndroid(mono('m', '#FFFFFF')) },
  // The splash mark: the chip on transparency, to sit on whatever background the splash is given.
  { file: 'splash-icon.png', px: 1024, view: 100, body: chip('s') },
  // The browser tab: the whole icon with its corners rounded, since a browser does not round them.
  { file: 'favicon.png', px: 48, view: 100, body: `<defs>${GRAIN}<clipPath id="r"><rect width="100" height="100" rx="22"/></clipPath></defs><g clip-path="url(#r)"><rect width="100" height="100" fill="${CREAM}"/>${chip('f')}${grain()}</g>` },
];

const fontFace = `@font-face { font-family: "Icon Franklin"; font-weight: 800; src: url(data:font/ttf;base64,${fs.readFileSync(font).toString('base64')}) format("truetype"); }`;

const browser = await chromium.launch(launchOptions());
try {
  for (const f of FILES) {
    const page = await browser.newPage({ viewport: { width: f.px, height: f.px }, deviceScaleFactor: 1 });
    await page.setContent(`<!doctype html><style>${fontFace} html,body{margin:0;background:transparent} svg{display:block}</style>
      <svg xmlns="http://www.w3.org/2000/svg" width="${f.px}" height="${f.px}" viewBox="0 0 ${f.view} ${f.view}">${f.body}</svg>`);
    const loaded = await page.evaluate(async () => { await document.fonts.load('800 20px "Icon Franklin"'); await document.fonts.ready; return document.fonts.check('800 20px "Icon Franklin"'); });
    if (!loaded) throw new Error('Libre Franklin ExtraBold did not load; refusing to write an icon in a fallback face.');
    const out = path.join(assets, f.file);
    await page.screenshot({ path: out, omitBackground: !f.opaque, clip: { x: 0, y: 0, width: f.px, height: f.px } });
    await page.close();
    console.log(`${f.file.padEnd(30)} ${f.px} x ${f.px}${f.opaque ? '  opaque' : ''}`);
  }
} finally {
  await browser.close();
}
