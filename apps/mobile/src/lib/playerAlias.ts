import AsyncStorage from '@react-native-async-storage/async-storage';
import { sameName, type RosterPerson } from './rosterMerge';

/**
 * THE SAME PERSON UNDER TWO IDS — B133.
 *
 * A fresh install re-typed the roster: new ids, the same names, the same group.
 * The book already had "Gega", and `player_unique_name_per_book` refused the
 * phone's "Gega" — and the queue, which halts at its first failure, sent
 * nothing more for six weeks. A pull could not heal it either: the roster
 * skips a book row whose name it already has, so the phone kept its own id.
 *
 * The server's rule is that one name is one person in a book, so the phone
 * agrees with it — at the boundary, not in its own rows. It keeps a map of its
 * id → the book's id, and:
 *
 *   * every send swaps the phone's ids for the book's (`toServerIds`);
 *   * every night read back swaps them home again (`toLocalIds`), so a pulled
 *     night lands under the ids the roster and the phone's own nights use.
 *
 * Nothing local is rewritten. Re-keying a person through every night, entry,
 * count, rule and queued payload on the phone is the rewrite that cannot be
 * half-done, and this does not need it.
 *
 * Ids are uuids, so a string equal to one is that id and nothing else.
 */

const KEY = 'poker-club.player-alias';

let cache: Map<string, string> | null = null;

async function load(): Promise<Map<string, string>> {
  if (cache !== null) return cache;
  const raw = await AsyncStorage.getItem(KEY).catch(() => null);
  let parsed: Record<string, string> = {};
  try {
    parsed = raw === null ? {} : (JSON.parse(raw) as Record<string, string>);
  } catch {
    parsed = {};
  }
  cache = new Map(Object.entries(parsed));
  return cache;
}

/** Remember that `local` is `server` on the book. The first answer stands. */
export async function recordAliases(pairs: ReadonlyArray<{ local: string; server: string }>): Promise<void> {
  if (pairs.length === 0) return;
  const map = await load();
  let changed = false;
  for (const { local, server } of pairs) {
    if (local === server || map.has(local)) continue;
    map.set(local, server);
    changed = true;
  }
  if (changed) await AsyncStorage.setItem(KEY, JSON.stringify(Object.fromEntries(map)));
}

/** For tests: forget the in-memory copy so the next read goes to storage. */
export function resetAliasCache(): void {
  cache = null;
}

/** The phone's id as the book knows it. */
export async function serverIdOf(id: string): Promise<string> {
  return (await load()).get(id) ?? id;
}

export async function toServerIds<T>(value: T): Promise<T> {
  const map = await load();
  return map.size === 0 ? value : swapIds(value, map);
}

export async function toLocalIds<T>(value: T): Promise<T> {
  const map = await load();
  if (map.size === 0) return value;
  const back = new Map<string, string>();
  for (const [local, server] of map) if (!back.has(server)) back.set(server, local);
  return swapIds(value, back);
}

/**
 * Every string equal to a key, and every object key equal to one, swapped.
 * Walks arrays and plain objects only: a Date or anything with a prototype of
 * its own is passed through as it is.
 */
export function swapIds<T>(value: T, map: ReadonlyMap<string, string>): T {
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return map.get(v) ?? v;
    if (Array.isArray(v)) return v.map(walk);
    if (v !== null && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) {
      const out: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(v)) out[map.get(k) ?? k] = walk(x);
      return out;
    }
    return v;
  };
  return walk(value) as T;
}

/**
 * The phone's people the book holds under another id: same name, different
 * id. What a pull records before it reads anything else.
 */
export function aliasesFor(
  known: readonly RosterPerson[],
  book: readonly RosterPerson[],
): Array<{ local: string; server: string }> {
  const bookIds = new Set(book.map((p) => p.id));
  const pairs: Array<{ local: string; server: string }> = [];
  for (const mine of known) {
    if (bookIds.has(mine.id)) continue;
    const theirs = book.find((p) => sameName(p.name, mine.name));
    if (theirs !== undefined && theirs.id !== mine.id) pairs.push({ local: mine.id, server: theirs.id });
  }
  return pairs;
}
