/**
 * Pot limit — the most a player may bet or raise, and why.
 *
 * The rule, as every rulebook read on 13 December states it (Robert's Rules of
 * Poker § 14 "Pot-limit"; the TDA rules, "Pot size & pot-limit bets"; the
 * BARGE rulebook § 1.3):
 *
 *   NO BET YET   the most you can bet is what is in the pot.
 *   A BET TO YOU the most you can raise BY is what is in the pot once your
 *                call is in it. So you call first, count the pot with the
 *                call, and raise by that.
 *
 * "The pot" is every chip in play in the hand: what was gathered on earlier
 * rounds, antes and dead blinds, and every bet and call of this round —
 * including what the raiser already has in front of them.
 *
 * Four amounts describe any spot, and the table can see all four:
 *
 *   middle   the pot before this round's bets
 *   facing   the biggest bet of this round by another player, in total — the
 *            bet to match (when several have matched it, any one of them)
 *   others   every other chip bet this round: callers, smaller bets, a blind
 *   mine     what the player already has in this round
 *
 *   call          = facing − mine
 *   pot with call = middle + facing + others + mine + call
 *   raise TO      = facing + pot with call
 *
 * `mine` cancels out of the raise-to total — the cap is `middle + others +
 * 3 × facing` whoever is asking — and only moves how much of it is still to
 * go in. That identity is asserted in the tests rather than used here: the
 * steps are computed the way the rule is said aloud, because the steps are
 * what the screen shows.
 *
 * WHAT IS NOT HERE, on purpose:
 *   - the minimum raise (the size of the last bet or raise): it needs the bet
 *     before the one being faced, a fifth amount, for a figure nobody argues
 *     about at a table;
 *   - stacks: a player with less than the cap is all-in for less, and the cap
 *     is still the cap;
 *   - whether a small blind counts as a full big blind before the flop. Both
 *     are played — strictly (an open to 3½ big blinds, the tournament rule)
 *     and with the small blind counted as complete (an open to 4, common in
 *     cash games). The engine counts the chips it is given; the note
 *     `blinds` tells the screen when the spot looks like one where the
 *     difference matters.
 *
 * Whole units, as everywhere (`money.ts`). The part-pot sizes round DOWN: a
 * "half pot" a chip over half is a different bet, and under the cap is the
 * only direction that is always legal.
 */

import { MoneyError } from './money';

/** Nine digits is what the keypad can type (`typedAmount.ts`). */
export const MAX_POT_LIMIT_AMOUNT = 999_999_999;

export interface PotLimitSpot {
  /** The pot before this round's bets: earlier rounds, antes, dead blinds. */
  middle: number;
  /** The biggest bet of this round, in total. 0 when nobody has bet. */
  facing: number;
  /** Every other chip bet this round by other players. */
  others: number;
  /** What the player asking already has in this round. */
  mine: number;
}

/**
 * Which sentences of the rule this spot leans on, in the order they apply.
 *
 *   bet       nobody has bet: the cap is the pot
 *   raise     a bet is faced: call, then raise by the pot with the call in it
 *   others    other bets and calls of this round are in the pot
 *   mine      the player's own chips count in the pot, and shorten the call
 *   option    the bet is already matched (a blind's option): nothing to call
 *   blinds    looks like the first raise before the flop — the small blind
 *             question applies
 */
export type PotLimitNote = 'bet' | 'raise' | 'others' | 'mine' | 'option' | 'blinds';

export interface PotLimitSize {
  /** Chips added on top of the call (or the whole bet when nothing is faced). */
  by: number;
  /** The total bet this round after it — what is announced: "raise to". */
  to: number;
  /** Chips the player moves now: `to − mine`. */
  more: number;
}

export interface PotLimit {
  /** Why there is no answer, or `null`. */
  problem: string | null;
  kind: 'bet' | 'raise';
  /** `facing − mine`. */
  call: number;
  /** Every chip in play before the player acts. */
  potNow: number;
  /** `potNow + call` — the figure the raise is capped at. */
  potWithCall: number;
  /** The cap. */
  max: PotLimitSize;
  /** Half, two-thirds and three-quarters of it, rounded down. */
  half: PotLimitSize;
  twoThirds: PotLimitSize;
  threeQuarters: PotLimitSize;
  notes: PotLimitNote[];
}

const amount = (name: string, v: number): number => {
  if (!Number.isSafeInteger(v) || v < 0) throw new MoneyError(`${name} must be a whole amount, 0 or more; got ${v}`);
  if (v > MAX_POT_LIMIT_AMOUNT) throw new MoneyError(`${name} is more than ${MAX_POT_LIMIT_AMOUNT}; got ${v}`);
  return v;
};

const NOTHING: PotLimitSize = { by: 0, to: 0, more: 0 };

const refused = (problem: string): PotLimit => ({
  problem,
  kind: 'bet',
  call: 0,
  potNow: 0,
  potWithCall: 0,
  max: NOTHING,
  half: NOTHING,
  twoThirds: NOTHING,
  threeQuarters: NOTHING,
  notes: [],
});

export function potLimit(spot: PotLimitSpot): PotLimit {
  const middle = amount('The pot', spot.middle);
  const facing = amount('The bet', spot.facing);
  const others = amount('Other bets', spot.others);
  const mine = amount('Your chips', spot.mine);

  if (middle + facing + others + mine === 0) return refused('Nothing is in the pot yet.');
  if (facing === 0 && others + mine > 0) {
    return refused('Chips are in this round, so there is a bet. Type the biggest one as the bet to you.');
  }
  if (mine > facing) return refused('You have more in than the bet to you. The biggest bet this round is the bet to you.');

  const kind = facing === 0 ? 'bet' : 'raise';
  const call = facing - mine;
  const potNow = middle + facing + others + mine;
  const potWithCall = potNow + call;

  const size = (num: number, den: number): PotLimitSize => {
    const by = Math.floor((potWithCall * num) / den);
    const to = facing + by;
    return { by, to, more: to - mine };
  };

  const notes: PotLimitNote[] = [kind];
  if (others > 0) notes.push('others');
  if (mine > 0 && call > 0) notes.push('mine');
  if (kind === 'raise' && call === 0) notes.push('option');
  /* Nothing gathered, one bet out and a smaller one beside it: the blinds,
     unraised. Antes in the middle would hide it, and the note is only a note. */
  if (kind === 'raise' && middle === 0 && others > 0 && others < facing) notes.push('blinds');

  return {
    problem: null,
    kind,
    call,
    potNow,
    potWithCall,
    max: size(1, 1),
    half: size(1, 2),
    twoThirds: size(2, 3),
    threeQuarters: size(3, 4),
    notes,
  };
}

/**
 * The rule, one sentence a note. Written to be read at a table by somebody
 * who has just been told their raise is too big.
 *
 * ⚠ COPY NOT DRAWN by any handoff — every sentence is UNSURE (`docs/screens.md`).
 */
export const POT_LIMIT_RULES: Record<PotLimitNote, string> = {
  bet: 'Nobody has bet this round, so the most you can bet is what is in the pot.',
  raise: 'A raise is the call first, then at most the pot as it stands with your call in it.',
  others: 'Every bet and call made this round is part of the pot.',
  mine: 'What you already have in this round counts in the pot, and you call only the difference.',
  option: 'You have already matched the bet, so there is nothing to call before you raise.',
  blinds:
    'Before the flop the big blind is the bet to you and the small blind is counted as it lies. Many cash games count it as a full big blind instead: if yours does, type it as one.',
};
