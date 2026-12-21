import { useEffect, useSyncExternalStore } from 'react';
import { clockLabel } from './elapsed';
import { outbox } from './sync';

/**
 * WHAT THIS PHONE HAS RECORDED FOR A NIGHT THAT THE SERVER DOES NOT HAVE, AND
 * FOR HOW LONG — B163.
 *
 * On 15 December a phone took a passed game and sent nothing for the rest of
 * the night. The only sign on it was N11's `N waiting` in the dock: entries
 * only, no age, and hidden while the drawer is open. A queue that is two
 * seconds behind and a queue that has not moved since half past six looked the
 * same to the one person who could have done something about it.
 *
 * So this answers one question — HAS THE QUEUE STOPPED — and it is deliberately
 * not N11. N11 is the ordinary state of a phone at a table: a rebuy is written,
 * it goes up a moment later, and saying so loudly every time would teach the
 * host to ignore it. This speaks only once something has waited longer than
 * `STALE`, and it counts everything the night is owed: seats, counts, the
 * session row itself, the close, and what could never be sent at all (B162).
 *
 * `unsentRow` is pure and is where the decision lives; the hook only asks.
 */

/** How long a change may wait before the phone says so. Two drains of the retry pump. */
export const STALE = 2 * 60 * 1000;

export interface Unsent {
  /** Queued for this night, of every kind. */
  waiting: number;
  /** Never queued because the server could never take it — B162. */
  dropped: number;
  /** When the oldest of them was made. Null where no stamp exists. */
  oldestAt: string | null;
  /** Something queued by a build from before the stamp is among them. */
  undated: boolean;
}

export interface UnsentRow {
  count: number;
  /** `changes not sent since 20:41`, or without the time where none is known. */
  line: string;
  /** The whole sentence, for a screen reader. */
  label: string;
}

/**
 * The row above the dock, or null when there is nothing to say.
 *
 * ⚠ THE WORDS ARE A DRAFT. No board draws this state; `docs/screens.md` lists
 * both strings for the owner. They follow N12's row, which is drawn: a count in
 * the pill, a lower-case line after it, one word at the right.
 */
export function unsentRow(u: Unsent, canSend: boolean, now: number = Date.now()): UnsentRow | null {
  const count = u.waiting + u.dropped;
  // A phone with no account sends nothing by design. That is "Saved on this
  // phone", which Settings already says, and not a queue that has stopped.
  if (!canSend || count === 0) return null;

  const since = u.oldestAt === null ? null : Date.parse(u.oldestAt);
  const known = since !== null && Number.isFinite(since);
  // An operation with no stamp was queued by an older build: not recent.
  const stale = u.undated || (known && now - since >= STALE);
  if (!stale) return null;

  const noun = count === 1 ? 'change' : 'changes';
  const line =
    known && !u.undated ? `${noun} not sent since ${clockLabel(new Date(since))}` : `${noun} not sent`;
  return { count, line, label: `${count} ${line}. Details.` };
}

const NONE: Unsent = { waiting: 0, dropped: 0, oldestAt: null, undated: false };

let state: Unsent = NONE;
const listeners = new Set<() => void>();
const same = (a: Unsent, b: Unsent): boolean =>
  a.waiting === b.waiting && a.dropped === b.dropped && a.oldestAt === b.oldestAt && a.undated === b.undated;

export async function refreshUnsent(sessionId?: string): Promise<void> {
  const next = sessionId === undefined ? NONE : await outbox.unsentFor(sessionId).catch(() => NONE);
  if (same(state, next)) return;
  state = next;
  for (const l of listeners) l();
}

const subscribe = (fn: () => void): (() => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const snapshot = (): Unsent => state;

/** As `usePending` asks: slower than a person notices, cheaper than the SELECT. */
const EVERY = 4_000;

/**
 * One night's unsent work, kept current while Tonight is on screen. It polls,
 * for `usePending`'s reason — and because the answer changes with the clock
 * alone: a queue that does not move becomes stale without anything happening.
 */
export function useUnsent(sessionId?: string): Unsent {
  useEffect(() => {
    let live = true;
    const ask = (): void => {
      if (live) void refreshUnsent(sessionId);
    };
    ask();
    const timer = setInterval(ask, EVERY);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [sessionId]);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
