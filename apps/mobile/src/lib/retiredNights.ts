/**
 * Nights the owner deleted from the server, forgotten on the phone too — B136.
 *
 * On 13 December the owner had three open nights from August removed from the
 * server: two tests and one game that was never counted. They stayed on his
 * phone as three "Tonight" cards, because a pull only ever ADDS a night
 * (`importNights` skips what the phone already holds) and the app has no way to
 * remove one.
 *
 * WHY A LIST AND NOT A RULE. "Gone from the server, so forget it" reads like the
 * general fix and is not safe: the phone keeps no mark of which nights reached
 * the server, and a night restored from a backup is never queued — it is on no
 * server either, and that rule would delete it. So these are the ids, by name,
 * and nothing else is ever touched. Add to the list rather than replacing it.
 *
 * Every table that holds a night is cleared, THE QUEUE INCLUDED: an operation
 * left in the outbox for a session the server no longer has is refused, and one
 * refusal at the head of the line halts every real night behind it (B56).
 *
 * Runs in each store's schema step, so it happens once per launch before
 * anything reads a night, and the second launch matches nothing.
 */
export const RETIRED_NIGHT_IDS = [
  '5aa32983-1bf4-4c37-b6c8-ffdae24e6884', // 29 Aug 10:24 — a two-minute test
  '71886a3a-81df-4a31-9fa6-f6e017a86ef8', // 29 Aug 12:24 — never counted
  'e30b2991-b7ff-49db-b3cb-20c782f3de2b', // 31 Aug — three seated, nothing recorded
] as const;

/** Which store owns which tables. Each store clears its own. */
export const RETIRED_NIGHT_TABLES = {
  night: [
    'night_count',
    'night_entry',
    'night_payment',
    'night_player',
    'night_settlement',
    'night',
  ],
  hold: ['night_hold', 'pass_notice'],
  outbox: ['outbox_op', 'seq_high_water', 'outbox_dropped'],
} as const;

const placeholders = RETIRED_NIGHT_IDS.map(() => '?').join(', ');

/** One DELETE per table. Bound: the ids, `...RETIRED_NIGHT_IDS`. */
export const forgetRetired = (table: string): string =>
  `DELETE FROM ${table} WHERE session_id IN (${placeholders})`;

interface Runner {
  runAsync(sql: string, ...params: string[]): Promise<unknown>;
}

/** Clear one store's tables of the retired nights. */
export async function forgetRetiredNights(
  db: Runner,
  store: keyof typeof RETIRED_NIGHT_TABLES,
): Promise<void> {
  for (const table of RETIRED_NIGHT_TABLES[store]) {
    await db.runAsync(forgetRetired(table), ...RETIRED_NIGHT_IDS);
  }
}
