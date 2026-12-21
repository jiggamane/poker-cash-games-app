import { describe, expect, it, vi } from 'vitest';

vi.mock('./sync', () => ({ outbox: {} }));

/**
 * B161 — 15 December. A phone recorded a passed game for hours and sent none
 * of it, and nothing on Tonight said so.
 */
const at = (h: number, m: number): string => new Date(2026, 11, 15, h, m, 0).toISOString();
const NOW = new Date(2026, 11, 15, 20, 45, 0).getTime();
const u = (over: Partial<import('./unsent').Unsent>): import('./unsent').Unsent => ({
  waiting: 0,
  dropped: 0,
  oldestAt: null,
  undated: false,
  ...over,
});

describe('the row that says the queue has stopped', () => {
  it('says nothing while there is nothing waiting', async () => {
    const { unsentRow } = await import('./unsent');
    expect(unsentRow(u({}), true, NOW)).toBeNull();
  });

  it('says nothing about a change made a moment ago — that is N11', async () => {
    const { unsentRow } = await import('./unsent');
    expect(unsentRow(u({ waiting: 3, oldestAt: at(20, 44) }), true, NOW)).toBeNull();
  });

  it('speaks once the oldest change is two minutes old, with the time it was made', async () => {
    const { unsentRow } = await import('./unsent');
    expect(unsentRow(u({ waiting: 12, oldestAt: at(18, 38) }), true, NOW)).toEqual({
      count: 12,
      line: 'changes not sent since 18:38',
      label: '12 changes not sent since 18:38. Details.',
    });
    expect(unsentRow(u({ waiting: 1, oldestAt: at(20, 43) }), true, NOW)?.line).toBe(
      'change not sent since 20:43',
    );
  });

  it('counts what could never be sent beside what is waiting (B162)', async () => {
    const { unsentRow } = await import('./unsent');
    expect(unsentRow(u({ waiting: 2, dropped: 3, oldestAt: at(19, 0) }), true, NOW)?.count).toBe(5);
    expect(unsentRow(u({ dropped: 1, oldestAt: at(19, 0) }), true, NOW)?.line).toBe(
      'change not sent since 19:00',
    );
  });

  it('a change queued by a build from before the stamp is old, and claims no time', async () => {
    const { unsentRow } = await import('./unsent');
    expect(unsentRow(u({ waiting: 62, undated: true, oldestAt: at(20, 44) }), true, NOW)?.line).toBe(
      'changes not sent',
    );
  });

  it('never on a phone that cannot send: that is Saved on this phone, not a stopped queue', async () => {
    const { unsentRow } = await import('./unsent');
    expect(unsentRow(u({ waiting: 40, oldestAt: at(18, 0) }), false, NOW)).toBeNull();
  });
});
