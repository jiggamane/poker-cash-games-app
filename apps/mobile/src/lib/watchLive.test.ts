import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Money } from '@poker-club/core';
import { expoSqlite, reset } from './testSqlite';
import type { ImportedNight } from './nightStore';

/**
 * Watching a game from your seat — `watchLiveNights` in handover.ts, against
 * the real store and a real SQLite.
 *
 * The server decides WHICH games (0035, tested in
 * supabase/test/22_live_nights_for_the_table.sql). What only the phone can get
 * wrong: bringing a watched game in as one it can record on — the 12 December
 * trap — or replacing a night it is recording itself.
 */

vi.mock('react-native', () => ({ Platform: { OS: 'ios' }, AppState: { currentState: 'active' } }));
vi.mock('expo-sqlite', () => expoSqlite);
let nextId = 0;
vi.mock('expo-crypto', () => ({
  randomUUID: () => `cccccccc-dddd-4eee-8fff-${String(nextId++).padStart(12, '0')}`,
}));
vi.mock('expo-linking', () => ({ createURL: (u: string) => `pokerclub://${u}`, parse: () => ({}) }));

const uuid = (n: number): string =>
  `0000${n.toString(16).padStart(4, '0')}-0000-4000-8000-000000000000`.slice(0, 36);
const LIVE = uuid(1);
const DANA = uuid(2);
const IVO = uuid(3);
const BOOK = uuid(90);

/** What the server says: which unsettled nights this account reads, and whose they are. */
let readable: string[] = [];
let yours = false;

vi.mock('./supabase', () => {
  const q: Record<string, unknown> = {};
  for (const m of ['select', 'neq', 'eq', 'in', 'order']) q[m] = () => q;
  q.then = (ok: (v: unknown) => unknown) =>
    Promise.resolve({ data: readable.map((id) => ({ id })), error: null }).then(ok);
  return {
    isSupabaseConfigured: true,
    supabase: {
      auth: { getSession: async () => ({ data: { session: { user: { id: 'me' } } } }) },
      from: () => q,
      rpc: async (fn: string) =>
        fn === 'night_role'
          ? { data: { yours, host: false, recorder: 'Andro', last: null }, error: null }
          : { data: null, error: null },
    },
  };
});

const live = (status: ImportedNight['status'] = 'open'): ImportedNight => ({
  sessionId: LIVE,
  groupName: 'Kaklebi',
  startedAt: '2026-12-19T19:00:00.000Z',
  endedAt: null,
  status,
  stakes: null,
  defaultBuyIn: 10_000,
  rules: [],
  roundingMode: null,
  tableName: null,
  players: [
    { id: DANA, name: 'Dana', atTable: true },
    { id: IVO, name: 'Ivo', atTable: true },
  ],
  entries: [
    {
      id: uuid(201),
      seq: 1,
      type: 'buyin',
      playerId: DANA,
      payerId: null,
      amount: 10_000 as Money,
      correctsEntryId: null,
      occurredAt: '2026-12-19T19:00:00.000Z',
      note: null,
    },
  ],
  counts: [],
  meId: IVO,
});

vi.mock('./pull', () => ({
  pullNight: async (id: string) => (readable.includes(id) ? { night: live(), bookId: BOOK, clubId: 'c' } : null),
  pullBooks: async () => ({ added: 0, books: 0, players: 0 }),
}));

beforeEach(() => {
  reset();
  vi.resetModules();
  nextId = 0;
  readable = [];
  yours = false;
});

describe('a game you are in play at, recorded on another phone', () => {
  it('arrives read-only, held away, and on home', async () => {
    readable = [LIVE];
    const handover = await import('./handover');
    const night = await import('./nightStore');
    await night.openNight();

    expect(await handover.watchLiveNights()).toBe(1);

    const n = (await night.openNightById(LIVE))!;
    expect(n.hold).toBe('away');
    expect(n.meId).toBe(IVO);
    await expect(night.rebuy(IVO, 10_000 as Money)).rejects.toBeInstanceOf(night.NightIsAwayError);
    expect((await night.refreshOpenGames()).map((g) => g.sessionId)).toContain(LIVE);
  });

  it('is brought once: after that the hold loop keeps it fresh', async () => {
    readable = [LIVE];
    const handover = await import('./handover');
    await (await import('./nightStore')).openNight();
    await handover.watchLiveNights();
    expect(await handover.watchLiveNights()).toBe(0);
  });

  it('a game this phone records is never replaced', async () => {
    readable = [LIVE];
    yours = true;
    const handover = await import('./handover');
    await (await import('./nightStore')).openNight();
    expect(await handover.watchLiveNights()).toBe(0);
  });

  it('nothing the server will not show is brought', async () => {
    const handover = await import('./handover');
    await (await import('./nightStore')).openNight();
    expect(await handover.watchLiveNights()).toBe(0);
  });
});
