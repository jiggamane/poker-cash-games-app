import { describe, expect, it, vi } from 'vitest';
import { settle, type Money, type MoneyRule } from '@poker-club/core';
import { inputOf, intoGroup, opsFor, type GroupBook } from './intoGroup';
import type { ImportedNight } from './nightStore';

/**
 * B143 — a night recorded on a member's phone, moved into the host's group.
 *
 * Shaped like 12 December: the member's phone calls the host `seed-marek`
 * (B132), has its own ids for two of the players, lists a demo name who never
 * played (B141), and stopped at counting with every seat counted.
 */

vi.mock('expo-crypto', () => ({ randomUUID: () => 'ffffffff-ffff-4fff-8fff-ffffffffffff' }));

const u = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const money = (n: number) => n as Money;

// The book, as the server holds it.
const ANDRO = u(1);
const LEVANI = u(2);
const VAHICKA = u(3);
const book: GroupBook = {
  bookId: u(100),
  groupName: 'Kaklebi',
  players: [
    { id: ANDRO, name: 'Andro' },
    { id: LEVANI, name: 'Levani' },
    { id: VAHICKA, name: 'Vahicka' },
  ],
  hostPlayerId: ANDRO,
};

// The member's phone.
const SESSION = u(500);
const P_HOST = 'seed-marek';
const P_LEVANI = u(900); // re-typed: a different id, the same person
const P_SHONO = u(901); // not in the book at all
let entryN = 600;
const entry = (
  seq: number,
  type: 'buyin' | 'rebuy' | 'expense',
  who: string,
  amount: number,
): ImportedNight['entries'][number] => ({
  id: u(entryN++),
  seq,
  type,
  ...(type === 'expense' ? { payerId: who, playerId: null } : { playerId: who, payerId: null }),
  amount: money(amount),
  correctsEntryId: null,
  occurredAt: `2026-12-12T2${seq % 4}:00:00.000Z`,
  note: type === 'expense' ? 'Pizza' : null,
});

const kitty: MoneyRule = {
  id: 'kitty',
  name: 'Group piggy bank',
  active: true,
  amountKind: 'percent',
  amount: money(5),
  basis: 'gross',
  charge: 'winners_only',
  destination: 'kitty',
  split: 'evenly',
  collectorPlayerId: P_HOST,
  sortOrder: 1,
};

const night = (): ImportedNight => {
  entryN = 600;
  return {
    sessionId: SESSION,
    groupName: 'kaklebi ',
    startedAt: '2026-12-12T19:00:00.000Z',
    endedAt: '2026-12-12T23:19:33.000Z',
    status: 'counting',
    stakes: null,
    defaultBuyIn: 5_000,
    rules: [kitty],
    meId: VAHICKA,
    players: [
      { id: P_HOST, name: 'Andro', atTable: true },
      { id: P_LEVANI, name: ' levani', atTable: true },
      { id: VAHICKA, name: 'Vahicka', atTable: true },
      { id: P_SHONO, name: 'Shono', atTable: true },
      { id: 'seed-radka', name: 'Radka', atTable: false },
    ],
    entries: [
      entry(1, 'buyin', P_HOST, 5_000),
      entry(2, 'buyin', P_LEVANI, 5_000),
      entry(3, 'buyin', VAHICKA, 5_000),
      entry(4, 'buyin', P_SHONO, 5_000),
      entry(5, 'rebuy', P_SHONO, 5_000),
      entry(6, 'expense', VAHICKA, 1_400),
    ],
    counts: [
      { playerId: P_HOST, amount: 2_000 },
      { playerId: P_LEVANI, amount: 14_000 },
      { playerId: VAHICKA, amount: 9_000 },
      { playerId: P_SHONO, amount: 0 },
    ],
  };
};

const AT = '2026-12-13T10:00:00.000Z';
const mint = (() => {
  let n = 0;
  return () => u(800 + n++);
})();

