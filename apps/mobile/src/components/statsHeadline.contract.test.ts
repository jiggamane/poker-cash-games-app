import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatSignedToFit, type Money } from '@poker-club/core';

/**
 * B137 — My stats' headline read `−$12,5…` for a $12,500 month.
 *
 * The night `ui-journeys.mjs` plays never puts a five-figure month on My
 * stats, so the screen check cannot see this one; the source can. The card's
 * figure and its average go `k`/`M` from $10,000 (owner, 13 December), and the
 * headline is 30 points, not 34.
 */
const src = fs.readFileSync(path.join(__dirname, '../../app/stats.tsx'), 'utf8');

describe('My stats headline', () => {
  it('goes compact from $10,000', () => {
    expect(src).toMatch(/const HEAD_FITS = 10_000;/);
    expect(src).toMatch(/formatSignedToFit\(net, HEAD_FITS\)/);
    expect(src).toMatch(/formatSignedToFit\(stats\.average as Money, HEAD_FITS\)/);
    // what that threshold draws, through core's own formatter
    expect(formatSignedToFit(-12_500 as Money, 10_000)).toBe('\u2212$12.5k');
    expect(formatSignedToFit(9_999 as Money, 10_000)).toBe('+$9,999');
    expect(formatSignedToFit(2_340_000 as Money, 10_000)).toBe('+$2.3M');
  });

  it('is drawn at 30, not 34', () => {
    expect(src).toMatch(/fontSize: z\(30\),\s*fontWeight: '700',\s*letterSpacing: z\(-0\.9\)/);
  });
});
