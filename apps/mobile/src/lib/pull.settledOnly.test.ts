import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ImportedNight } from './nightStore';

/**
 * B140 — the automatic pull brings only finished nights.
 *
 * A night still being played, imported onto a member's phone, lands with no
 * hold: the phone offers to record on it, and its copy never updates, because a
 * pull never replaces a night the phone has. That is how 12 December happened.
 * Fetch my nights still takes everything; the pull nobody asked for does not.
 */

const imported: ImportedNight[] = [];
vi.mock('./nightStore', () => ({
  importNights: async (nights: ImportedNight[]) => {
    imported.push(...nights);
    return nights.length;
  },
  takeChangedSettlements: async () => 0,
}));
vi.mock('./clubStore', () => ({
  importRoster: async () => ({ clubId: 'club', added: 0 }),
  setClubHost: async () => undefined,
  takeBookRules: async () => undefined,
}));
vi.mock('./identity', () => ({
  claimedSeatAmong: async () => null,
  syncSeatsFromServer: async () => null,
}));

const TABLES: Record<string, unknown[]> = {
  book: [{ id: 'book', group_name: 'Kaklebi' }],
  session: [
    { id: 'played-last-week', status: 'settled', started_at: '2026-12-12T13:00:00Z' },
    {
      id: 'being-played-now',
      status: 'live',
      started_at: '2026-12-19T19:00:00Z',
      rules: [{ id: 'kitty', name: 'Group piggy bank', exemptPlayerIds: ['nika'] }],
    },
    { id: 'being-counted-now', status: 'counting', started_at: '2026-12-19T18:00:00Z' },
  ],
};

vi.mock('./supabase', () => {
  const chain = (table: string): Record<string, unknown> => {
    const q: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'in', 'order', 'neq', 'limit']) q[m] = () => q;
    q.then = (ok: (v: unknown) => unknown) =>
      Promise.resolve({ data: TABLES[table] ?? [], error: null }).then(ok);
    return q;
  };
  return {
    isSupabaseConfigured: true,
    supabase: {
      auth: { getSession: async () => ({ data: { session: { user: { id: 'me' } } } }) },
      from: (table: string) => chain(table),
      rpc: async () => ({ data: null, error: null }),
    },
  };
});

beforeEach(() => {
  imported.length = 0;
});

describe('the automatic pull', () => {
  it('brings only settled nights', async () => {
    const { pullBooks } = await import('./pull');
    await pullBooks({ settledOnly: true });
    expect(imported.map((n) => n.sessionId)).toEqual(['played-last-week']);
  });

  it('and Fetch my nights still brings every one', async () => {
    const { pullBooks } = await import('./pull');
    await pullBooks();
    expect(imported.map((n) => n.sessionId).sort()).toEqual([
      'being-counted-now',
      'being-played-now',
      'played-last-week',
    ]);
  });
});

/**
 * B155 — the night of 15 December was passed with no rules on the server, and
 * the phone that took it closed it with no deductions. `money_rule` is empty in
 * this fixture, exactly as it is on the live project.
 */
describe('the rules a night comes down with', () => {
  it('an unsettled night is read under its own rules', async () => {
    const { pullBooks } = await import('./pull');
    await pullBooks();
    const live = imported.find((n) => n.sessionId === 'being-played-now')!;
    expect(live.rules).toEqual([
      { id: 'kitty', name: 'Group piggy bank', exemptPlayerIds: ['nika'] },
    ]);
    expect(live.rulesFrom).toBe('night');
  });

  it('and one the server holds no rules for says they are only the book\'s', async () => {
    const { pullBooks } = await import('./pull');
    await pullBooks();
    const counting = imported.find((n) => n.sessionId === 'being-counted-now')!;
    expect(counting.rules).toEqual([]);
    expect(counting.rulesFrom).toBe('book');
  });
});
