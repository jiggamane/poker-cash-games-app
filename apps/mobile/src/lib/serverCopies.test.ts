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

/**
 * B155 — 15 December. It reached the server settled under no rules (B154), a
 * phone pulled it, and five hours later the settlement was replaced with the
 * group's rules applied. The phone went on showing the scores with no
 * deductions, because nothing ever asked about a settled night again.
 */
describe('a settlement the server has replaced', () => {
  const PIGGY = {
    id: 'kitty',
    name: 'Group piggy bank',
    active: true,
    amountKind: 'percent' as const,
    amount: 10 as Money,
    basis: 'gross' as const,
    charge: 'winners_only' as const,
    destination: 'kitty' as const,
    split: 'evenly' as const,
    collectorPlayerId: IVO,
    sortOrder: 1,
  };
  /** The server's copy with the rule applied, and the figures it stores for it. */
  async function resettled(id: string): Promise<ImportedNight> {
    const core = await import('@poker-club/core');
    const n = { ...settledCopy(id), rules: [PIGGY] } as ImportedNight;
    const r = core.settle({
      players: n.players,
      entries: n.entries,
      finalCounts: new Map(n.counts.map((c) => [c.playerId, c.amount as Money])),
      rules: n.rules,
    });
    return { ...n, serverAnswer: { totalOffTable: r.totalOffTable, transfers: r.transfers } };
  }

  it('replaces the copy this phone froze without the rules', async () => {
    const night = await store();
    const id = uuid(77);
    await night.importNights([settledCopy(id)]); // pulled at 10:50: no rules, no deductions
    const core = await import('@poker-club/core');
    expect(core.ruleOutcomes(night.settlementOf((await night.openNightById(id))!))).toEqual([]);

    const there = await resettled(id);
    expect(there.serverAnswer!.totalOffTable).toBe(500);
    expect(await night.takeChangedSettlements([there])).toBe(1);

    const now = (await night.openNightById(id))!;
    const result = night.settlementOf(now);
    expect(result.totalOffTable).toBe(500);
    expect(core.ruleOutcomes(result).map((o) => o.name)).toEqual(['Group piggy bank']);
    expect(now.meId).toBe(IVO);
  });

  it('leaves a copy that already agrees, and asking twice changes nothing', async () => {
    const night = await store();
    const id = uuid(78);
    const there = await resettled(id);
    await night.importNights([there]);
    expect(await night.takeChangedSettlements([there])).toBe(0);
    await night.importNights([settledCopy(uuid(79))]);
    expect(await night.takeChangedSettlements([await resettled(uuid(79))])).toBe(1);
    expect(await night.takeChangedSettlements([await resettled(uuid(79))])).toBe(0);
  });

  it('never touches a night this phone has not settled, or one it is still sending', async () => {
    const night = await store();
    const id = await openHere(night);
    const there = await resettled(id);
    expect(await night.takeChangedSettlements([there])).toBe(0);
    expect(await night.localStatusOf(id)).toBe('open');
  });

  it('nor one whose rows would not give the server\'s figures here', async () => {
    const night = await store();
    const id = uuid(80);
    await night.importNights([settledCopy(id)]);
    const there = await resettled(id);
    const wrong = { ...there, serverAnswer: { ...there.serverAnswer!, totalOffTable: 999 } };
    expect(await night.takeChangedSettlements([wrong])).toBe(0);
  });
});

/**
 * B154 — the phone that opened a night keeps the rules it opened it with when
 * the server has none of the night's own to give back.
 */
describe('a night replaced by a server that holds no rules for it', () => {
  const KITCHEN = {
    id: 'kitchen',
    name: 'Kitchen & drinks',
    active: true,
    amountKind: 'fixed' as const,
    amount: 170 as Money,
    basis: 'gross' as const,
    charge: 'winners_only' as const,
    destination: 'bill' as const,
    split: 'by_percent' as const,
    collectorPlayerId: DANA,
    sortOrder: 1,
  };

  it('keeps the rules this phone held', async () => {
    const night = await store();
    const id = uuid(81);
    await night.importNights([{ ...settledCopy(id, 'open'), counts: [], rules: [KITCHEN] }]);
    await night.replaceNight(
      { ...settledCopy(id, 'open'), counts: [], rules: [], rulesFrom: 'book' },
      'here',
      uuid(90),
    );
    expect((await night.openNightById(id))!.rules.map((r) => r.id)).toEqual(['kitchen']);
  });

  it('and takes the server\'s where the server has the night\'s own', async () => {
    const night = await store();
    const id = uuid(82);
    await night.importNights([{ ...settledCopy(id, 'open'), counts: [], rules: [KITCHEN] }]);
    await night.replaceNight(
      { ...settledCopy(id, 'open'), counts: [], rules: [], rulesFrom: 'night' },
      'here',
      uuid(90),
    );
    expect((await night.openNightById(id))!.rules).toEqual([]);
  });
});

