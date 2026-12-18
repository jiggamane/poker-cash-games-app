import { describe, expect, it } from 'vitest';
import { money, type MoneyRule } from '@poker-club/core';
import { SEED } from '../data/sampleNight';
import { rulesShown } from './rulesShown';

const zeroFee: MoneyRule = {
  id: 'host-fee', name: 'Host fee', active: true,
  amountKind: 'percent', amount: money(0), basis: 'gross',
  charge: 'winners_only', destination: 'host_fee', split: 'evenly',
  collectorPlayerId: 'seed-host', sortOrder: 3,
};

describe('rulesShown — B149', () => {
  const applied = [
    { ruleId: 'kitty', name: 'Group piggy bank', destination: 'kitty' as const, total: money(126), charges: [], credits: [] },
  ];

  it('keeps a switched-on rule that took nothing, after the applied ones', () => {
    const shown = rulesShown([...SEED.rules, zeroFee], applied);
    expect(shown.map((d) => d.ruleId)).toEqual(['kitty', 'kitchen', 'host-fee']);
    expect(shown.find((d) => d.ruleId === 'host-fee')).toMatchObject({ total: 0, charges: [] });
  });

  it('does not draw a rule that is switched off', () => {
    const shown = rulesShown([...SEED.rules, { ...zeroFee, active: false }], applied);
    expect(shown.some((d) => d.ruleId === 'host-fee')).toBe(false);
  });

  it('adds nothing when the engine applied every rule', () => {
    expect(rulesShown([SEED.rules[0]!], applied)).toEqual(applied);
  });
});
