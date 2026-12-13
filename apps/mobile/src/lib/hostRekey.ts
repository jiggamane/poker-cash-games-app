import { HOST_ID } from './hostSeat';

/**
 * THE HOST'S OWN SEAT, GIVEN A REAL ID — B132.
 *
 * Every phone lays its holder down as `seed-marek`, the sample night's host, and
 * that id never moved (`hostSeat.ts`). It is not a uuid, so nothing about the
 * person holding the phone ever reached the server: their roster row, their
 * seat, their buy-ins were all skipped by the queue, and `bind_my_seat` was
 * refused (22P02). On 12 December the owner recorded nothing of himself on the
 * server, and a member's phone called ITS holder "Andro", the seed's name.
 *
 * So, once signed in, the phone asks which seats this account has claimed
 * (`my_seats()`, 0032) and gives `seed-marek` a real id:
 *
 *   * a claimed seat in the club's own book → THAT id. On the owner's phone it
 *     is 5ee7ffe4, the row written for him by hand on 13 December — never a
 *     second one. If the roster already holds that seat (a member's phone pulled
 *     it under its own name), the seed row is merged into it, not renamed;
 *   * no seat there, and this account hosts the book, or the club has never met
 *     the server and the account holds no seat anywhere → a fresh uuid, which
 *     the queue sends and `bind_my_seat` binds;
 *   * anything else (a club not yet matched to a book) → nothing yet; the next
 *     pull stamps the book and the next look decides.
 *
 * BETWEEN GAMES ONLY. A game still being played with `seed-marek` in it has
 * entries the queue skipped; re-keying under it would leave them on no
 * server under either id. It waits for that game to end.
 */

export interface RekeyClub {
  id: string;
  name: string;
  bookId: string | null;
  /** Every roster id in the club. */
  memberIds: readonly string[];
}

export type RekeyPlan =
  | { kind: 'adopt'; target: string; merge: boolean }
  | { kind: 'mint' }
  | { kind: 'wait' };

/** Pure: what to do with one club's `seed-marek`. */
export function planRekey(
  club: RekeyClub,
  seats: ReadonlyArray<{ book_id: string; player_id: string }>,
  hosted: ReadonlySet<string>,
): RekeyPlan {
  if (!club.memberIds.includes(HOST_ID)) return { kind: 'wait' };
  if (club.bookId !== null) {
    const seat = seats.find((s) => s.book_id === club.bookId);
    if (seat !== undefined) {
      return { kind: 'adopt', target: seat.player_id, merge: club.memberIds.includes(seat.player_id) };
    }
    return hosted.has(club.bookId) ? { kind: 'mint' } : { kind: 'wait' };
  }
  return seats.length === 0 ? { kind: 'mint' } : { kind: 'wait' };
}

/** A game still being played that has the seed seat in it. Bound: HOST_ID, HOST_ID, HOST_ID. */
export const SEED_SEAT_IN_PLAY = `
  SELECT 1
    FROM night n
   WHERE n.status != 'settled'
     AND n.seed_version IS NULL
     AND (EXISTS (SELECT 1 FROM night_player p WHERE p.session_id = n.session_id AND p.id = ?)
          OR EXISTS (SELECT 1 FROM night_entry e
                      WHERE e.session_id = n.session_id AND (e.player_id = ? OR e.payer_id = ?)))
   LIMIT 1
`;

/**
 * The rewrite, as statements and their bindings — run in one transaction.
 * Settled nights keep their rows (what the book said is what it goes on
 * saying); only which seat a night calls "you" follows the person.
 */
export function rekeyStatements(
  clubId: string,
  groupName: string,
  target: string,
  merge: boolean,
): Array<{ sql: string; args: string[] }> {
  const quoted = (id: string): string => `"${id}"`;
  return [
    merge
      ? { sql: `DELETE FROM club_member WHERE club_id = ? AND id = ?`, args: [clubId, HOST_ID] }
      : { sql: `UPDATE club_member SET id = ? WHERE club_id = ? AND id = ?`, args: [target, clubId, HOST_ID] },
    {
      sql: `UPDATE club SET rules_json = REPLACE(rules_json, ?, ?) WHERE id = ?`,
      args: [quoted(HOST_ID), quoted(target), clubId],
    },
    {
      sql: `UPDATE night SET me_id = ? WHERE me_id = ? AND seed_version IS NULL AND group_name = ?`,
      args: [target, HOST_ID, groupName],
    },
  ];
}
