import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Money } from '@poker-club/core';
import { expoSqlite, reset } from './testSqlite';

/**
 * B140 — a member's phone must never make a second copy of the group it joined.
 *
 * On 12 December Vahicka's phone queued the group "Kaklebi" for creation under
 * his own account. The group is Andro's; he holds a claimed seat in it. Only a
 * missing profile name stopped the server making a second "Kaklebi" — with the
 * whole night in it, where nobody else could see it.
 *
 * Against the real queue and a real SQLite, with a server that answers as the
 * live one did: no book of that name hosted by this account, and a claimed seat
 * in one hosted by someone else.
 */

vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
vi.mock('expo-sqlite', () => expoSqlite);
let nextId = 0;
vi.mock('expo-crypto', () => ({
  randomUUID: () => `cccccccc-dddd-4eee-8fff-${String(nextId++).padStart(12, '0')}`,
}));
vi.mock('expo-linking', () => ({ createURL: (u: string) => `pokerclub://${u}`, parse: () => ({}) }));

const ME = '319e407a-e56f-4021-83f7-666160c7725e';
/** Every write that reached the fake server, by table. */
const writes: Array<{ table: string; op: string }> = [];
/** Whether the account holds a claimed seat in another host's book of that name. */
let member = true;

vi.mock('./supabase', () => {
  const chain = (table: string): Record<string, unknown> => {
    const result = (): { data: unknown; error: null } => {
      if (table === 'player') return { data: member ? [{ id: 'seat' }] : [], error: null };
      return { data: [], error: null };
    };
    const q: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'neq', 'in', 'limit', 'match', 'single']) q[m] = () => q;
    q.then = (ok: (v: unknown) => unknown) => Promise.resolve(result()).then(ok);
    for (const op of ['insert', 'upsert', 'update', 'delete']) {
      q[op] = () => {
        writes.push({ table, op });
        const w: Record<string, unknown> = {};
        for (const m of ['select', 'eq', 'match', 'single']) w[m] = () => w;
        w.then = (ok: (v: unknown) => unknown) =>
          Promise.resolve(
            table === 'book' && op === 'insert'
              ? { data: { id: 'second-kaklebi' }, error: null }
              : { data: null, error: null },
          ).then(ok);
        return w;
      };
    }
    return q;
  };
  return {
    isSupabaseConfigured: true,
    supabase: {
      auth: {
        getSession: async () => ({
          data: { session: { user: { id: ME, email: 'member@example.com', is_anonymous: false } } },
        }),
      },
      from: (table: string) => chain(table),
      rpc: async () => ({ data: null, error: null }),
    },
  };
});

const uuid = (n: number): string =>
  `0000${n.toString(16).padStart(4, '0')}-0000-4000-8000-000000000000`.slice(0, 36);
const CLUB_ID = uuid(60);
const GROUP = 'Kaklebi';

beforeEach(() => {
  reset();
  vi.resetModules();
  nextId = 0;
  writes.length = 0;
  member = true;
});

describe("a member's phone and the host's group", () => {
  it('drops what it queued about the group, and makes no second group', async () => {
    const sync = await import('./sync');
    await sync.queueBook({ clubId: CLUB_ID, groupName: GROUP, book: {} as never });
    expect(await sync.outbox.count()).toBe(1);

    await sync.drain();

    expect(writes.filter((w) => w.table === 'book')).toEqual([]);
    expect(await sync.outbox.count()).toBe(0);
  });

  it('keeps a night it opened there, and says why it cannot go', async () => {
    const night = await import('./nightStore');
    await night.openNight();
    await night.startNight({
      clubId: CLUB_ID,
      groupName: GROUP,
      rules: [],
      seats: [{ playerId: uuid(2), name: 'Dana', buyIn: 10_000 as Money }],
      meId: uuid(2),
    });
    const id = (await night.openNight())!.sessionId;
    const sync = await import('./sync');
    const before = await sync.outbox.countFor(id);
    expect(before).toBeGreaterThan(0);

    await sync.drain();

    expect(writes.filter((w) => w.table === 'book' || w.table === 'session')).toEqual([]);
    expect(await sync.outbox.countFor(id)).toBe(before);
    expect((await sync.syncStatus()).lastError).toMatch(/hosted by someone else/);
  });

  it('and a host with no book yet still makes one', async () => {
    member = false;
    const sync = await import('./sync');
    await sync.queueBook({ clubId: CLUB_ID, groupName: GROUP, book: {} as never });
    await sync.drain();
    expect(writes.some((w) => w.table === 'book' && w.op === 'insert')).toBe(true);
  });
});
