import { randomUUID } from 'expo-crypto';
import { nightsFrom } from './bookBackup';
import { intoGroup, opsFor, type GroupBook } from './intoGroup';
import { importNights, type ImportedNight } from './nightStore';
import { sameName } from './rosterMerge';
import { supabase } from './supabase';
import { drain, outbox } from './sync';

/**
 * Restore from a backup, INTO THE GROUPS THIS ACCOUNT HOSTS — B143.
 *
 * Settings' Restore used to put a backup's nights on this phone and nowhere
 * else, under whatever ids the phone that wrote it had used. That is right for
 * your own backup on your own new phone, and useless for the case that needed
 * it: a member's night (B134), which the server will only take from the host
 * and which names people by the member's ids.
 *
 * So, before the plain restore runs: every night in the paste whose group this
 * account HOSTS on the server, and which neither the server nor this phone has,
 * is re-keyed onto the book's people (`intoGroup`), put on this phone, and
 * queued — the host's queue, as the host, through the ordinary row builders.
 * Everything else falls through to `restoreBackup` exactly as before.
 *
 * Refuses rather than guesses: a night still being played, one whose count does
 * not add up, one naming somebody it does not list. Those are counted and said.
 */

export interface MovedIntoGroups {
  /** Nights put into a group and queued. */
  moved: number;
  /** Nights for a hosted group that could not go in, and why. */
  refused: Array<{ groupName: string; reason: string }>;
}

/** The books this account hosts, with their people and the host's own seat. */
async function hostedBooks(me: string): Promise<GroupBook[]> {
  const { data, error } = await supabase
    .from('book')
    .select('id, group_name, player(id, display_name, claimed_by_user_id)')
    .eq('host_user_id', me);
  if (error) throw new Error(error.message);
  return (data ?? []).map((b) => {
    const players = (b.player ?? []) as Array<{
      id: string;
      display_name: string;
      claimed_by_user_id: string | null;
    }>;
    return {
      bookId: b.id as string,
      groupName: b.group_name as string,
      players: players.map((p) => ({ id: p.id, name: p.display_name })),
      hostPlayerId: players.find((p) => p.claimed_by_user_id === me)?.id ?? null,
    };
  });
}

/**
 * Whether the server already holds this night anywhere this account can see.
 *
 * ⚠ ONLY WHERE IT CAN SEE. A session with this id in a book this account cannot
 * read would answer no, the open would be ignored as a duplicate, and the first
 * entry would be refused at the head of the queue (the B133 shape). Nothing
 * makes such a book today — B140 stops a member's phone creating one, and on
 * 13 December the live project held Kaklebi alone — so this is noted, not
 * guarded.
 */
async function onServer(sessionId: string): Promise<boolean> {
  const { data, error } = await supabase.from('session').select('id').eq('id', sessionId).limit(1);
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

/**
 * Move what can be moved. Returns null when the text is not a backup; with no
 * session, or offline, it moves nothing and says so by throwing — the caller
 * still runs the plain restore.
 */
export async function moveIntoHostedGroups(text: string): Promise<MovedIntoGroups | null> {
  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return null;
  }
  const nights = nightsFrom(payload);
  if (nights === null) return null;

  const { data: auth } = await supabase.auth.getSession();
  const me = auth.session?.user.id;
  const result: MovedIntoGroups = { moved: 0, refused: [] };
  if (me === undefined) return result;

  const books = await hostedBooks(me);
  for (const night of nights as ImportedNight[]) {
    const book = books.find((b) => sameName(b.groupName, night.groupName));
    if (book === undefined) continue;
    if (await onServer(night.sessionId)) continue;

    const plan = intoGroup(night, book, randomUUID, new Date().toISOString());
    if (!plan.ok) {
      result.refused.push({ groupName: book.groupName, reason: plan.reason });
      continue;
    }
    // Only queue what this phone did not already hold: a night it holds is
    // already in its own queue, under its own ids.
    if ((await importNights([plan.night])) === 0) continue;
    for (const item of opsFor(plan.night, plan.added, plan.closed)) await outbox.add(item);
    result.moved += 1;
  }

  if (result.moved > 0) void drain().catch(() => undefined);
  return result;
}
