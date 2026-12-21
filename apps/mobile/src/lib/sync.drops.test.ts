import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Money } from '@poker-club/core';
import { expoSqlite, reset } from './testSqlite';

/**
 * B162 — what the queue refuses, it writes down.
 *
 * The real queue and a real SQLite. `seed-marek` is the id every phone gave its
 * own seat until B132, and `kitty` the id every group's piggy bank had until
 * B159: both were dropped at the gate for months, and nothing recorded it.
 */
vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
vi.mock('expo-sqlite', () => expoSqlite);
vi.mock('expo-crypto', () => ({ randomUUID: () => 'cccccccc-dddd-4eee-8fff-000000000000' }));
vi.mock('expo-linking', () => ({ createURL: (u: string) => `pokerclub://${u}`, parse: () => ({}) }));
vi.mock('./supabase', () => ({
  isSupabaseConfigured: false,
  supabase: { auth: { getSession: async () => ({ data: { session: null } }) } },
}));

const NIGHT = '11111111-1111-4111-8111-111111111111';
const DANA = '22222222-2222-4222-8222-222222222222';
const sync = () => import('./sync');

beforeEach(() => {
  reset();
  vi.resetModules();
});

describe('an operation the server could never take, on a real night', () => {
  it('is not queued, and is written down with what it was and why', async () => {
    const s = await sync();
    await s.queueCount(NIGHT, 'seed-marek', 4_000 as Money);

    expect(await s.outbox.countFor(NIGHT)).toBe(0);
    expect(await s.outbox.dropped(NIGHT)).toEqual([
      expect.objectContaining({
        id: `count:${NIGHT}:seed-marek`,
        kind: 'count.upsert',
        reason: 'player seed-marek: not an id the server takes',
      }),
    ]);
    expect((await s.syncStatus()).dropped).toBe(1);
  });

  it('a seat, a rule and a payment the same way', async () => {
    const s = await sync();
    await s.queuePlayer(NIGHT, 'Kaklebi', { id: 'seed-marek', name: 'Andro', atTable: true });
    await s.queueRule(NIGHT, 'Kaklebi', { id: 'kitty', collectorPlayerId: DANA } as never);
    await s.queuePayment({ sessionId: NIGHT, fromPlayerId: DANA, toPlayerId: 'seed-marek', paidAt: null } as never);

    expect((await s.outbox.dropped(NIGHT)).map((d) => d.kind).sort()).toEqual([
      'payment.set',
      'player.upsert',
      'rule.upsert',
    ]);
    expect((await s.outbox.unsentFor(NIGHT)).dropped).toBe(3);
  });

  it('one that CAN be sent is queued and nothing is written down', async () => {
    const s = await sync();
    await s.queueCount(NIGHT, DANA, 4_000 as Money);
    expect(await s.outbox.countFor(NIGHT)).toBe(1);
    expect(await s.outbox.dropped()).toEqual([]);
  });

  it('a count that never went and is then cleared is owed to nobody', async () => {
    const s = await sync();
    await s.queueCount(NIGHT, 'seed-marek', 4_000 as Money);
    await s.queueCountCleared(NIGHT, 'seed-marek');
    expect(await s.outbox.dropped()).toEqual([]);
  });
});

describe('a night that is not the server’s at all', () => {
  it('the sample night queues nothing and records nothing — B56, by design', async () => {
    const s = await sync();
    const sample = 'sample:33333333-3333-4333-8333-333333333333';
    await s.queueCount(sample, 'seed-marek', 4_000 as Money);
    await s.queueSessionPatch({ sessionId: sample, status: 'counting' });
    expect(await s.outbox.count()).toBe(0);
    expect(await s.outbox.dropped()).toEqual([]);
  });
});
