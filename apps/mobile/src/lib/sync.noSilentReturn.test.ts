import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * B162 — nothing in `sync.ts` may decide on its own that an id cannot be sent.
 *
 * There were fourteen `if (!isUuid(…)) return;` lines in that file, and the
 * rules of two real nights disappeared through one of them without a trace.
 * The decision is `leaves()` now, which writes down what it refuses. This reads
 * the source and fails the day a fifteenth is written beside it.
 */
const source = readFileSync(join(__dirname, 'sync.ts'), 'utf8');

describe('sync.ts tests an id in exactly the places it says it does', () => {
  const uses = source
    .split('\n')
    .map((text, i) => ({ line: i + 1, text: text.trim() }))
    .filter((l) => /\bisUuid\(/.test(l.text) && !l.text.startsWith('*') && !l.text.startsWith('//'));

  it('the gate, the delete of something never sent, and the last look before a send', () => {
    expect(uses.map((l) => l.text)).toEqual([
      'if (!isUuid(scopeId)) return false;',
      'const bad = Object.entries(ids).filter(([, id]) => !isUuid(id));',
      'const wasNeverSent = (id: string): boolean => !isUuid(id);',
      'if (!isUuid(item.sessionId)) return;',
    ]);
  });

  it('and every function that queues goes through the gate', () => {
    const queueing = source.match(/export async function queue\w+/g) ?? [];
    const gated = source.match(/await leaves\(/g) ?? [];
    // One function (`queuePlayer`'s seat rides on its player's gate) queues two
    // operations behind one check; none queues without one.
    expect(queueing.length).toBeGreaterThan(10);
    expect(gated.length).toBe(queueing.length);
  });
});
