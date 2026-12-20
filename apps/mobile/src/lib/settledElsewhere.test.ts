import { describe, expect, it } from 'vitest';
import type { Money } from '@poker-club/core';
import { sameAnswer, serverAnswerOf } from './settledElsewhere';

/**
 * B155 — the figures of 15 December, both times it was settled.
 *
 * The first is what Vahicka's phone sent at 10:50 UTC on the 18th, with no
 * rules; the second is what the server has held since 15:34.
 */
const m = (n: number): Money => n as Money;
const gross = {
  totalOffTable: m(0),
  transfers: [
    { fromPlayerId: 'rati', toPlayerId: 'andro', amount: m(11700) },
    { fromPlayerId: 'goga', toPlayerId: 'vahicka', amount: m(5200) },
  ],
};
const withRules = {
  total_off_table: 3400,
  computed_transfers: [
    { fromPlayerId: 'rati', toPlayerId: 'andro', amount: 11560 },
    { fromPlayerId: 'rati', toPlayerId: 'vahicka', amount: 140 },
  ],
  final_transfers: null,
};

describe("the server's answer against the phone's", () => {
  it('reads the settlement row', () => {
    expect(serverAnswerOf(withRules)).toEqual({
      totalOffTable: 3400,
      transfers: withRules.computed_transfers,
    });
  });

  it('says nothing about a row it cannot read', () => {
    expect(serverAnswerOf({ total_off_table: 3400, computed_transfers: null })).toBeUndefined();
    expect(serverAnswerOf({ total_off_table: null, computed_transfers: [] })).toBeUndefined();
    expect(
      serverAnswerOf({ total_off_table: 0, computed_transfers: [{ from: 'a', to: 'b', amount: 1 }] }),
    ).toBeUndefined();
  });

  it('a night frozen with no deductions is not the one the server holds', () => {
    expect(sameAnswer(gross, serverAnswerOf(withRules)!)).toBe(false);
  });

  it('the same transfers in another order are the same answer', () => {
    const there = serverAnswerOf({
      total_off_table: 0,
      computed_transfers: [...gross.transfers].reverse(),
    })!;
    expect(sameAnswer(gross, there)).toBe(true);
  });

  it('one amount out is a different answer', () => {
    const there = serverAnswerOf({
      total_off_table: 0,
      computed_transfers: [gross.transfers[0], { ...gross.transfers[1], amount: 5210 }],
    })!;
    expect(sameAnswer(gross, there)).toBe(false);
  });
});
