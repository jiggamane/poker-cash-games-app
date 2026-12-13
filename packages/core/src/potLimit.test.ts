import { describe, expect, it } from 'vitest';
import { POT_LIMIT_RULES, potLimit, type PotLimitSpot } from './potLimit';

const spot = (middle: number, facing = 0, others = 0, mine = 0): PotLimitSpot => ({ middle, facing, others, mine });

describe('pot limit — the cap', () => {
  it('no bet yet: the most is the pot', () => {
    const p = potLimit(spot(100));
    expect(p.problem).toBeNull();
    expect(p.kind).toBe('bet');
    expect(p.max).toEqual({ by: 100, to: 100, more: 100 });
    expect(p.notes).toEqual(['bet']);
  });

  it('a bet to you: three times the bet plus the pot before it', () => {
    // Pot 100, a bet of 50: call 50, the pot is then 200, raise by 200, to 250.
    const p = potLimit(spot(100, 50));
    expect(p.kind).toBe('raise');
    expect(p.call).toBe(50);
    expect(p.potNow).toBe(150);
    expect(p.potWithCall).toBe(200);
    expect(p.max).toEqual({ by: 200, to: 250, more: 250 });
    expect(p.notes).toEqual(['raise']);
  });

  it('the rulebook example: blinds 100/200, the first raise is to 700', () => {
    // BARGE § 1.3 and the TDA: 3½ big blinds with the small blind as it lies.
    const p = potLimit(spot(0, 200, 100));
    expect(p.max.to).toBe(700);
    expect(p.notes).toEqual(['raise', 'others', 'blinds']);
  });

  it('the small blind counted as a full big blind: four big blinds', () => {
    // Robert's Rules: blinds 5 and 10 with the small blind counted as 10, an open to 40.
    expect(potLimit(spot(0, 10, 10)).max.to).toBe(40);
  });

  it('a caller in between is in the pot', () => {
    // Pot 60, bet 40, one call of 40: call 40, pot 180, raise to 220.
    const p = potLimit(spot(60, 40, 40));
    expect(p.potWithCall).toBe(180);
    expect(p.max.to).toBe(220);
    expect(p.notes).toEqual(['raise', 'others']);
  });

  it('your own chips count in the pot and shorten the call', () => {
    // You bet 20 into 30, a raise to 80 comes back: call 60, pot 30+80+20+60 = 190, to 270.
    const p = potLimit(spot(30, 80, 0, 20));
    expect(p.call).toBe(60);
    expect(p.potWithCall).toBe(190);
    expect(p.max).toEqual({ by: 190, to: 270, more: 250 });
    expect(p.notes).toEqual(['raise', 'mine']);
  });

  it('the big blind’s option: nothing to call, raise by the pot', () => {
    // Blinds 1/2, two limpers, the small blind completes: three bets of 2 beside the
    // big blind's own. One of them is the bet to match, the other two are `others`.
    const p = potLimit(spot(0, 2, 4, 2));
    expect(p.call).toBe(0);
    expect(p.max).toEqual({ by: 8, to: 10, more: 8 });
    expect(p.notes).toEqual(['raise', 'others', 'option']);
  });

  it('whoever asks, the raise-to total is middle + others + three bets', () => {
    for (const [m, f, o] of [[0, 2, 1], [100, 50, 0], [37, 12, 29], [0, 999, 0]] as const) {
      for (const mine of [0, 1, f]) {
        const p = potLimit(spot(m, f, o, mine));
        expect(p.max.to + mine).toBe(m + o + mine + 3 * f);
        expect(p.max.more).toBe(p.max.to - mine);
        expect(p.max.by).toBe(p.potWithCall);
      }
    }
  });
});

describe('pot limit — part-pot sizes', () => {
  it('are shares of the pot with the call in it, on top of the call', () => {
    const p = potLimit(spot(100, 50));
    expect(p.half).toEqual({ by: 100, to: 150, more: 150 });
    expect(p.threeQuarters).toEqual({ by: 150, to: 200, more: 200 });
  });

  it('round down, never over', () => {
    const p = potLimit(spot(100));
    expect(p.twoThirds.by).toBe(66);
    expect(potLimit(spot(5)).half.by).toBe(2);
  });
});

describe('pot limit — refusals', () => {
  it('nothing typed', () => {
    expect(potLimit(spot(0)).problem).toBe('Nothing is in the pot yet.');
  });
  it('chips in the round but no bet', () => {
    expect(potLimit(spot(10, 0, 5)).problem).toMatch(/there is a bet/);
    expect(potLimit(spot(10, 0, 0, 5)).problem).toMatch(/there is a bet/);
  });
  it('more in than the bet', () => {
    expect(potLimit(spot(10, 5, 0, 6)).problem).toMatch(/more in than the bet/);
  });
  it('refuses what is not a whole amount', () => {
    expect(() => potLimit(spot(1.5))).toThrow();
    expect(() => potLimit(spot(-1))).toThrow();
    expect(() => potLimit(spot(1_000_000_000))).toThrow();
  });
  it('the largest table still adds up', () => {
    const big = 999_999_999;
    expect(potLimit(spot(big, big, big, 0)).max.to).toBe(5 * big);
  });
});

describe('pot limit — the rule text', () => {
  it('has a sentence for every note', () => {
    for (const k of ['bet', 'raise', 'others', 'mine', 'option', 'blinds'] as const) {
      expect(POT_LIMIT_RULES[k].length).toBeGreaterThan(20);
    }
  });
});
