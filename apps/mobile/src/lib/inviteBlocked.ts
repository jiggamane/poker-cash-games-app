import { isNoAnswer } from './supabase';

/**
 * B135 — why the invite sheet has no code, as the sheet has to say it.
 *
 * The board's C3e is "offline or signed out", and its neutral pill is "used
 * for OFFLINE". The sheet drew that pill for EVERY reason — no server, signed
 * out, a player the server has not met, a refusal — so a host on wifi read
 * OFFLINE over a reason that had nothing to do with the connection. Only a
 * request that got no answer is offline; everything else is the same frame
 * with the reason and no pill.
 */
export type BlockedCause = 'offline' | 'other';

export function causeOf(e: unknown): BlockedCause {
  return isNoAnswer(e) ? 'offline' : 'other';
}

/** The pill: drawn only when the cause really is the connection. */
export function badgeFor(cause: BlockedCause): string | undefined {
  return cause === 'offline' ? 'Offline' : undefined;
}

/**
 * Who the sheet is about. Tonight's night first, then the group's roster —
 * B135's other half: inviting somebody not playing tonight read "Someone".
 */
export function inviteeName(
  tonight: string | undefined,
  roster: readonly { id: string; name: string }[],
  id: string | undefined,
): string {
  return tonight ?? roster.find((m) => m.id === id)?.name ?? 'Someone';
}
