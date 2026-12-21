import { beforeEach, describe, expect, it, vi } from 'vitest';
import { expoSqlite, reset } from './testSqlite';

/**
 * B163, B162 — the queue's own record of how long and of what it refused,
 * against a real SQLite.
 */
vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
vi.mock('expo-sqlite', () => expoSqlite);

const NIGHT = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const op = (id: string, sessionId = NIGHT) => ({
  id,
  sessionId,
  kind: 'count.upsert' as const,
  payload: { n: 1 },
  attempts: 0,
});

const fresh = async () => new (await import('./outboxStore')).SqliteOutboxStore();

beforeEach(() => {
  reset();
  vi.resetModules();
  vi.useRealTimers();
});

describe('how long a night has been waiting', () => {
  it('stamps an operation when it is first queued, and keeps the stamp when it is queued again', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-15T18:38:00Z'));
    const store = await fresh();
    await store.add(op('count:a'));
    vi.setSystemTime(new Date('2026-12-15T20:45:00Z'));
    await store.add({ ...op('count:a'), payload: { n: 2 } });
    await store.add(op('count:b'));

    expect(await store.unsentFor(NIGHT)).toEqual({
      waiting: 2,
      dropped: 0,
      oldestAt: '2026-12-15T18:38:00.000Z',
      undated: false,
    });
  });

  it("does not count one night's queue onto another's", async () => {
    const store = await fresh();
    await store.add(op('count:a', OTHER));
    expect((await store.unsentFor(NIGHT)).waiting).toBe(0);
    expect((await store.unsentFor(OTHER)).waiting).toBe(1);
  });

  it('is empty again once the queue has drained', async () => {
    const store = await fresh();
    await store.add(op('count:a'));
    await store.remove(['count:a']);
    expect(await store.unsentFor(NIGHT)).toEqual({ waiting: 0, dropped: 0, oldestAt: null, undated: false });
  });
});

describe('what could never be sent', () => {
  it('is written down, once per operation, and counted for its night and in status', async () => {
    const store = await fresh();
    await store.noteDropped({ id: 'rule:kitty', sessionId: NIGHT, kind: 'rule.upsert', reason: 'rule kitty' });
    await store.noteDropped({ id: 'rule:kitty', sessionId: NIGHT, kind: 'rule.upsert', reason: 'rule kitty' });
    expect((await store.unsentFor(NIGHT)).dropped).toBe(1);
    expect((await store.status()).dropped).toBe(1);
    expect((await store.dropped(NIGHT)).map((d) => d.id)).toEqual(['rule:kitty']);
  });

  it('stops being a drop when the same operation is queued after all', async () => {
    const store = await fresh();
    await store.noteDropped({ id: 'count:a', sessionId: NIGHT, kind: 'count.upsert', reason: 'x' });
    await store.add(op('count:a'));
    expect(await store.unsentFor(NIGHT)).toMatchObject({ waiting: 1, dropped: 0 });
  });

  it('goes with the night when the night is forgotten', async () => {
    const store = await fresh();
    await store.noteDropped({ id: 'count:a', sessionId: NIGHT, kind: 'count.upsert', reason: 'x' });
    await store.forgetSession(NIGHT);
    expect((await store.status()).dropped).toBe(0);
  });
});
