import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Money } from '@poker-club/core';
import { expoSqlite, reset } from './testSqlite';

/**
 * B133 — a re-typed roster must not jam the queue.
 *
 * On 12 December a fresh install had re-typed the group's names with new ids.
 * The book already held them, `player_unique_name_per_book` refused the first,
 * and the queue — which halts at its first failure — sent nothing for six
 * weeks. Against the real queue and a real SQLite, with a server that holds
 * "Gega" under its own id and refuses a second.
 */

vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
vi.mock('expo-sqlite', () => expoSqlite);
const kv = new Map<string, string>();
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => kv.get(k) ?? null,
    setItem: async (k: string, v: string) => void kv.set(k, v),
    removeItem: async (k: string) => void kv.delete(k),
  },
}));
let nextId = 0;
vi.mock('expo-crypto', () => ({
  randomUUID: () => `cccccccc-dddd-4eee-8fff-${String(nextId++).padStart(12, '0')}`,
}));
vi.mock('expo-linking', () => ({ createURL: (u: string) => `pokerclub://${u}`, parse: () => ({}) }));

const ME = '29382fdd-ac6b-4fc6-a447-ba8e94a004cb';
const BOOK = 'bbbbbbbb-0000-4000-8000-000000000001';
/** The book's own Gega. */
const BOOKS_GEGA = 'aaaaaaaa-0000-4000-8000-000000000001';
const writes: Array<{ table: string; op: string; row: Record<string, unknown> }> = [];

vi.mock('./supabase', () => {
  const chain = (table: string): Record<string, unknown> => {
    let columns = '';
    const result = (): { data: unknown; error: null } => {
      if (table === 'book') return { data: [{ id: BOOK, group_name: 'Kaklebi' }], error: null };
      if (table === 'player' && columns.startsWith('id, display_name')) {
        return { data: [{ id: BOOKS_GEGA, display_name: 'Gega' }], error: null };
      }
      return { data: [], error: null };
    };
    const q: Record<string, unknown> = {};
    for (const m of ['eq', 'neq', 'in', 'limit', 'match', 'single', 'maybeSingle']) q[m] = () => q;
    q.select = (c: string) => {
      columns = c ?? '';
      return q;
    };
    q.then = (ok: (v: unknown) => unknown) => Promise.resolve(result()).then(ok);
    for (const op of ['insert', 'upsert', 'update', 'delete']) {
      q[op] = (rows?: unknown) => {
        const row = (Array.isArray(rows) ? rows[0] : rows) as Record<string, unknown> | undefined;
        const refused =
          table === 'player' && op === 'upsert' && row?.id !== BOOKS_GEGA && row?.display_name === 'Gega';
        if (!refused) writes.push({ table, op, row: row ?? {} });
        const w: Record<string, unknown> = {};
        for (const m of ['select', 'eq', 'match', 'single']) w[m] = () => w;
        w.then = (ok: (v: unknown) => unknown) =>
          Promise.resolve(
            refused
              ? {
                  data: null,
                  error: { message: 'duplicate key value violates unique constraint "player_unique_name_per_book"' },
                }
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
          data: { session: { user: { id: ME, email: 'host@example.com', is_anonymous: false } } },
        }),
      },
      from: (table: string) => chain(table),
      rpc: async () => ({ data: null, error: null }),
    },
  };
});

const MY_GEGA = 'dddddddd-0000-4000-8000-000000000002';
const CLUB_ID = 'eeeeeeee-0000-4000-8000-000000000003';

beforeEach(() => {
  reset();
  vi.resetModules();
  nextId = 0;
  writes.length = 0;
  kv.clear();
});

describe('B133 — a name the book already holds', () => {
  it('goes up under the book’s id, and the queue empties', async () => {
    const night = await import('./nightStore');
    await night.openNight();
    await night.startNight({
      clubId: CLUB_ID,
      groupName: 'Kaklebi',
      rules: [],
      seats: [{ playerId: MY_GEGA, name: 'Gega', buyIn: 10_000 as Money }],
    });
    const sync = await import('./sync');
    expect(await sync.outbox.count()).toBeGreaterThan(0);

    await sync.drain();

    expect((await sync.syncStatus()).lastError).toBeNull();
    expect(await sync.outbox.count()).toBe(0);
    const ids = writes
      .filter((w) => w.table === 'session_seat' || w.table === 'ledger_entry')
      .map((w) => w.row.player_id);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.every((id) => id === BOOKS_GEGA)).toBe(true);
  });

  it('and the phone keeps its own id', async () => {
    const night = await import('./nightStore');
    await night.openNight();
    await night.startNight({
      clubId: CLUB_ID,
      groupName: 'Kaklebi',
      rules: [],
      seats: [{ playerId: MY_GEGA, name: 'Gega', buyIn: 10_000 as Money }],
    });
    const sync = await import('./sync');
    await sync.drain();
    const open = await night.openNight();
    expect(open!.players.map((p) => p.id)).toEqual([MY_GEGA]);
  });
});
