import { describe, expect, it, vi } from 'vitest';
import type { MoneyRule } from '@poker-club/core';
import { serverCollector, withServerIds, withStandingExemptions } from './ruleIds';

vi.mock('expo-crypto', () => ({ randomUUID: () => 'not-used' }));

/**
 * B159 — Kaklebi's rules, `kitchen` and `kitty` since the sample group, never
 * reached the server: `money_rule.id` is a uuid and the queue skipped them.
 */
const rule = (id: string, collectorPlayerId: string): MoneyRule =>
  ({
    id,
    name: id,
    active: true,
    amountKind: 'percent',
    amount: 10,
    basis: 'gross',
    charge: 'winners_only',
    destination: 'kitty',
    split: 'evenly',
    collectorPlayerId,
    sortOrder: 1,
  }) as MoneyRule;

const ANDRO = '5ee7ffe4-ba98-47ae-9dea-e7975666915c';
const VAHICKA = 'd5a7eb91-1c97-4c66-9d54-1a0604fc1504';
const MINTED = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const KEPT = '11111111-2222-4333-8444-555555555555';

describe('rules the server will take — B159', () => {
  it('gives the sample ids uuids and keeps every other term', () => {
    const { rules, renamed } = withServerIds([rule('kitchen', ''), rule(KEPT, VAHICKA)], () => MINTED);
    expect(rules[0]).toEqual({ ...rule('kitchen', ''), id: MINTED });
    expect(rules[1]).toEqual(rule(KEPT, VAHICKA));
    expect([...renamed]).toEqual([['kitchen', MINTED]]);
  });
  it('renames nothing a second time', () => {
    const { renamed } = withServerIds([rule(KEPT, '')], () => MINTED);
    expect(renamed.size).toBe(0);
  });
  it('sends a collector the server can name, or the host’s seat in its place', () => {
    expect(serverCollector(VAHICKA, ANDRO)).toBe(VAHICKA);
    expect(serverCollector('', ANDRO)).toBe(ANDRO);
    expect(serverCollector('seed-marek', ANDRO)).toBe(ANDRO);
    expect(serverCollector('', null)).toBe(null);
    expect(serverCollector('', 'seed-marek')).toBe(null);
  });
});

describe('the piggy bank\'s standing exemptions — B160', () => {
  const NIKA = '648186fa-e367-45b6-bda0-40ed2b796161';
  const SHONO = '7a57962a-b9ea-4337-ae2a-1aba71fcce9d';
  const bill = { ...rule(KEPT, ''), destination: 'bill' } as MoneyRule;
  const kitty = rule(MINTED, VAHICKA);
  const members = [
    { id: NIKA, paysKitty: false },
    { id: SHONO, paysKitty: false },
    { id: ANDRO, paysKitty: true },
  ];
  it('exempts from the piggy bank everybody the group says does not pay into it', () => {
    const [b, k] = withStandingExemptions([bill, kitty], members);
    expect(b).toEqual(bill);
    expect(k!.exemptPlayerIds).toEqual([NIKA, SHONO]);
  });
  it('keeps anybody already named, once', () => {
    const [k] = withStandingExemptions([{ ...kitty, exemptPlayerIds: [SHONO, VAHICKA] }], members);
    expect(k!.exemptPlayerIds).toEqual([SHONO, VAHICKA, NIKA]);
  });
  it('changes nothing when everybody pays', () => {
    expect(withStandingExemptions([kitty], [{ id: ANDRO, paysKitty: true }])).toEqual([kitty]);
  });
});
