import { describe, expect, it, vi } from 'vitest';
import {
  enqueueEntry,
  enqueueOp,
  flushOutbox,
  MemoryOutboxStore,
  OutboxError,
  type OutboxItem,
} from './outbox';
import { money } from './money';
import type { LedgerEntry } from './types';

const SESSION = 's1';
const PETR = 'p-petr';

const draft = (amount: number): Omit<LedgerEntry, 'id' | 'seq'> => ({
  type: 'buyin',
  playerId: PETR,
  amount: money(amount),
});

describe('enqueueEntry()', () => {
  it('allocates seq numbers in order', async () => {
    const store = new MemoryOutboxStore();
    const a = await enqueueEntry(store, SESSION, 'id-a', draft(500));
    const b = await enqueueEntry(store, SESSION, 'id-b', draft(500));
    const c = await enqueueEntry(store, SESSION, 'id-c', draft(1000));

    expect([a.seq, b.seq, c.seq]).toEqual([1, 2, 3]);
    expect(await store.count()).toBe(3);
  });

  it('keeps counting up after entries have been sent and removed', async () => {
    const store = new MemoryOutboxStore();
    await enqueueEntry(store, SESSION, 'id-a', draft(500));
    await enqueueEntry(store, SESSION, 'id-b', draft(500));
    await flushOutbox(store, async () => {});
    expect(await store.count()).toBe(0);

    // the next entry must NOT restart at 1 and collide with what was sent
    const next = await enqueueEntry(store, SESSION, 'id-c', draft(500));
    expect(next.seq).toBe(3);
  });

  it('counts each session separately', async () => {
    const store = new MemoryOutboxStore();
    await enqueueEntry(store, 's1', 'a', draft(500));
    await enqueueEntry(store, 's1', 'b', draft(500));
    const other = await enqueueEntry(store, 's2', 'c', draft(500));
    expect(other.seq).toBe(1);
  });

  it('refuses an entry with no id, which could not be retried safely', async () => {
    const store = new MemoryOutboxStore();
    await expect(enqueueEntry(store, SESSION, '', draft(500))).rejects.toThrow(OutboxError);
  });
});

