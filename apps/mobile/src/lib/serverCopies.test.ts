import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Money } from '@poker-club/core';
import { expoSqlite, reset } from './testSqlite';
import type { ImportedNight } from './nightStore';

/**
 * B140 — the server's settled copy of a night replacing the phone's stale one,
 * against the real store and a real SQLite (`testSqlite.ts`).
 *
 * The night of 12 December was closed on the server from Vahicka's backup. His
 * phone still holds it as "counting", with every row of it queued and unable to
 * send. What must be true when the server's copy arrives: the phone reads the
 * night settled, nothing queued for it is left to halt the queue, the person
 * holding the phone is who the server says they are, and no other night moves.
 */

vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
vi.mock('expo-sqlite', () => expoSqlite);
let nextId = 0;
vi.mock('expo-crypto', () => ({
  randomUUID: () => `cccccccc-dddd-4eee-8fff-${String(nextId++).padStart(12, '0')}`,
}));
vi.mock('expo-linking', () => ({ createURL: (u: string) => `pokerclub://${u}`, parse: () => ({}) }));
vi.mock('./supabase', () => ({
  isSupabaseConfigured: false,
  supabase: { auth: { getSession: async () => ({ data: { session: null } }) } },
}));

const uuid = (n: number): string =>
  `0000${n.toString(16).padStart(4, '0')}-0000-4000-8000-000000000000`.slice(0, 36);
const DANA = uuid(2);
const IVO = uuid(3);
const CLUB = 'Kaklebi';

const store = () => import('./nightStore');
const queue = async () => (await import('./sync')).outbox;

beforeEach(() => {
  reset();
  vi.resetModules();
  nextId = 0;
});

async function openHere(night: Awaited<ReturnType<typeof store>>): Promise<string> {
  await night.openNight();
  await night.startNight({
    clubId: uuid(60),
    groupName: CLUB,
    rules: [],
    seats: [
      { playerId: DANA, name: 'Dana', buyIn: 10_000 as Money },
      { playerId: IVO, name: 'Ivo', buyIn: 10_000 as Money },
    ],
    meId: 'seed-marek', // B132: what a member's phone calls its owner
  });
  return (await night.openNight())!.sessionId;
}

const settledCopy = (sessionId: string, status: ImportedNight['status'] = 'settled'): ImportedNight => ({
  sessionId,
  groupName: CLUB,
  startedAt: '2026-12-12T13:30:00.000Z',
  endedAt: '2026-12-12T23:19:33.447Z',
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
  entries: [1, 2].map((seq) => ({
    id: uuid(200 + seq),
    seq,
    type: 'buyin' as const,
    playerId: seq === 1 ? DANA : IVO,
    payerId: null,
    amount: 10_000 as Money,
    correctsEntryId: null,
    occurredAt: '2026-12-12T13:30:00.000Z',
    note: null,
  })),
  counts: [
    { playerId: DANA, amount: 15_000 as Money },
    { playerId: IVO, amount: 5_000 as Money },
  ],
  meId: IVO, // the seat the server says this account claimed
});

describe("the server's settled copy", () => {
  it('replaces a counting night, and nothing queued for it is left', async () => {
    const night = await store();
    const id = await openHere(night);
    await night.setStatus('counting');
    expect(await (await queue()).countFor(id)).toBeGreaterThan(0);

    await night.takeServerCopy(settledCopy(id));

    expect(await night.localStatusOf(id)).toBe('settled');
    expect(await (await queue()).countFor(id)).toBe(0);
    const now = (await night.openNightById(id))!;
    expect(now.meId).toBe(IVO);
    expect(now.finalCounts.get(DANA)).toBe(15_000);
    expect(await night.readOpenCount()).toBe(0);
  });

  it('is never taken unless it is settled', async () => {
    const night = await store();
    const id = await openHere(night);
    await expect(night.takeServerCopy(settledCopy(id, 'counting'))).rejects.toThrow(/settled/);
    expect(await night.localStatusOf(id)).toBe('open');
    expect(await (await queue()).countFor(id)).toBeGreaterThan(0);
  });
});

