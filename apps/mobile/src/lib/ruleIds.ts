import type { MoneyRule } from '@poker-club/core';
import { leavesThePhone } from './queueable';

/**
 * A GROUP'S RULES GIVEN IDS THE SERVER WILL TAKE — B159.
 *
 * The sample group every phone started from carried its two rules as
 * `kitchen` and `kitty`, and a host who kept them — renaming, re-pricing,
 * switching people out of the piggy bank — kept those ids. `money_rule.id` is
 * a uuid, so `queueRule` skipped them without a word: on 21 December Kaklebi's
 * rules were on the owner's phone and nowhere on the server, and a member who
 * opened a game there (B154) would have opened it with none.
 *
 * Pure: the ids that change, and the rules with them. A rule keeps everything
 * else, `collectorPlayerId` included — what the server needs in its place is
 * `sync.ts`'s business (`serverCollector`).
 */
export function withServerIds(
  rules: readonly MoneyRule[],
  mint: () => string,
): { rules: MoneyRule[]; renamed: Map<string, string> } {
  const renamed = new Map<string, string>();
  const next = rules.map((r) => {
    if (leavesThePhone(r.id)) return r;
    const id = renamed.get(r.id) ?? mint();
    renamed.set(r.id, id);
    return { ...r, id };
  });
  return { rules: next, renamed };
}

/**
 * Who the server records as holding a rule's money — B159.
 *
 * `money_rule.collector_player_id` is a uuid and NOT NULL, and a rule made in
 * the app is left with nobody (`''`, B151) or the sample's `seed-marek`. On
 * the server such a rule is held by the host's own seat: what *Leave it unset
 * and it is held by the group* already means at the table, and what lets a
 * member's phone settle it at all (B151 refuses a collector who is not there).
 * The phone's own copy is not changed.
 */
export const serverCollector = (collector: string, hostSeat: string | null): string | null =>
  leavesThePhone(collector) ? collector : hostSeat !== null && leavesThePhone(hostSeat) ? hostSeat : null;

/**
 * THE PIGGY BANK'S STANDING EXEMPTIONS, CARRIED ONTO A NIGHT — B160.
 *
 * GR5's *Pays into the piggy bank* is a fact about a person (`pays_kitty`,
 * synced both ways since 0014), and nothing ever read it: the engine exempts
 * only `exemptPlayerIds` on the night's own rule, which O1 starts empty. So
 * switching Nika off changed nobody's figure. A night now opens with every
 * piggy-bank rule exempting the people the group says do not pay into it, on
 * top of anybody already named; tonight's piggy-bank screen can still change
 * it for tonight.
 */
export function withStandingExemptions(
  rules: readonly MoneyRule[],
  members: ReadonlyArray<{ id: string; paysKitty: boolean }>,
): MoneyRule[] {
  const out = members.filter((m) => !m.paysKitty).map((m) => m.id);
  if (out.length === 0) return [...rules];
  return rules.map((r) => {
    if (r.destination !== 'kitty') return r;
    const named = r.exemptPlayerIds ?? [];
    const all = [...named, ...out.filter((id) => !named.includes(id))];
    return { ...r, exemptPlayerIds: all };
  });
}
