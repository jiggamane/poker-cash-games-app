/**
 * The pot-limit board's engine: `packages/core`'s `potLimit()` as it stands,
 * and the one composition the screen needs on top of it — a hand as a list of
 * actions, and the cap for whoever acts next.
 *
 * THIS IS WHAT MOVES INTO `packages/core`, with tests, once the board is
 * approved. Nothing here reads a seat: a hand is the pot before the action and
 * then bets, calls and raises in order, and each player is known only by what
 * they have in this round.
 */
import { potLimit, POT_LIMIT_RULES, type PotLimit } from '../../../packages/core/src/potLimit';

export { POT_LIMIT_RULES };

export interface Act {
  kind: 'sb' | 'bb' | 'bet' | 'call' | 'raise';
  /** The player's total in this round after the action. */
  to: number;
  /** What they had in before it: a blind, or an earlier bet. */
  had: number;
}

export interface Table {
  /** One figure per player with chips in this round. */
  ins: number[];
  facing: number;
  total: number;
  /** The size of the last full bet or raise: the least the next raise may add. */
  lastRaise: number;
  /** The big blind is still the bet: a player level with it may yet raise. */
  option: boolean;
  rows: { kind: Act['kind']; to: number; added: number; had: number; pot: number }[];
}

export function table(middle: number, acts: readonly Act[]): Table {
  const ins: number[] = [];
  let facing = 0, lastRaise = 0, option = false;
  const rows: Table['rows'] = [];
  for (const a of acts) {
    if (a.had > 0) {
      const i = ins.indexOf(a.had);
      if (i < 0) throw new Error(`Nobody has ${a.had} in`);
      ins.splice(i, 1);
    }
    ins.push(a.to);
    if (a.kind === 'bb') { facing = a.to; lastRaise = a.to; option = true; }
    else if (a.to > facing) {
      const by = a.to - facing;
      if (a.kind !== 'raise' || by >= lastRaise) lastRaise = a.kind === 'raise' ? by : a.to;
      facing = a.to;
      if (a.kind !== 'sb') option = false;
    }
    rows.push({ kind: a.kind, to: a.to, added: a.to - a.had, had: a.had, pot: middle + ins.reduce((s, n) => s + n, 0) });
  }
  return { ins, facing, total: ins.reduce((s, n) => s + n, 0), lastRaise, option, rows };
}

export interface Next extends PotLimit {
  table: Table;
  /** The least a raise may be made to; 0 when nobody has bet. Never over the cap. */
  minTo: number;
  /** What the next player may already have in: a blind or an earlier bet. */
  hadChoices: number[];
}

export function next(middle: number, acts: readonly Act[], had = 0): Next {
  const t = table(middle, acts);
  const p = potLimit(
    t.facing === 0
      ? { middle, facing: 0, others: 0, mine: 0 }
      : { middle, facing: t.facing, others: t.total - t.facing - had, mine: had },
  );
  const level = t.ins.filter((n) => n === t.facing).length;
  const hadChoices = [...new Set(t.ins)]
    .filter((n) => n < t.facing || (t.option && level >= 2))
    .sort((a, b) => a - b);
  return { ...p, table: t, minTo: t.facing === 0 ? 0 : Math.min(t.facing + t.lastRaise, p.max.to), hadChoices };
}
