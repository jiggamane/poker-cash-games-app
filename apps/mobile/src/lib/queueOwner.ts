import { database } from './db';

/**
 * WHOSE QUEUE THIS IS — owner, 30 November ("ask first").
 *
 * The queue is one table on the phone and it does not record who filled it. So
 * a host who signed out with nights unsent, and a second person who then signed
 * in on the same phone, sent the first person's nights up under the second
 * account: `ensureBook` matched by group name, found nothing, and made a book
 * for them. Nothing on screen said so.
 *
 * Now the phone remembers the account that owns what is waiting. A different
 * account is held — nothing is sent — until the person signed in says which:
 * add those nights to their own account (`adoptQueue`), or keep them on this
 * phone, which is simply not answering: they go up the day the owner signs in
 * again. An empty queue belongs to whoever signs in next, so on a phone used by
 * one person the question never comes up.
 *
 * Kept in the phone's database rather than AsyncStorage so it lives and dies
 * with the queue it describes, and so the durability tests carry it.
 */
export interface QueueOwner {
  id: string;
  email: string | null;
}

export type OwnerVerdict =
  /** Send, and (re)record `store` as the owner. */
  | { verdict: 'send'; store: QueueOwner }
  /** Another account's nights are waiting: send nothing. */
  | { verdict: 'hold'; owner: QueueOwner };

/** The rule, pure. */
export function decideOwner(stored: QueueOwner | null, me: QueueOwner, waiting: number): OwnerVerdict {
  if (stored === null || stored.id === me.id || waiting === 0) return { verdict: 'send', store: me };
  return { verdict: 'hold', owner: stored };
}

const db = () =>
  database('queue-owner', async (d) => {
    await d.execAsync('CREATE TABLE IF NOT EXISTS queue_owner (id TEXT NOT NULL, email TEXT)');
  });

export async function readOwner(): Promise<QueueOwner | null> {
  const row = await (await db()).getFirstAsync<{ id: string; email: string | null }>(
    'SELECT id, email FROM queue_owner LIMIT 1',
  );
  return row === null || row === undefined ? null : { id: row.id, email: row.email };
}

export async function setOwner(owner: QueueOwner): Promise<void> {
  const d = await db();
  await d.withTransactionAsync(async () => {
    await d.runAsync('DELETE FROM queue_owner');
    await d.runAsync('INSERT INTO queue_owner (id, email) VALUES (?, ?)', owner.id, owner.email);
  });
}

/** "Add them to my account": the waiting nights become the signed-in person's. */
export const adoptQueue = (me: QueueOwner): Promise<void> => setOwner(me);
