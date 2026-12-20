import { localStatusOf, localTermsOf, readOpenCount, takeServerCopy } from './nightStore';
import { pullBooks, pullNight } from './pull';
import { rekeyHostSeat } from './clubStore';
import type { ImportedNight } from './nightStore';

/**
 * THE SERVER'S COPY, BROUGHT TO THE PHONE WITHOUT ANYBODY ASKING — B140.
 *
 * Two things, both run by the backup pump when the app is opened signed in.
 *
 * **Named nights the server settled for a phone.** On 13 December the night of
 * the 12th was closed on the server from Vahicka's backup (B134's workaround),
 * because his phone could not send it. His phone still holds it as "counting",
 * and a pull never replaces a night the phone already has. So these ids, and
 * only these, are swapped for the server's copy — and only when the phone's
 * copy is unsettled and the server's is settled. A night settled on the phone
 * is never touched; a night the server cannot show is left exactly as it is.
 *
 * **Every SETTLED night the phone does not have yet**, by `pullBooks` — which
 * until now ran only from Settings → Fetch my nights. It only ever adds, and it
 * never brings a night still being played: see `pullBooks`. It does not run
 * while this phone has a night open: importing a night re-reads which night the
 * phone is on, and that must never move under a host in the middle of a game.
 * At most once every ten minutes, so coming back to the app is not a fetch of
 * the whole book every time.
 */
export const SETTLED_ON_SERVER = [
  '1d3e06c7-2394-480b-bdc4-830f256c0ce3', // 12 Dec, recorded on Vahicka's phone
] as const;

/**
 * **Named nights the server RE-SETTLED** — B155. 15 December closed on
 * Vahicka's phone with no rules; on 18 December the owner had it settled
 * again on the server with the group's bill, piggy bank and rounding. A
 * phone that already held it settled kept the gross figures for ever, because
 * nothing replaces a settled night. These ids are taken again, once, when the
 * server's copy was settled under other rules or rounding than the phone's —
 * and never over anything this phone still has queued for the night.
 */
export const RESETTLED_ON_SERVER = [
  'dab55d51-0063-484a-92de-214dcb876c2e', // 15 Dec, re-settled 18 Dec with the group's rules
] as const;

type LocalTerms = Awaited<ReturnType<typeof localTermsOf>>;

/** Pure: whether a night held settled here should be replaced by the server's re-settled copy. */
export const shouldRetake = (local: LocalTerms, server: ImportedNight | null): server is ImportedNight =>
  local !== null &&
  local.status === 'settled' &&
  local.queued === 0 &&
  server?.status === 'settled' &&
  (JSON.stringify(local.rules) !== JSON.stringify(server.rules) ||
    (local.roundingMode ?? null) !== (server.roundingMode ?? null));

const EVERY = 10 * 60 * 1000;
let lastPull = 0;

/** Pure: whether the server's copy should replace the phone's. */
export const shouldTake = (
  local: ImportedNight['status'] | null,
  server: ImportedNight | null,
): server is ImportedNight => local !== null && local !== 'settled' && server?.status === 'settled';

/** Pure: whether to pull now. */
export const shouldPull = (now: number, last: number, openHere: number): boolean =>
  openHere === 0 && now - last >= EVERY;

export async function takeSettledCopies(): Promise<void> {
  for (const id of SETTLED_ON_SERVER) {
    const local = await localStatusOf(id);
    if (local === null || local === 'settled') continue;
    const got = await pullNight(id).catch(() => null);
    if (shouldTake(local, got?.night ?? null)) await takeServerCopy(got!.night);
  }
  for (const id of RESETTLED_ON_SERVER) {
    const local = await localTermsOf(id);
    if (local === null || local.status !== 'settled' || local.queued > 0) continue;
    const got = await pullNight(id).catch(() => null);
    if (shouldRetake(local, got?.night ?? null)) await takeServerCopy(got!.night);
  }
}

/** Run on open and on sign-in. Every failure is ordinary and waits for next time. */
export async function bringServerCopies(now: number = Date.now()): Promise<void> {
  /* The phone's own seat, given a real id before anything is sent — B132. */
  await rekeyHostSeat().catch(() => undefined);
  await takeSettledCopies().catch(() => undefined);
  if (!shouldPull(now, lastPull, await readOpenCount())) return;
  lastPull = now;
  await pullBooks({ settledOnly: true }).catch(() => {
    lastPull = 0;
  });
}
