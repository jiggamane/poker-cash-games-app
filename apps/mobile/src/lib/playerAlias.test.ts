import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => store.get(k) ?? null,
    setItem: async (k: string, v: string) => void store.set(k, v),
  },
}));

import {
  aliasesFor,
  recordAliases,
  resetAliasCache,
  serverIdOf,
  swapIds,
  toLocalIds,
  toServerIds,
} from './playerAlias';

const MINE = '11111111-1111-4111-8111-111111111111';
const BOOKS = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';

beforeEach(() => {
  store.clear();
  resetAliasCache();
});

describe('B133 — the same person under two ids', () => {
  it('finds a re-typed name the book already holds', () => {
    expect(
      aliasesFor(
        [{ id: MINE, name: 'Gega ' }, { id: OTHER, name: 'Oto' }],
        [{ id: BOOKS, name: 'gega' }, { id: OTHER, name: 'Oto' }],
      ),
    ).toEqual([{ local: MINE, server: BOOKS }]);
  });

  it('sends under the book’s id, and reads it back as the phone’s', async () => {
    await recordAliases([{ local: MINE, server: BOOKS }]);
    const entry = { playerId: MINE, payerId: OTHER, amount: 500, counts: { [MINE]: 100 } };
    const sent = await toServerIds(entry);
    expect(sent).toEqual({ playerId: BOOKS, payerId: OTHER, amount: 500, counts: { [BOOKS]: 100 } });
    expect(await toLocalIds(sent)).toEqual(entry);
  });

  it('survives a restart, and the first answer stands', async () => {
    await recordAliases([{ local: MINE, server: BOOKS }]);
    resetAliasCache();
    await recordAliases([{ local: MINE, server: OTHER }]);
    expect(await serverIdOf(MINE)).toBe(BOOKS);
  });

  it('leaves dates and other objects alone', () => {
    const at = new Date(0);
    const out = swapIds({ at, list: [MINE] }, new Map([[MINE, BOOKS]]));
    expect(out.at).toBe(at);
    expect(out.list).toEqual([BOOKS]);
  });
});