describe('flushOutbox()', () => {
  it('sends everything when the network is there', async () => {
    const store = new MemoryOutboxStore();
    for (const id of ['a', 'b', 'c']) await enqueueEntry(store, SESSION, id, draft(500));

    const sent: OutboxItem[] = [];
    const result = await flushOutbox(store, async (items) => void sent.push(...items));

    expect(result).toEqual({ pushed: 3, remaining: 0 });
    expect(sent.map((i) => i.id)).toEqual(['a', 'b', 'c']);
  });

  it('sends in the order things were queued, not in id order', async () => {
    const store = new MemoryOutboxStore();
    await enqueueEntry(store, SESSION, 'zzz', draft(100));
    await enqueueEntry(store, SESSION, 'aaa', draft(200));

    const sent: number[] = [];
    await flushOutbox(store, async (items) =>
      void sent.push(...items.map((i) => (i.payload as LedgerEntry).seq)),
    );
    expect(sent).toEqual([1, 2]);
  });

  it('keeps everything when the network is gone', async () => {
    const store = new MemoryOutboxStore();
    for (const id of ['a', 'b']) await enqueueEntry(store, SESSION, id, draft(500));

    const result = await flushOutbox(store, async () => {
      throw new Error('Network request failed');
    });

    expect(result.pushed).toBe(0);
    expect(result.remaining).toBe(2);
    expect(result.stoppedBecause).toBe('Network request failed');
    // nothing was thrown away
    expect(await store.count()).toBe(2);
  });

  it('records the failure against the entry without losing it', async () => {
    const store = new MemoryOutboxStore();
    await enqueueEntry(store, SESSION, 'a', draft(500));
    await flushOutbox(store, async () => {
      throw new Error('offline');
    });

    const [item] = await store.pending(10);
    expect(item.attempts).toBe(1);
    expect(item.lastError).toBe('offline');
    expect((item.payload as LedgerEntry).amount).toBe(500);
  });

  it('picks up where it left off when the network comes back', async () => {
    const store = new MemoryOutboxStore();
    for (const id of ['a', 'b', 'c']) await enqueueEntry(store, SESSION, id, draft(500));

    await flushOutbox(store, async () => {
      throw new Error('offline');
    });
    expect(await store.count()).toBe(3);

    const sent: string[] = [];
    const result = await flushOutbox(store, async (items) => void sent.push(...items.map((i) => i.id)));

    expect(result).toEqual({ pushed: 3, remaining: 0 });
    expect(sent).toEqual(['a', 'b', 'c']);
  });

  it('stops at the first failure so the server never sees a gap', async () => {
    const store = new MemoryOutboxStore();
    for (const id of ['a', 'b', 'c', 'd']) await enqueueEntry(store, SESSION, id, draft(500));

    const seen: string[] = [];
    let call = 0;
    const result = await flushOutbox(
      store,
      async (items) => {
        call++;
        if (call === 2) throw new Error('dropped');
        seen.push(...items.map((i) => i.id));
      },
      { batchSize: 2 },
    );

    expect(seen).toEqual(['a', 'b']); // c and d were not skipped past
    expect(result.pushed).toBe(2);
    expect(result.remaining).toBe(2);
    expect((await store.pending(10)).map((i) => i.id)).toEqual(['c', 'd']);
  });

  it('drains in batches without dropping anything', async () => {
    const store = new MemoryOutboxStore();
    for (let i = 0; i < 57; i++) await enqueueEntry(store, SESSION, `id-${i}`, draft(100));

    const sent = new Set<string>();
    const push = vi.fn(async (items: readonly OutboxItem[]) => {
      for (const i of items) sent.add(i.id);
    });
    const result = await flushOutbox(store, push, { batchSize: 10 });

    expect(result).toEqual({ pushed: 57, remaining: 0 });
    expect(sent.size).toBe(57);
    expect(push).toHaveBeenCalledTimes(6);
  });

  it('does nothing when there is nothing to send', async () => {
    const store = new MemoryOutboxStore();
    const push = vi.fn();
    expect(await flushOutbox(store, push)).toEqual({ pushed: 0, remaining: 0 });
    expect(push).not.toHaveBeenCalled();
  });

  it('is safe to run twice at once — the second finds nothing left', async () => {
    const store = new MemoryOutboxStore();
    for (const id of ['a', 'b']) await enqueueEntry(store, SESSION, id, draft(500));

    const sent: string[] = [];
    const push = async (items: readonly OutboxItem[]) => {
      sent.push(...items.map((i) => i.id));
    };
    const [first, second] = await Promise.all([flushOutbox(store, push), flushOutbox(store, push)]);

    // Both may have sent, but the server dedupes on the entry id, so what
    // matters is that nothing is left behind and nothing is lost.
    expect(first.remaining).toBe(0);
    expect(second.remaining).toBe(0);
    expect(new Set(sent)).toEqual(new Set(['a', 'b']));
  });
});

describe('the queue carries the whole night, not just its money', () => {
  it('sends operations in the order they happened, whatever their kind', async () => {
    const store = new MemoryOutboxStore();

    // Exactly the order a night produces them: the session exists before the
    // players in it, the players before their seats, and the money after all of
    // it. The server's foreign keys mean this order IS the correctness.
    await enqueueOp(store, {
      id: 'op-session',
      sessionId: SESSION,
      kind: 'session.open',
      payload: { stakes: '$5 / $5' },
    });
    await enqueueOp(store, {
      id: 'op-player',
      sessionId: SESSION,
      kind: 'player.upsert',
      payload: { name: 'Petr' },
    });
    await enqueueEntry(store, SESSION, 'op-entry', draft(500));
    await enqueueOp(store, {
      id: 'op-count',
      sessionId: SESSION,
      kind: 'count.upsert',
      payload: { amount: 1200 },
    });

    const sent: string[] = [];
    await flushOutbox(store, async (items) => void sent.push(...items.map((i) => i.kind)));
    expect(sent).toEqual(['session.open', 'player.upsert', 'entry.append', 'count.upsert']);
  });

  it('stops at the first failure, so the server never sees an entry before its session', async () => {
    const store = new MemoryOutboxStore();
    await enqueueOp(store, {
      id: 'op-session',
      sessionId: SESSION,
      kind: 'session.open',
      payload: {},
    });
    await enqueueEntry(store, SESSION, 'op-entry', draft(500));

    const result = await flushOutbox(store, async () => {
      throw new Error('offline');
    });

    expect(result.pushed).toBe(0);
    expect(await store.count()).toBe(2);
    // and the session is still first in the line
    const [first] = await store.pending(10);
    expect(first.kind).toBe('session.open');
  });

  it('re-queueing an operation keeps its place rather than jumping to the back', async () => {
    const store = new MemoryOutboxStore();
    await enqueueOp(store, { id: 'a', sessionId: SESSION, kind: 'session.open', payload: {} });
    await enqueueEntry(store, SESSION, 'b', draft(500));
    // the same op again, with a corrected payload
    await enqueueOp(store, {
      id: 'a',
      sessionId: SESSION,
      kind: 'session.open',
      payload: { stakes: '$5 / $5' },
    });

    const pending = await store.pending(10);
    expect(pending.map((i) => i.id)).toEqual(['a', 'b']);
    expect(pending[0].payload).toEqual({ stakes: '$5 / $5' });
  });

  it('refuses an operation with no id, because it could not be retried safely', async () => {
    const store = new MemoryOutboxStore();
    await expect(
      enqueueOp(store, { id: '', sessionId: SESSION, kind: 'session.open', payload: {} }),
    ).rejects.toThrow(OutboxError);
  });
});

