import { HOST_ID } from './hostSeat';

/**
 * THE DEMO NIGHT'S CAST, KEPT OFF A REAL ROSTER — B141.
 *
 * A fresh install opens on the sample night, and the club is seeded from
 * tonight's players the first time, so Dana, Lena, Tomáš, Ivo, Petr and Radka
 * became every phone's roster: on 12 December a member's Players listed six
 * people who are not in the group. Their ids are `seed-*`, never uuids, so they
 * never reach the server, and a pull only adds — nothing ever took them off.
 *
 * The host's own row is `seed-marek` too (B132) and is NOT the cast: it is the
 * person holding the phone, and stays.
 */

/** Whether a roster id is one of the demo night's people. */
export const isDemoCast = (id: string): boolean => id.startsWith('seed-') && id !== HOST_ID;

/**
 * Off the roster on launch: every demo person, unless a real night — one the
 * host recorded or pulled, not the sample — has them at its table. Bound: the
 * host's id.
 */
export const DROP_DEMO_CAST = `
  DELETE FROM club_member
   WHERE id LIKE 'seed-%'
     AND id <> ?
     AND id NOT IN (
       SELECT np.id
         FROM night_player np
         JOIN night n ON n.session_id = np.session_id
        WHERE n.seed_version IS NULL
     )
`;

export const DROP_DEMO_CAST_ARGS = [HOST_ID] as const;