describe('when to take it, and when to pull', () => {
  it('takes only an unsettled copy here against a settled one there', async () => {
    const { shouldTake } = await import('./serverCopies');
    const there = settledCopy(uuid(9));
    expect(shouldTake('counting', there)).toBe(true);
    expect(shouldTake('open', there)).toBe(true);
    expect(shouldTake('settled', there)).toBe(false);
    expect(shouldTake(null, there)).toBe(false);
    expect(shouldTake('counting', null)).toBe(false);
    expect(shouldTake('counting', settledCopy(uuid(9), 'counting'))).toBe(false);
  });

  it('names the 12 December night and nothing else', async () => {
    const { SETTLED_ON_SERVER } = await import('./serverCopies');
    expect(SETTLED_ON_SERVER).toEqual(['1d3e06c7-2394-480b-bdc4-830f256c0ce3']);
  });

  it('never pulls while a night is open here, and not twice in ten minutes', async () => {
    const { shouldPull } = await import('./serverCopies');
    expect(shouldPull(10 * 60_000, 0, 0)).toBe(true);
    expect(shouldPull(10 * 60_000, 0, 1)).toBe(false);
    expect(shouldPull(10 * 60_000 + 5, 10, 0)).toBe(false);
  });
});

describe('a night the server re-settled — B155', () => {
  const kitty = {
    id: 'kitty',
    name: 'Group piggy bank',
    active: true,
    amountKind: 'percent',
    amount: 10,
    basis: 'gross',
    charge: 'winners_only',
    destination: 'kitty',
    split: 'evenly',
    collectorPlayerId: DANA,
    sortOrder: 1,
  } as unknown as ImportedNight['rules'][number];
  const resettled = (id: string): ImportedNight => ({ ...settledCopy(id), rules: [kitty], roundingMode: 'tens' });

  it('is taken over a copy settled here with other rules', async () => {
    const { shouldRetake } = await import('./serverCopies');
    const here = { status: 'settled' as const, rules: [], roundingMode: null, queued: 0 };
    expect(shouldRetake(here, resettled(uuid(9)))).toBe(true);
  });
  it('is not taken again once the phone has it', async () => {
    const { shouldRetake } = await import('./serverCopies');
    const here = { status: 'settled' as const, rules: [kitty], roundingMode: 'tens' as const, queued: 0 };
    expect(shouldRetake(here, resettled(uuid(9)))).toBe(false);
  });
  it('never over an unsettled night, a queue, or a server copy not settled', async () => {
    const { shouldRetake } = await import('./serverCopies');
    const here = { status: 'settled' as const, rules: [], roundingMode: null, queued: 0 };
    expect(shouldRetake({ ...here, status: 'counting' }, resettled(uuid(9)))).toBe(false);
    expect(shouldRetake({ ...here, queued: 2 }, resettled(uuid(9)))).toBe(false);
    expect(shouldRetake(here, { ...resettled(uuid(9)), status: 'counting' })).toBe(false);
    expect(shouldRetake(null, resettled(uuid(9)))).toBe(false);
  });
  it('replaces the settled copy here with the server\'s, rules and all', async () => {
    const night = await store();
    const id = await openHere(night);
    await night.takeServerCopy(settledCopy(id));
    await (await queue()).remove((await (await queue()).forSession(id)).map((i) => i.id));
    expect((await night.localTermsOf(id))!.rules).toEqual([]);

    await night.takeServerCopy(resettled(id));

    const terms = (await night.localTermsOf(id))!;
    expect(terms.status).toBe('settled');
    expect(terms.rules).toEqual([kitty]);
    expect(terms.roundingMode).toBe('tens');
  });
  it('names the 15 December night and nothing else', async () => {
    const { RESETTLED_ON_SERVER } = await import('./serverCopies');
    expect(RESETTLED_ON_SERVER).toEqual(['dab55d51-0063-484a-92de-214dcb876c2e']);
  });
});
