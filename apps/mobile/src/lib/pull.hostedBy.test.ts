import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * B134 — every pull says whose group each book is.
 *
 * A claimed member's phone holds the host's group under the group's own name,
 * and its roster cannot tell it who runs it. The pull is where the server's
 * answer arrives: `book.host_user_id` against the signed-in account, and the
 * host's name off the seats the server lists for that account.
 */

const stamped: Array<[string, boolean, string | null]> = [];
vi.mock('./nightStore', () => ({ importNights: async () => 0 }));
vi.mock('./clubStore', () => ({
  importRoster: async (book: { id: string }) => ({ clubId: `club-${book.id}`, added: 0 }),
  setClubHost: async (clubId: string, elsewhere: boolean, name: string | null) => {
    stamped.push([clubId, elsewhere, name]);
  },
  takeBookRules: async () => undefined,
}));
vi.mock('./identity', () => ({
  claimedSeatAmong: async () => null,
  syncSeatsFromServer: async () => null,
}));

let books: unknown[] = [];
let rpcCalls = 0;

vi.mock('./supabase', () => {
  const chain = (table: string): Record<string, unknown> => {
    const q: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'in', 'order', 'neq', 'limit']) q[m] = () => q;
    q.then = (ok: (v: unknown) => unknown) =>
      Promise.resolve({ data: table === 'book' ? books : [], error: null }).then(ok);
    return q;
  };
  return {
    isSupabaseConfigured: true,
    supabase: {
      auth: { getSession: async () => ({ data: { session: { user: { id: 'vahicka' } } } }) },
      from: (table: string) => chain(table),
      rpc: async (fn: string) => {
        rpcCalls += 1;
        return fn === 'account_deletion_plan'
          ? { data: { seats: [{ book_id: 'kaklebi', host_name: 'Andro' }] }, error: null }
          : { data: null, error: null };
      },
    },
  };
});

beforeEach(() => {
  stamped.length = 0;
  rpcCalls = 0;
});

describe('the pull, on whose group it is', () => {
  it('marks a group another account hosts, with the host’s name', async () => {
    books = [
      { id: 'kaklebi', group_name: 'Kaklebi', host_user_id: 'andro' },
      { id: 'mine', group_name: 'Vahicka’s game', host_user_id: 'vahicka' },
    ];
    const { pullBooks } = await import('./pull');
    await pullBooks();
    expect(stamped).toEqual([
      ['club-kaklebi', true, 'Andro'],
      ['club-mine', false, null],
    ]);
  });

  it('asks for no names when every book is the reader’s own', async () => {
    books = [{ id: 'mine', group_name: 'Vahicka’s game', host_user_id: 'vahicka' }];
    const { pullBooks } = await import('./pull');
    await pullBooks();
    expect(stamped).toEqual([['club-mine', false, null]]);
    expect(rpcCalls).toBe(0);
  });
});
