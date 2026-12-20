import type { SettlementResult } from '@poker-club/core';

/**
 * WHAT THE SERVER'S SETTLEMENT SAYS, against what this phone froze — B156.
 *
 * A settled night is supposed to be settled once. On 18 December one was not:
 * 15 December reached the server closed under no rules at all (B155), and five
 * hours later its settlement was replaced with the group's rules applied. A
 * phone that pulled it in between had frozen the first answer, and nothing in
 * the app ever asked again — `importNights` skips a night the phone holds, and
 * a watched night stops refreshing the moment its copy here is settled. The
 * owner's phone showed the scores and no deductions two days after the server
 * had them.
 *
 * So the pull compares ANSWER TO ANSWER: the server's stored total off the
 * table and its transfers against the phone's frozen ones. Not inputs, and not
 * a re-derivation — both sides are figures somebody has already been shown, so
 * a newer engine on this phone cannot make an old night look "changed".
 *
 * Pure. `nightStore.takeChangedSettlements` is what acts on it.
 */
export interface ServerAnswer {
  totalOffTable: number;
  transfers: ReadonlyArray<{ fromPlayerId: string; toPlayerId: string; amount: number }>;
}

/** The settlement row's own figures, or undefined where it does not carry them. */
export function serverAnswerOf(row: {
  total_off_table?: unknown;
  computed_transfers?: unknown;
  final_transfers?: unknown;
}): ServerAnswer | undefined {
  // `final_transfers` is the host's adjusted list where one was ever written;
  // nothing in the app writes it today, and the computed list is the answer.
  const list = Array.isArray(row.final_transfers) ? row.final_transfers : row.computed_transfers;
  if (typeof row.total_off_table !== 'number' || !Array.isArray(list)) return undefined;

  const transfers: Array<{ fromPlayerId: string; toPlayerId: string; amount: number }> = [];
  for (const t of list as Array<Record<string, unknown>>) {
    if (
      t === null ||
      typeof t !== 'object' ||
      typeof t.fromPlayerId !== 'string' ||
      typeof t.toPlayerId !== 'string' ||
      typeof t.amount !== 'number'
    ) {
      // A shape this build does not know. Say nothing rather than guess.
      return undefined;
    }
    transfers.push({ fromPlayerId: t.fromPlayerId, toPlayerId: t.toPlayerId, amount: t.amount });
  }
  return { totalOffTable: row.total_off_table, transfers };
}

const key = (t: { fromPlayerId: string; toPlayerId: string; amount: number }): string =>
  `${t.fromPlayerId}>${t.toPlayerId}:${t.amount}`;

/** Whether a settlement on this phone is the one the server holds. Order is not a difference. */
export function sameAnswer(
  here: Pick<SettlementResult, 'totalOffTable' | 'transfers'>,
  there: ServerAnswer,
): boolean {
  if (here.totalOffTable !== there.totalOffTable) return false;
  if (here.transfers.length !== there.transfers.length) return false;
  const a = here.transfers.map(key).sort();
  const b = there.transfers.map(key).sort();
  return a.every((k, i) => k === b[i]);
}