/*
 * B145 — 15 December, live. A night the server will never accept sat at the
 * head of Vahicka's queue (B134's), and the night passed to him that evening
 * queued behind it: two hours of buy-ins never left his phone, and every
 * watcher read the table as it stood at the pass.
 */
describe('one night refused does not hold up another', () => {
  const STUCK = 'stuck-night';
  const TONIGHT = 'tonight';

  const loaded = async (): Promise<MemoryOutboxStore> => {
    const store = new MemoryOutboxStore();
    await enqueueOp(store, { id: 'old-open', sessionId: STUCK, kind: 'session.open', payload: {} });
    await enqueueEntry(store, STUCK, 'old-1', draft(500));
    await enqueueEntry(store, TONIGHT, 'new-1', draft(500));
    await enqueueEntry(store, TONIGHT, 'new-2', draft(500));
    await enqueueEntry(store, STUCK, 'old-2', draft(500));
    return store;
  };

  const refusing = (sent: string[]) => async (items: readonly OutboxItem[]) => {
    if (items.some((i) => i.sessionId === STUCK)) throw new Error('403 session');
    sent.push(...items.map((i) => i.id));
  };

  it('sends the other nights past a refused one, in their own order', async () => {
    const store = await loaded();
    const sent: string[] = [];
    const result = await flushOutbox(store, refusing(sent));

    expect(sent).toEqual(['new-1', 'new-2']);
    expect(result).toEqual({ pushed: 2, remaining: 3, stoppedBecause: '403 session' });
  });

  it('keeps the refused night whole and in order, its head first, for next time', async () => {
    const store = await loaded();
    await flushOutbox(store, refusing([]));
    expect((await store.pending(10)).map((i) => i.id)).toEqual(['old-open', 'old-1', 'old-2']);
  });

  it('never sends a refused night past its own head', async () => {
    const store = await loaded();
    const tried: string[] = [];
    await flushOutbox(
      store,
      async (items) => {
        tried.push(...items.map((i) => i.id));
        if (items.some((i) => i.sessionId === STUCK)) throw new Error('403');
      },
      { batchSize: 1 },
    );
    expect(tried).toEqual(['old-open', 'new-1', 'new-2']);
  });
});

/*
 * B56. The queue halts at its first refusal, on purpose — so one operation the
 * server will never accept blocks every real night behind it, permanently. A
 * night deleted from the phone with its operations still queued is exactly that
 * shape, and the sample night is the one every phone has.
 */
describe('forgetting a session', () => {
  const OTHER = 'other-session';

  const loaded = async (): Promise<MemoryOutboxStore> => {
    const store = new MemoryOutboxStore();
    await enqueueOp(store, { id: 'a', sessionId: SESSION, kind: 'session.open', payload: {} });
    await enqueueEntry(store, SESSION, 'b', draft(500));
    await enqueueOp(store, { id: 'c', sessionId: OTHER, kind: 'session.open', payload: {} });
    await enqueueEntry(store, OTHER, 'd', draft(200));
    return store;
  };

  it('drops everything queued about it', async () => {
    const store = await loaded();
    await store.forgetSession(SESSION);

    expect((await store.pending(10)).map((i) => i.id)).toEqual(['c', 'd']);
    expect(await store.count()).toBe(2);
  });

  it('leaves every other night exactly where it was in the line', async () => {
    const store = await loaded();
    await store.forgetSession(SESSION);
    expect(await store.highestSeq(OTHER)).toBe(1);
  });

  it('forgets the seq high-water too, so a reused id cannot start mid-log', async () => {
    const store = await loaded();
    expect(await store.highestSeq(SESSION)).toBe(1);
    await store.forgetSession(SESSION);
    expect(await store.highestSeq(SESSION)).toBe(0);
  });

  it('is a no-op for a session that was never queued', async () => {
    const store = await loaded();
    await store.forgetSession('never-heard-of-it');
    expect(await store.count()).toBe(4);
  });
});