describe('a member’s night, into the host’s group', () => {
  const plan = intoGroup(night(), book, mint, AT);
  if (!plan.ok) throw new Error(plan.reason);

  it('names everybody by the book’s ids, matched by name', () => {
    const ids = plan.night.players.map((p) => p.id);
    expect(ids).toEqual([ANDRO, LEVANI, VAHICKA, plan.added[0]!.id]);
    expect(plan.night.players.map((p) => p.name)).toEqual(['Andro', 'Levani', 'Vahicka', 'Shono']);
    expect(plan.night.groupName).toBe('Kaklebi');
  });

  it('adds who played and is not in the book, under a new id — never the phone’s', () => {
    expect(plan.added).toHaveLength(1);
    expect(plan.added[0]!.name).toBe('Shono');
    expect(plan.added[0]!.id).not.toBe(P_SHONO);
  });

  it('leaves out a name that never played', () => {
    expect(plan.dropped).toEqual(['Radka']);
  });

  it('leaves no id of the member’s phone anywhere in the night', () => {
    const text = JSON.stringify(plan.night) + JSON.stringify(plan.closed.payload);
    for (const old of [P_HOST, P_LEVANI, P_SHONO, 'seed-radka']) expect(text).not.toContain(old);
  });

  it('keeps the session id, every entry id and every seq', () => {
    const before = night();
    expect(plan.night.sessionId).toBe(SESSION);
    expect(plan.night.entries.map((e) => [e.id, e.seq])).toEqual(
      before.entries.map((e) => [e.id, e.seq]),
    );
  });

  it('settles to the same transfers the member’s phone would, under the new names', () => {
    const theirs = settle(inputOf(night()));
    const ours = plan.closed.result;
    const name = (r: typeof ours, id: string) => r.players.find((p) => p.playerId === id)!.name;
    const asNames = (r: typeof ours) =>
      r.transfers.map((t) => `${name(r, t.fromPlayerId)}>${name(r, t.toPlayerId)}:${t.amount}`);
    expect(asNames(ours).map((s) => s.toLowerCase().replace(/\s/g, ''))).toEqual(
      asNames(theirs).map((s) => s.toLowerCase().replace(/\s/g, '')),
    );
    expect(ours.totalOffTable).toBe(theirs.totalOffTable);
    expect(plan.closed.verification).toMatchObject({ ok: true });
  });

  it('is the host’s night on the host’s phone, and settled', () => {
    expect(plan.night.meId).toBe(ANDRO);
    expect(plan.night.status).toBe('settled');
    expect(plan.night.endedAt).toBe('2026-12-12T23:19:33.000Z');
  });
});

describe('what it queues', () => {
  const plan = intoGroup(night(), book, mint, AT);
  if (!plan.ok) throw new Error(plan.reason);
  const ops = opsFor(plan.night, plan.added, plan.closed);
  const kinds = ops.map((o) => o.kind);

  it('in the order the server needs: session, new people, seats, entries, counts, close', () => {
    expect(kinds).toEqual([
      'session.open',
      'player.upsert',
      ...Array(4).fill('seat.upsert'),
      ...Array(6).fill('entry.append'),
      ...Array(4).fill('count.upsert'),
      'session.close',
    ]);
  });

  it('never touches the group’s rules or renames anybody already in the book', () => {
    expect(kinds).not.toContain('rule.upsert');
    const people = ops.filter((o) => o.kind === 'player.upsert');
    expect(people.map((o) => (o.payload as { player: { name: string } }).player.name)).toEqual([
      'Shono',
    ]);
  });

  it('gives every row the op id the ordinary queue would, so nothing goes up twice', () => {
    expect(ops[0]!.id).toBe(`session-open:${SESSION}`);
    expect(ops.at(-1)!.id).toBe(`close:${SESSION}`);
    const entries = ops.filter((o) => o.kind === 'entry.append');
    expect(entries.map((o) => o.id)).toEqual(night().entries.map((e) => e.id));
    expect(entries.map((o) => (o.payload as { seq: number }).seq)).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('what it refuses', () => {
  it('a night still being played', () => {
    expect(intoGroup({ ...night(), status: 'open' }, book, mint, AT)).toEqual({
      ok: false,
      reason: 'still-playing',
    });
  });

  it('a count that does not add up', () => {
    const n = night();
    n.counts[0] = { playerId: P_HOST, amount: 2_500 };
    expect(intoGroup(n, book, mint, AT)).toEqual({ ok: false, reason: 'does-not-add-up' });
  });

  it('money for somebody the night does not list', () => {
    const n = night();
    n.entries.push(entry(7, 'rebuy', u(999), 1_000));
    expect(intoGroup(n, book, mint, AT)).toEqual({ ok: false, reason: 'names-a-stranger' });
  });

  it('two players under one name', () => {
    const n = night();
    n.players[3] = { id: P_SHONO, name: 'LEVANI', atTable: true };
    expect(intoGroup(n, book, mint, AT)).toEqual({ ok: false, reason: 'duplicate-name' });
  });

  it('a sample night', () => {
    expect(intoGroup({ ...night(), sessionId: 'sample:x' }, book, mint, AT)).toEqual({
      ok: false,
      reason: 'not-a-server-night',
    });
  });
});
